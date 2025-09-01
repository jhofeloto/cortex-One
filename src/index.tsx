import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

// Enable CORS for API routes
app.use('/api/*', cors())

// Serve static files
app.use('/static/*', serveStatic({ root: './public' }))

// API Routes

// Dashboard summary
app.get('/api/dashboard', async (c) => {
  try {
    const { env } = c;

    // Get total investments
    const totalInvestments = await env.DB.prepare(`
      SELECT 
        COUNT(*) as count,
        SUM(investment_amount) as total_amount,
        SUM(CASE WHEN status = 'deployed' THEN investment_amount ELSE 0 END) as deployed_amount,
        SUM(CASE WHEN status = 'committed' THEN investment_amount ELSE 0 END) as committed_amount
      FROM investments
    `).first();

    // Get projects by status
    const projectsByStatus = await env.DB.prepare(`
      SELECT status, COUNT(*) as count 
      FROM projects 
      GROUP BY status
    `).all();

    // Get projects by technology
    const projectsByTechnology = await env.DB.prepare(`
      SELECT technology, COUNT(*) as count, SUM(capacity_mw) as total_capacity
      FROM projects 
      GROUP BY technology
    `).all();

    // Get recent activity
    const recentProjects = await env.DB.prepare(`
      SELECT p.name, p.project_code, p.technology, p.status, p.created_at,
             c.name as developer_name
      FROM projects p
      LEFT JOIN companies c ON p.developer_id = c.id
      ORDER BY p.created_at DESC
      LIMIT 5
    `).all();

    return c.json({
      summary: {
        totalProjects: projectsByStatus.results?.reduce((sum: number, item: any) => sum + item.count, 0) || 0,
        totalInvestments: totalInvestments?.count || 0,
        totalAmount: totalInvestments?.total_amount || 0,
        deployedAmount: totalInvestments?.deployed_amount || 0,
        committedAmount: totalInvestments?.committed_amount || 0
      },
      projectsByStatus: projectsByStatus.results || [],
      projectsByTechnology: projectsByTechnology.results || [],
      recentProjects: recentProjects.results || []
    });
  } catch (error) {
    console.error('Dashboard API error:', error);
    return c.json({ error: 'Failed to fetch dashboard data' }, 500);
  }
});

// Projects endpoints
app.get('/api/projects', async (c) => {
  try {
    const { env } = c;
    const { status, technology, stage } = c.req.query();
    
    let query = `
      SELECT p.*, c.name as developer_name,
             i.investment_amount, i.ownership_percentage, i.status as investment_status
      FROM projects p
      LEFT JOIN companies c ON p.developer_id = c.id
      LEFT JOIN investments i ON p.id = i.project_id
      WHERE 1=1
    `;
    
    const params: any[] = [];
    
    if (status) {
      query += ' AND p.status = ?';
      params.push(status);
    }
    
    if (technology) {
      query += ' AND p.technology = ?';
      params.push(technology);
    }
    
    if (stage) {
      query += ' AND p.stage = ?';
      params.push(stage);
    }
    
    query += ' ORDER BY p.created_at DESC';
    
    const stmt = env.DB.prepare(query);
    const result = await stmt.bind(...params).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Projects API error:', error);
    return c.json({ error: 'Failed to fetch projects' }, 500);
  }
});

app.get('/api/projects/:id', async (c) => {
  try {
    const { env } = c;
    const projectId = c.req.param('id');
    
    // Get project details
    const project = await env.DB.prepare(`
      SELECT p.*, c.name as developer_name, c.contact_email, c.website
      FROM projects p
      LEFT JOIN companies c ON p.developer_id = c.id
      WHERE p.id = ?
    `).bind(projectId).first();
    
    if (!project) {
      return c.json({ error: 'Project not found' }, 404);
    }
    
    // Get investments
    const investments = await env.DB.prepare(`
      SELECT * FROM investments WHERE project_id = ?
    `).bind(projectId).all();
    
    // Get financial metrics
    const financialMetrics = await env.DB.prepare(`
      SELECT * FROM financial_metrics 
      WHERE project_id = ? 
      ORDER BY metric_date DESC 
      LIMIT 12
    `).bind(projectId).all();
    
    // Get due diligence items
    const dueDiligence = await env.DB.prepare(`
      SELECT * FROM due_diligence 
      WHERE project_id = ? 
      ORDER BY priority DESC, due_date ASC
    `).bind(projectId).all();
    
    // Get documents
    const documents = await env.DB.prepare(`
      SELECT * FROM documents 
      WHERE project_id = ? 
      ORDER BY upload_date DESC
    `).bind(projectId).all();
    
    return c.json({
      project,
      investments: investments.results || [],
      financialMetrics: financialMetrics.results || [],
      dueDiligence: dueDiligence.results || [],
      documents: documents.results || []
    });
  } catch (error) {
    console.error('Project detail API error:', error);
    return c.json({ error: 'Failed to fetch project details' }, 500);
  }
});

app.post('/api/projects', async (c) => {
  try {
    const { env } = c;
    const projectData = await c.req.json();
    
    const result = await env.DB.prepare(`
      INSERT INTO projects (
        name, project_code, technology, capacity_mw, status, stage,
        description, location, country, developer_id, target_investment,
        investment_currency, expected_cod, investment_irr, investment_npr, payback_period
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      projectData.name,
      projectData.project_code,
      projectData.technology,
      projectData.capacity_mw,
      projectData.status,
      projectData.stage,
      projectData.description,
      projectData.location,
      projectData.country,
      projectData.developer_id,
      projectData.target_investment,
      projectData.investment_currency || 'USD',
      projectData.expected_cod,
      projectData.investment_irr,
      projectData.investment_npr,
      projectData.payback_period
    ).run();
    
    return c.json({ id: result.meta.last_row_id, ...projectData });
  } catch (error) {
    console.error('Create project API error:', error);
    return c.json({ error: 'Failed to create project' }, 500);
  }
});

// Companies endpoints
app.get('/api/companies', async (c) => {
  try {
    const { env } = c;
    const { type } = c.req.query();
    
    let query = 'SELECT * FROM companies WHERE 1=1';
    const params: any[] = [];
    
    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }
    
    query += ' ORDER BY name';
    
    const stmt = env.DB.prepare(query);
    const result = await stmt.bind(...params).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Companies API error:', error);
    return c.json({ error: 'Failed to fetch companies' }, 500);
  }
});

app.post('/api/companies', async (c) => {
  try {
    const { env } = c;
    const companyData = await c.req.json();
    
    const result = await env.DB.prepare(`
      INSERT INTO companies (name, type, description, website, contact_email, contact_phone, address, country)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      companyData.name,
      companyData.type,
      companyData.description,
      companyData.website,
      companyData.contact_email,
      companyData.contact_phone,
      companyData.address,
      companyData.country
    ).run();
    
    return c.json({ id: result.meta.last_row_id, ...companyData });
  } catch (error) {
    console.error('Create company API error:', error);
    return c.json({ error: 'Failed to create company' }, 500);
  }
});

// Investments endpoints
app.get('/api/investments', async (c) => {
  try {
    const { env } = c;
    
    const result = await env.DB.prepare(`
      SELECT i.*, p.name as project_name, p.project_code, p.technology
      FROM investments i
      LEFT JOIN projects p ON i.project_id = p.id
      ORDER BY i.investment_date DESC
    `).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Investments API error:', error);
    return c.json({ error: 'Failed to fetch investments' }, 500);
  }
});

app.get('/api/investments/summary', async (c) => {
  try {
    const { env } = c;
    
    const summary = await env.DB.prepare(`
      SELECT 
        SUM(investment_amount) as total_amount,
        SUM(CASE WHEN status = 'deployed' THEN investment_amount ELSE 0 END) as deployed_amount,
        SUM(CASE WHEN status = 'committed' THEN investment_amount ELSE 0 END) as committed_amount,
        AVG(expected_return) as avg_irr,
        COUNT(*) as total_investments
      FROM investments
    `).first();
    
    return c.json(summary || {});
  } catch (error) {
    console.error('Investment summary API error:', error);
    return c.json({ error: 'Failed to fetch investment summary' }, 500);
  }
});

app.post('/api/investments', async (c) => {
  try {
    const { env } = c;
    const investmentData = await c.req.json();
    
    const result = await env.DB.prepare(`
      INSERT INTO investments (
        project_id, investment_amount, investment_currency, investment_date,
        ownership_percentage, investment_type, status, expected_return, current_valuation, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      investmentData.project_id,
      investmentData.investment_amount,
      investmentData.investment_currency || 'USD',
      investmentData.investment_date,
      investmentData.ownership_percentage,
      investmentData.investment_type,
      investmentData.status,
      investmentData.expected_return,
      investmentData.current_valuation,
      investmentData.notes
    ).run();
    
    return c.json({ id: result.meta.last_row_id, ...investmentData });
  } catch (error) {
    console.error('Create investment API error:', error);
    return c.json({ error: 'Failed to create investment' }, 500);
  }
});

// Portfolio performance endpoint
app.get('/api/portfolio/performance', async (c) => {
  try {
    const { env } = c;
    
    const result = await env.DB.prepare(`
      SELECT * FROM portfolio_performance 
      ORDER BY date DESC 
      LIMIT 12
    `).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Portfolio performance API error:', error);
    return c.json({ error: 'Failed to fetch portfolio performance' }, 500);
  }
});

// Analytics endpoints
app.get('/api/analytics/technology-allocation', async (c) => {
  try {
    const { env } = c;
    
    const result = await env.DB.prepare(`
      SELECT 
        p.technology,
        COUNT(*) as project_count,
        SUM(p.capacity_mw) as total_capacity,
        SUM(i.investment_amount) as total_investment,
        AVG(i.expected_return) as avg_expected_return
      FROM projects p
      LEFT JOIN investments i ON p.id = i.project_id
      GROUP BY p.technology
      ORDER BY total_investment DESC
    `).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Technology allocation API error:', error);
    return c.json({ error: 'Failed to fetch technology allocation' }, 500);
  }
});

app.get('/api/analytics/investment-pipeline', async (c) => {
  try {
    const { env } = c;
    
    const result = await env.DB.prepare(`
      SELECT 
        p.stage,
        COUNT(*) as project_count,
        SUM(p.target_investment) as total_target_investment,
        SUM(i.investment_amount) as committed_amount,
        AVG(p.investment_irr) as avg_irr
      FROM projects p
      LEFT JOIN investments i ON p.id = i.project_id
      GROUP BY p.stage
      ORDER BY 
        CASE p.stage 
          WHEN 'early_stage' THEN 1
          WHEN 'development' THEN 2
          WHEN 'ready_to_build' THEN 3
          WHEN 'under_construction' THEN 4
          WHEN 'operational' THEN 5
          WHEN 'exit' THEN 6
        END
    `).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Investment pipeline API error:', error);
    return c.json({ error: 'Failed to fetch investment pipeline' }, 500);
  }
});

// Main dashboard page
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Cortex Energy Investment Management</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <script>
          tailwind.config = {
            theme: {
              extend: {
                colors: {
                  'cortex-blue': '#1e40af',
                  'cortex-green': '#059669',
                  'cortex-orange': '#ea580c'
                }
              }
            }
          }
        </script>
        <link href="/static/styles.css" rel="stylesheet">
    </head>
    <body class="bg-gray-50">
        <!-- Navigation -->
        <nav class="bg-white shadow-sm border-b">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div class="flex justify-between h-16">
                    <div class="flex">
                        <div class="flex-shrink-0 flex items-center">
                            <i class="fas fa-bolt text-cortex-blue text-2xl mr-3"></i>
                            <h1 class="text-xl font-bold text-gray-900">Cortex Energy</h1>
                        </div>
                        <div class="hidden sm:ml-6 sm:flex sm:space-x-8">
                            <a href="#dashboard" class="nav-link border-cortex-blue text-gray-900 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-tachometer-alt mr-2"></i>Dashboard
                            </a>
                            <a href="#projects" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-solar-panel mr-2"></i>Proyectos
                            </a>
                            <a href="#investments" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-chart-line mr-2"></i>Inversiones
                            </a>
                            <a href="#portfolio" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-briefcase mr-2"></i>Portfolio
                            </a>
                        </div>
                    </div>
                    <div class="flex items-center space-x-4">
                        <button id="new-project-btn-header" class="bg-cortex-blue text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
                            <i class="fas fa-plus mr-2"></i>Nuevo Proyecto
                        </button>
                        <div class="flex items-center text-sm text-gray-500">
                            <i class="fas fa-user-circle text-lg mr-2"></i>
                            Usuario
                        </div>
                    </div>
                </div>
            </div>
        </nav>

        <!-- Main Content -->
        <main class="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
            <!-- Dashboard Section -->
            <div id="dashboard-section" class="space-y-6">
                <!-- Summary Cards -->
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-project-diagram text-cortex-blue text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Proyectos Totales</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="total-projects">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-dollar-sign text-cortex-green text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Inversión Total</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="total-investment">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-check-circle text-cortex-green text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Desembolsado</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="deployed-amount">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-clock text-cortex-orange text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Comprometido</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="committed-amount">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Charts Section -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Technology Distribution -->
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="px-4 py-5 sm:p-6">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                                <i class="fas fa-chart-pie mr-2"></i>Distribución por Tecnología
                            </h3>
                            <div style="position: relative; height: 300px; width: 100%;">
                                <canvas id="technologyChart"></canvas>
                            </div>
                        </div>
                    </div>

                    <!-- Investment Pipeline -->
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="px-4 py-5 sm:p-6">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                                <i class="fas fa-funnel-dollar mr-2"></i>Pipeline de Inversiones
                            </h3>
                            <div style="position: relative; height: 300px; width: 100%;">
                                <canvas id="pipelineChart"></canvas>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Recent Projects -->
                <div class="bg-white shadow overflow-hidden sm:rounded-md">
                    <div class="px-4 py-5 sm:px-6">
                        <h3 class="text-lg leading-6 font-medium text-gray-900">
                            <i class="fas fa-history mr-2"></i>Proyectos Recientes
                        </h3>
                        <p class="mt-1 max-w-2xl text-sm text-gray-500">
                            Últimos proyectos agregados al sistema
                        </p>
                    </div>
                    <ul id="recent-projects" class="divide-y divide-gray-200">
                        <!-- Projects will be loaded here -->
                    </ul>
                </div>
            </div>

            <!-- Projects Section -->
            <div id="projects-section" class="hidden space-y-6">
                <div class="sm:flex sm:items-center">
                    <div class="sm:flex-auto">
                        <h1 class="text-xl font-semibold text-gray-900">Proyectos de Energía</h1>
                        <p class="mt-2 text-sm text-gray-700">Lista completa de proyectos de inversión en energía</p>
                    </div>
                    <div class="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
                        <button type="button" class="inline-flex items-center justify-center rounded-md border border-transparent bg-cortex-blue px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none">
                            <i class="fas fa-plus mr-2"></i>Agregar proyecto
                        </button>
                    </div>
                </div>
                
                <!-- Filters -->
                <div class="bg-white shadow rounded-lg p-4">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Estado</label>
                            <select id="status-filter" class="mt-1 block w-full rounded-md border-gray-300 py-2 pl-3 pr-10 text-base focus:border-cortex-blue focus:outline-none focus:ring-cortex-blue sm:text-sm">
                                <option value="">Todos los estados</option>
                                <option value="pipeline">Pipeline</option>
                                <option value="development">Desarrollo</option>
                                <option value="construction">Construcción</option>
                                <option value="operational">Operacional</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Tecnología</label>
                            <select id="technology-filter" class="mt-1 block w-full rounded-md border-gray-300 py-2 pl-3 pr-10 text-base focus:border-cortex-blue focus:outline-none focus:ring-cortex-blue sm:text-sm">
                                <option value="">Todas las tecnologías</option>
                                <option value="solar">Solar</option>
                                <option value="wind">Eólica</option>
                                <option value="hydro">Hidráulica</option>
                                <option value="battery">Almacenamiento</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Etapa</label>
                            <select id="stage-filter" class="mt-1 block w-full rounded-md border-gray-300 py-2 pl-3 pr-10 text-base focus:border-cortex-blue focus:outline-none focus:ring-cortex-blue sm:text-sm">
                                <option value="">Todas las etapas</option>
                                <option value="early_stage">Etapa Temprana</option>
                                <option value="development">Desarrollo</option>
                                <option value="ready_to_build">Listo para Construir</option>
                                <option value="under_construction">En Construcción</option>
                                <option value="operational">Operacional</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Projects Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-md">
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Proyecto</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tecnología</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Capacidad</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Inversión</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">IRR</th>
                            </tr>
                        </thead>
                        <tbody id="projects-table" class="bg-white divide-y divide-gray-200">
                            <!-- Projects will be loaded here -->
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Investments Section -->
            <div id="investments-section" class="hidden space-y-6">
                <div class="sm:flex sm:items-center">
                    <div class="sm:flex-auto">
                        <h1 class="text-xl font-semibold text-gray-900">Gestión de Inversiones</h1>
                        <p class="mt-2 text-sm text-gray-700">Seguimiento de inversiones realizadas y comprometidas por Cortex Capital</p>
                    </div>
                    <div class="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
                        <button id="new-investment-btn" type="button" class="inline-flex items-center justify-center rounded-md border border-transparent bg-cortex-green px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none">
                            <i class="fas fa-plus mr-2"></i>Nueva Inversión
                        </button>
                    </div>
                </div>

                <!-- Investment Summary Cards -->
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-hand-holding-usd text-cortex-green text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Total Comprometido</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="investments-committed">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-money-bill-wave text-cortex-blue text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Total Desembolsado</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="investments-deployed">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-chart-line text-cortex-orange text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">IRR Promedio</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="investments-avg-irr">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Investments Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-md">
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Proyecto</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Monto</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tipo</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ownership</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">IRR Esperado</th>
                            </tr>
                        </thead>
                        <tbody id="investments-table" class="bg-white divide-y divide-gray-200">
                            <!-- Investments will be loaded here -->
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Portfolio Section -->
            <div id="portfolio-section" class="hidden space-y-6">
                <div class="sm:flex sm:items-center">
                    <div class="sm:flex-auto">
                        <h1 class="text-xl font-semibold text-gray-900">Análisis de Portfolio</h1>
                        <p class="mt-2 text-sm text-gray-700">Performance y análisis detallado del portfolio de Cortex Capital</p>
                    </div>
                </div>

                <!-- Portfolio Performance Cards -->
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-chart-area text-cortex-blue text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Valor Portfolio</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="portfolio-value">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-percentage text-cortex-green text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">IRR Total</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="portfolio-irr">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-times-circle text-cortex-orange text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">MOIC</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="portfolio-moic">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="p-5">
                            <div class="flex items-center">
                                <div class="flex-shrink-0">
                                    <i class="fas fa-coins text-yellow-500 text-2xl"></i>
                                </div>
                                <div class="ml-5 w-0 flex-1">
                                    <dl>
                                        <dt class="text-sm font-medium text-gray-500 truncate">Retornos Realizados</dt>
                                        <dd class="text-lg font-medium text-gray-900" id="portfolio-realized">-</dd>
                                    </dl>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Portfolio Charts -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Performance Over Time -->
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="px-4 py-5 sm:p-6">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                                <i class="fas fa-chart-line mr-2"></i>Performance en el Tiempo
                            </h3>
                            <div style="position: relative; height: 300px; width: 100%;">
                                <canvas id="performanceChart"></canvas>
                            </div>
                        </div>
                    </div>

                    <!-- Allocation by Status -->
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="px-4 py-5 sm:p-6">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                                <i class="fas fa-pie-chart mr-2"></i>Distribución por Estado
                            </h3>
                            <div style="position: relative; height: 300px; width: 100%;">
                                <canvas id="statusChart"></canvas>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Portfolio Performance Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-md">
                    <div class="px-4 py-5 sm:px-6">
                        <h3 class="text-lg leading-6 font-medium text-gray-900">Historial de Performance</h3>
                        <p class="mt-1 max-w-2xl text-sm text-gray-500">Performance histórica trimestral del portfolio</p>
                    </div>
                    <table class="min-w-full divide-y divide-gray-200">
                        <thead class="bg-gray-50">
                            <tr>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fecha</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Desembolsado</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Comprometido</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Valor Portfolio</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">IRR</th>
                                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">MOIC</th>
                            </tr>
                        </thead>
                        <tbody id="portfolio-table" class="bg-white divide-y divide-gray-200">
                            <!-- Portfolio performance will be loaded here -->
                        </tbody>
                    </table>
                </div>
            </div>
        </main>

        <!-- Modal for New Project -->
        <div id="new-project-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full hidden">
            <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
                <div class="mt-3">
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-lg font-medium text-gray-900">Crear Nuevo Proyecto</h3>
                        <button id="close-modal" class="text-gray-400 hover:text-gray-600">
                            <i class="fas fa-times text-xl"></i>
                        </button>
                    </div>
                    
                    <form id="new-project-form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Nombre del Proyecto *</label>
                                <input type="text" name="name" required class="mt-1 form-input" placeholder="ej. Solar Park Madrid">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Código del Proyecto *</label>
                                <input type="text" name="project_code" required class="mt-1 form-input" placeholder="ej. SPM-001">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Tecnología *</label>
                                <select name="technology" required class="mt-1 form-select">
                                    <option value="">Seleccionar tecnología</option>
                                    <option value="solar">Solar</option>
                                    <option value="wind">Eólica</option>
                                    <option value="hydro">Hidráulica</option>
                                    <option value="battery">Almacenamiento</option>
                                    <option value="geothermal">Geotérmica</option>
                                    <option value="biomass">Biomasa</option>
                                    <option value="hydrogen">Hidrógeno</option>
                                    <option value="nuclear">Nuclear</option>
                                    <option value="transmission">Transmisión</option>
                                    <option value="other">Otro</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Capacidad (MW)</label>
                                <input type="number" name="capacity_mw" step="0.1" class="mt-1 form-input" placeholder="150.5">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Estado *</label>
                                <select name="status" required class="mt-1 form-select">
                                    <option value="pipeline">Pipeline</option>
                                    <option value="development">Desarrollo</option>
                                    <option value="construction">Construcción</option>
                                    <option value="operational">Operacional</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Etapa *</label>
                                <select name="stage" required class="mt-1 form-select">
                                    <option value="early_stage">Etapa Temprana</option>
                                    <option value="development">Desarrollo</option>
                                    <option value="ready_to_build">Listo para Construir</option>
                                    <option value="under_construction">En Construcción</option>
                                    <option value="operational">Operacional</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Ubicación</label>
                                <input type="text" name="location" class="mt-1 form-input" placeholder="Madrid, España">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">País</label>
                                <input type="text" name="country" class="mt-1 form-input" placeholder="España">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Desarrollador</label>
                                <select name="developer_id" class="mt-1 form-select" id="developer-select">
                                    <option value="">Seleccionar desarrollador</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Inversión Objetivo (USD)</label>
                                <input type="number" name="target_investment" class="mt-1 form-input" placeholder="100000000">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">IRR Esperado (%)</label>
                                <input type="number" name="investment_irr" step="0.1" class="mt-1 form-input" placeholder="12.5">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Fecha COD Esperada</label>
                                <input type="date" name="expected_cod" class="mt-1 form-input">
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Descripción</label>
                            <textarea name="description" rows="3" class="mt-1 form-input" placeholder="Descripción detallada del proyecto..."></textarea>
                        </div>
                        
                        <div class="flex justify-end space-x-3 pt-6">
                            <button type="button" id="cancel-project" class="btn-secondary">Cancelar</button>
                            <button type="submit" class="btn-primary">Crear Proyecto</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <script src="/static/app.js"></script>
    </body>
    </html>
  `)
})

export default app