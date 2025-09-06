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

// Google Sheets Integration endpoints
app.get('/api/sheets/sync', async (c) => {
  try {
    const { env } = c;
    const { sheet } = c.req.query();
    
    // This would integrate with Google Sheets API
    // For now, return sync status
    return c.json({
      status: 'success',
      message: 'Sync endpoint ready for Google Sheets integration',
      sheet: sheet || 'all',
      last_sync: new Date().toISOString(),
      available_sheets: ['companies', 'projects', 'investments', 'financial_metrics', 'portfolio_performance']
    });
  } catch (error) {
    console.error('Sheets sync API error:', error);
    return c.json({ error: 'Failed to sync with Google Sheets' }, 500);
  }
});


app.get('/api/sheets/template', async (c) => {
  try {
    // Return template structure for creating Google Sheets
    const template = {
      sheets: [
        {
          name: 'Companies',
          headers: ['ID', 'Name', 'Type', 'Description', 'Website', 'Contact_Email', 'Contact_Phone', 'Country', 'Status'],
          sample_data: [
            ['1', 'SolarTech Development', 'developer', 'Leading solar project developer', 'https://solartech.example', 'info@solartech.example', '+1-555-0123', 'USA', 'active']
          ]
        },
        {
          name: 'Projects', 
          headers: ['ID', 'Name', 'Project_Code', 'Technology', 'Capacity_MW', 'Status', 'Stage', 'Description', 'Location', 'Country', 'Developer_ID', 'Target_Investment_USD', 'Expected_COD', 'Investment_IRR', 'Investment_NPV_USD', 'Payback_Period_Years', 'Last_Updated'],
          sample_data: [
            ['1', 'Desert Sun Solar Farm', 'DSS-001', 'solar', '150.5', 'development', 'development', 'Large-scale solar PV facility', 'Phoenix, AZ', 'USA', '1', '180000000', '2025-12-15', '12.5', '45000000', '7.8', '2025-09-01']
          ]
        },
        {
          name: 'Investments',
          headers: ['ID', 'Project_ID', 'Investment_Amount_USD', 'Investment_Date', 'Ownership_Percentage', 'Investment_Type', 'Status', 'Expected_Return', 'Current_Valuation_USD', 'Notes', 'Created_Date', 'Last_Updated'],
          sample_data: [
            ['1', '1', '45000000', '2024-03-15', '25', 'equity', 'deployed', '12.5', '52000000', 'Initial investment in solar project', '2024-03-15', '2025-09-01']
          ]
        },
        {
          name: 'Financial_Metrics',
          headers: ['ID', 'Project_ID', 'Metric_Date', 'Revenue_LTM_USD', 'EBITDA_LTM_USD', 'Debt_Amount_USD', 'Equity_Value_USD', 'Enterprise_Value_USD', 'Generation_MWh', 'Capacity_Factor_Percent', 'Availability_Percent', 'PPA_Price_USD_MWh', 'Last_Updated'],
          sample_data: [
            ['1', '1', '2024-12-31', '18500000', '15200000', '108000000', '72000000', '180000000', '285600', '21.7', '97.5', '65.50', '2025-09-01']
          ]
        },
        {
          name: 'Portfolio_Performance',
          headers: ['ID', 'Date', 'Total_Deployed_USD', 'Total_Committed_USD', 'Portfolio_Value_USD', 'Total_IRR_Percent', 'Total_MOIC', 'Realized_Returns_USD', 'Unrealized_Returns_USD', 'Notes'],
          sample_data: [
            ['1', '2024-12-31', '160000000', '317500000', '220000000', '14.5', '1.38', '15000000', '45000000', 'Q4 2024 performance']
          ]
        }
      ],
      instructions: {
        setup: [
          '1. Create a new Google Sheet with the name "Cortex Energy Database"',
          '2. Create separate tabs for each sheet: Companies, Projects, Investments, Financial_Metrics, Portfolio_Performance', 
          '3. Add headers in row 1 of each sheet as specified',
          '4. Add sample data starting from row 2',
          '5. Share the sheet with the service account email',
          '6. Copy the sheet ID from the URL and configure in the system'
        ],
        validation_rules: {
          'Companies.Type': ['developer', 'utility', 'contractor', 'investor', 'other'],
          'Projects.Technology': ['solar', 'wind', 'hydro', 'battery', 'geothermal', 'biomass', 'hydrogen', 'nuclear', 'transmission', 'other'],
          'Projects.Status': ['pipeline', 'development', 'construction', 'operational', 'decommissioned', 'cancelled'],
          'Investments.Investment_Type': ['equity', 'debt', 'mezzanine', 'convertible'],
          'Investments.Status': ['committed', 'deployed', 'exited', 'written_off']
        }
      }
    };
    
    return c.json(template);
  } catch (error) {
    console.error('Sheets template API error:', error);
    return c.json({ error: 'Failed to generate template' }, 500);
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

// ===== GOOGLE SHEETS INTEGRATION ENDPOINTS =====

// Configure Google Sheets connection
app.post('/api/sheets/configure', async (c) => {
  try {
    const { env } = c;
    const body = await c.req.json();
    const { 
      sheetId, 
      apiKey, 
      sheetName = 'Projects_Pipeline', 
      syncEnabled = true, 
      syncInterval = 15 
    } = body;

    // Validate required fields
    if (!sheetId || !apiKey || sheetId.trim() === '' || apiKey.trim() === '') {
      return c.json({ error: 'Sheet ID and API Key are required and cannot be empty' }, 400);
    }

    // Ensure values are properly typed
    const cleanSheetId = sheetId.trim();
    const cleanApiKey = apiKey.trim();
    const cleanSheetName = (sheetName || 'Projects_Pipeline').trim();
    const enableSync = Boolean(syncEnabled);
    const intervalMinutes = parseInt(syncInterval) || 15;

    // Test connection first
    const testUrl = `https://sheets.googleapis.com/v4/spreadsheets/${cleanSheetId}/values/${cleanSheetName}!A1:B1?key=${cleanApiKey}`;
    const testResponse = await fetch(testUrl);
    
    if (!testResponse.ok) {
      return c.json({ 
        error: 'Failed to connect to Google Sheets',
        details: `${testResponse.status} - ${testResponse.statusText}`
      }, 400);
    }

    // Check if configuration already exists
    const existingConfig = await env.DB.prepare(`
      SELECT id FROM sheets_config ORDER BY created_at DESC LIMIT 1
    `).first();

    let result;
    if (existingConfig) {
      // Update existing configuration
      result = await env.DB.prepare(`
        UPDATE sheets_config 
        SET sheet_id = ?, api_key = ?, sheet_name = ?, sync_enabled = ?, sync_interval_minutes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).bind(cleanSheetId, cleanApiKey, cleanSheetName, enableSync ? 1 : 0, intervalMinutes, existingConfig.id).run();
    } else {
      // Insert new configuration
      result = await env.DB.prepare(`
        INSERT INTO sheets_config (sheet_id, api_key, sheet_name, sync_enabled, sync_interval_minutes)
        VALUES (?, ?, ?, ?, ?)
      `).bind(cleanSheetId, cleanApiKey, cleanSheetName, enableSync ? 1 : 0, intervalMinutes).run();
    }

    return c.json({ 
      success: true, 
      message: 'Configuration saved successfully',
      configId: result.meta.last_row_id
    });
  } catch (error) {
    console.error('Configure sheets error:', error);
    return c.json({ error: 'Failed to save configuration' }, 500);
  }
});

// Get Google Sheets configuration
app.get('/api/sheets/config', async (c) => {
  try {
    const { env } = c;
    const config = await env.DB.prepare(`
      SELECT id, sheet_id, sheet_name, sync_enabled, sync_interval_minutes, 
             last_sync, last_sync_status, created_at
      FROM sheets_config 
      ORDER BY created_at DESC 
      LIMIT 1
    `).first();

    if (!config) {
      return c.json({ configured: false });
    }

    return c.json({
      configured: true,
      ...config,
      apiKey: '***hidden***' // Don't expose API key
    });
  } catch (error) {
    console.error('Get sheets config error:', error);
    return c.json({ error: 'Failed to get configuration' }, 500);
  }
});

// Test Google Sheets connection
app.post('/api/sheets/test', async (c) => {
  try {
    const body = await c.req.json();
    const { sheetId, apiKey, sheetName = 'Projects_Pipeline' } = body;

    if (!sheetId || !apiKey) {
      return c.json({ error: 'Sheet ID and API Key are required' }, 400);
    }

    // Import the service dynamically
    const { ProjectsPipelineService } = await import('./services/projects-pipeline-service.js');
    const service = new ProjectsPipelineService(apiKey, sheetId);
    
    const result = await service.testConnection(sheetName);
    return c.json(result);
  } catch (error) {
    console.error('Test connection error:', error);
    return c.json({ 
      success: false, 
      message: `Connection test failed: ${error.message}` 
    });
  }
});

// Sync from Google Sheets
app.post('/api/sheets/sync', async (c) => {
  try {
    const { env } = c;
    
    // Get current configuration
    const config = await env.DB.prepare(`
      SELECT * FROM sheets_config 
      ORDER BY created_at DESC 
      LIMIT 1
    `).first();

    if (!config || !config.sync_enabled) {
      return c.json({ error: 'Google Sheets not configured or sync disabled' }, 400);
    }

    // Import the service dynamically
    const { ProjectsPipelineService } = await import('./services/projects-pipeline-service.js');
    const service = new ProjectsPipelineService(config.api_key, config.sheet_id);
    
    // Perform sync
    const syncResult = await service.syncToDatabase(env.DB, config.sheet_name);
    
    // Update last sync status
    await env.DB.prepare(`
      UPDATE sheets_config 
      SET last_sync = CURRENT_TIMESTAMP,
          last_sync_status = ?
      WHERE id = ?
    `).bind(JSON.stringify(syncResult), config.id).run();

    return c.json({
      success: true,
      message: 'Sync completed successfully',
      results: syncResult
    });
  } catch (error) {
    console.error('Sync error:', error);
    
    // Try to update sync status with error
    try {
      const config = await c.env.DB.prepare(`SELECT id FROM sheets_config ORDER BY created_at DESC LIMIT 1`).first();
      if (config) {
        await c.env.DB.prepare(`
          UPDATE sheets_config 
          SET last_sync = CURRENT_TIMESTAMP,
              last_sync_status = ?
          WHERE id = ?
        `).bind(JSON.stringify({ error: error.message }), config.id).run();
      }
    } catch (updateError) {
      console.error('Failed to update sync status:', updateError);
    }

    return c.json({ 
      success: false,
      error: 'Sync failed',
      details: error.message 
    }, 500);
  }
});

// Get Projects Pipeline data
app.get('/api/projects-pipeline', async (c) => {
  try {
    const { env } = c;
    const { limit = 50, offset = 0, search } = c.req.query();

    let query = `
      SELECT * FROM projects_pipeline 
      ORDER BY last_synced DESC
    `;
    let params = [];

    if (search) {
      query = `
        SELECT * FROM projects_pipeline 
        WHERE parsed_data LIKE ?
        ORDER BY last_synced DESC
      `;
      params.push(`%${search}%`);
    }

    query += ` LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await env.DB.prepare(query).bind(...params).all();
    
    // Parse the JSON data for easier frontend consumption
    const formattedResults = result.results.map(row => ({
      ...row,
      parsed_data: JSON.parse(row.parsed_data || '{}'),
      raw_data: JSON.parse(row.raw_data || '[]')
    }));

    return c.json(formattedResults);
  } catch (error) {
    console.error('Get projects pipeline error:', error);
    return c.json({ error: 'Failed to fetch projects pipeline data' }, 500);
  }
});

// Get sync history
app.get('/api/sheets/history', async (c) => {
  try {
    const { env } = c;
    const history = await env.DB.prepare(`
      SELECT id, sheet_name, last_sync, last_sync_status, sync_enabled
      FROM sheets_config 
      WHERE last_sync IS NOT NULL
      ORDER BY last_sync DESC
      LIMIT 10
    `).all();

    const formattedHistory = history.results.map(record => ({
      ...record,
      last_sync_status: record.last_sync_status ? JSON.parse(record.last_sync_status) : null
    }));

    return c.json(formattedHistory);
  } catch (error) {
    console.error('Get sync history error:', error);
    return c.json({ error: 'Failed to fetch sync history' }, 500);
  }
});

// Migrate Projects Pipeline data to main tables
app.post('/api/data/migrate-pipeline', async (c) => {
  try {
    const { env } = c;
    
    // Import the migration service dynamically
    const { DataMigrationService } = await import('./services/data-migration-service.js');
    const migrationService = new DataMigrationService(env.DB);
    
    // Perform migration
    const migrationResults = await migrationService.migrateProjectsPipelineData();
    
    return c.json({
      success: true,
      message: 'Data migration completed successfully',
      results: migrationResults
    });
    
  } catch (error) {
    console.error('Migration error:', error);
    return c.json({ 
      success: false,
      error: 'Migration failed',
      details: error.message 
    }, 500);
  }
});

// Get migration status
app.get('/api/data/migration-status', async (c) => {
  try {
    const { env } = c;
    
    // Count records in each table
    const pipelineCount = await env.DB.prepare(`SELECT COUNT(*) as count FROM projects_pipeline`).first();
    const companiesCount = await env.DB.prepare(`SELECT COUNT(*) as count FROM companies`).first();
    const projectsCount = await env.DB.prepare(`SELECT COUNT(*) as count FROM projects`).first();
    const investmentsCount = await env.DB.prepare(`SELECT COUNT(*) as count FROM investments`).first();
    
    return c.json({
      pipeline_records: pipelineCount.count,
      companies: companiesCount.count,
      projects: projectsCount.count,
      investments: investmentsCount.count,
      migration_available: pipelineCount.count > 0
    });
    
  } catch (error) {
    console.error('Migration status error:', error);
    return c.json({ error: 'Failed to get migration status' }, 500);
  }
});

// Migrate Projects Pipeline to Unified Structure
app.post('/api/migrate/to-unified', async (c) => {
  try {
    const { env } = c;
    
    // Import migration function dynamically
    const { migrateProjectsPipelineToUnified } = await import('./migration-scripts/migrate-to-unified.js');
    
    // Execute migration
    const result = await migrateProjectsPipelineToUnified(env.DB);
    
    return c.json({
      success: true,
      message: 'Migration completed successfully',
      results: result
    });
  } catch (error) {
    console.error('Migration error:', error);
    return c.json({ 
      success: false,
      error: 'Migration failed',
      details: error.message 
    }, 500);
  }
});

// Get unified projects data
app.get('/api/projects-unified', async (c) => {
  try {
    const { env } = c;
    const { limit = 50, offset = 0, search, country, technology, stage } = c.req.query();

    let query = `SELECT * FROM projects_unified WHERE 1=1`;
    let params = [];

    if (search) {
      query += ` AND (project_name LIKE ? OR project_code LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    if (country) {
      query += ` AND country = ?`;
      params.push(country);
    }

    if (technology) {
      query += ` AND technology = ?`;
      params.push(technology);
    }

    if (stage) {
      query += ` AND project_stage = ?`;
      params.push(stage);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await env.DB.prepare(query).bind(...params).all();
    
    return c.json(result.results || []);
  } catch (error) {
    console.error('Get unified projects error:', error);
    return c.json({ error: 'Failed to fetch unified projects' }, 500);
  }
});

// Get unified dashboard stats
app.get('/api/dashboard-unified', async (c) => {
  try {
    const { env } = c;

    // Projects by country
    const projectsByCountry = await env.DB.prepare(`
      SELECT country, COUNT(*) as count, SUM(capacity_mw_ac) as total_capacity, SUM(estimated_capex_usd) as total_investment
      FROM projects_unified 
      GROUP BY country
      ORDER BY count DESC
    `).all();

    // Projects by technology
    const projectsByTechnology = await env.DB.prepare(`
      SELECT technology, COUNT(*) as count, SUM(capacity_mw_ac) as total_capacity
      FROM projects_unified 
      GROUP BY technology
      ORDER BY count DESC
    `).all();

    // Projects by stage
    const projectsByStage = await env.DB.prepare(`
      SELECT project_stage, COUNT(*) as count, SUM(capacity_mw_ac) as total_capacity, AVG(expected_irr) as avg_irr
      FROM projects_unified 
      GROUP BY project_stage
      ORDER BY count DESC
    `).all();

    // Overall stats
    const overallStats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(capacity_mw_ac) as total_capacity,
        SUM(estimated_capex_usd) as total_investment,
        AVG(expected_irr) as avg_irr,
        COUNT(DISTINCT country) as countries,
        COUNT(DISTINCT technology) as technologies
      FROM projects_unified
    `).first();

    // Recent projects
    const recentProjects = await env.DB.prepare(`
      SELECT project_code, project_name, country, technology, capacity_mw_ac, estimated_capex_usd, created_at
      FROM projects_unified 
      ORDER BY created_at DESC 
      LIMIT 5
    `).all();

    return c.json({
      projectsByCountry: projectsByCountry.results || [],
      projectsByTechnology: projectsByTechnology.results || [],
      projectsByStage: projectsByStage.results || [],
      overallStats: overallStats || {},
      recentProjects: recentProjects.results || []
    });
  } catch (error) {
    console.error('Dashboard unified API error:', error);
    return c.json({ error: 'Failed to fetch dashboard data' }, 500);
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
                            <a href="#executive" class="nav-link border-cortex-blue text-gray-900 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-crown mr-2"></i>Executive
                            </a>
                            <a href="#pipeline" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-table mr-2"></i>Pipeline
                            </a>
                            <a href="#milestones" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-calendar-check mr-2"></i>Milestones
                            </a>
                            <a href="#financials" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-chart-line mr-2"></i>Financials
                            </a>
                            <a href="#dataroom" class="nav-link border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                <i class="fas fa-folder-open mr-2"></i>Data Room
                            </a>
                            <!-- Legacy Navigation -->
                            <div class="relative group">
                                <a href="#dashboard" class="nav-link border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">
                                    <i class="fas fa-ellipsis-h mr-2"></i>Más
                                </a>
                                <div class="absolute left-0 mt-2 w-48 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                                    <div class="py-1" role="menu">
                                        <a href="#dashboard" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                            <i class="fas fa-tachometer-alt mr-2"></i>Dashboard
                                        </a>
                                        <a href="#projects" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                            <i class="fas fa-solar-panel mr-2"></i>Proyectos
                                        </a>
                                        <a href="#investments" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                            <i class="fas fa-hand-holding-usd mr-2"></i>Inversiones
                                        </a>
                                        <a href="#portfolio" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                            <i class="fas fa-briefcase mr-2"></i>Portfolio
                                        </a>
                                        <a href="#sheets" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                            <i class="fas fa-table mr-2"></i>Google Sheets
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center space-x-4">
                        <!-- Unified Action Button with Dropdown -->
                        <div class="relative">
                            <button id="action-dropdown-btn" class="bg-cortex-blue text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 flex items-center">
                                <i class="fas fa-plus mr-2"></i>Nuevo
                                <i class="fas fa-chevron-down ml-2 text-xs"></i>
                            </button>
                            <div id="action-dropdown" class="hidden absolute right-0 mt-2 w-56 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-50">
                                <div class="py-1" role="menu">
                                    <button id="new-project-action" class="group flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">
                                        <i class="fas fa-solar-panel mr-3 text-cortex-blue"></i>
                                        <div class="text-left">
                                            <div class="font-medium">Nuevo Proyecto</div>
                                            <div class="text-xs text-gray-500">Crear proyecto de energía</div>
                                        </div>
                                    </button>
                                    <button id="new-investment-action" class="group flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">
                                        <i class="fas fa-hand-holding-usd mr-3 text-cortex-green"></i>
                                        <div class="text-left">
                                            <div class="font-medium">Nueva Inversión</div>
                                            <div class="text-xs text-gray-500">Registrar inversión en proyecto</div>
                                        </div>
                                    </button>
                                    <button id="new-company-action" class="group flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">
                                        <i class="fas fa-building mr-3 text-cortex-orange"></i>
                                        <div class="text-left">
                                            <div class="font-medium">Nueva Compañía</div>
                                            <div class="text-xs text-gray-500">Añadir desarrollador/contractor</div>
                                        </div>
                                    </button>
                                    <hr class="border-gray-200 my-1">
                                    <button id="import-data-action" class="group flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">
                                        <i class="fas fa-upload mr-3 text-gray-600"></i>
                                        <div class="text-left">
                                            <div class="font-medium">Importar Datos</div>
                                            <div class="text-xs text-gray-500">Excel, CSV o JSON</div>
                                        </div>
                                    </button>
                                    <button id="sync-sheets-action" class="group flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">
                                        <i class="fas fa-table mr-3 text-green-600"></i>
                                        <div class="text-left">
                                            <div class="font-medium">Sincronizar Sheets</div>
                                            <div class="text-xs text-gray-500">Actualizar desde Google Sheets</div>
                                        </div>
                                    </button>
                                    <button id="sync-enhanced-action" class="group flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100" role="menuitem">
                                        <i class="fas fa-sync-alt mr-3 text-blue-600"></i>
                                        <div class="text-left">
                                            <div class="font-medium">Sincronización Avanzada</div>
                                            <div class="text-xs text-gray-500">Sync + Validación + Monitoreo</div>
                                        </div>
                                    </button>
                                </div>
                            </div>
                        </div>
                        
                        <!-- User Menu -->
                        <div class="relative">
                            <button id="user-menu-btn" class="flex items-center text-sm text-gray-500 hover:text-gray-700">
                                <i class="fas fa-user-circle text-lg mr-2"></i>
                                <span id="user-name">Usuario</span>
                                <i class="fas fa-chevron-down ml-1 text-xs"></i>
                            </button>
                            <div id="user-menu" class="hidden absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white ring-1 ring-black ring-opacity-5 z-50">
                                <div class="py-1">
                                    <a href="#profile" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                        <i class="fas fa-user mr-2"></i>Perfil
                                    </a>
                                    <a href="#settings" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                        <i class="fas fa-cog mr-2"></i>Configuración
                                    </a>
                                    <hr class="border-gray-200 my-1">
                                    <button id="logout-btn" class="w-full text-left block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
                                        <i class="fas fa-sign-out-alt mr-2"></i>Cerrar Sesión
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </nav>

        <!-- Main Content -->
        <main class="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
            <!-- McKinsey Executive View Section -->
            <div id="executive-section" class="space-y-8 hidden">
                
                <!-- Executive Summary Header -->
                <div class="bg-gradient-to-r from-slate-900 to-blue-900 rounded-xl shadow-2xl p-8 text-white">
                    <div class="flex items-center justify-between mb-6">
                        <div>
                            <h1 class="text-3xl font-bold mb-2">
                                <i class="fas fa-chart-line mr-3"></i>
                                Executive Dashboard
                            </h1>
                            <p class="text-blue-100 text-lg">Strategic Portfolio Overview & Investment Decision Framework</p>
                        </div>
                        <button onclick="initializeMcKinseyExecutiveView()" 
                                class="bg-white bg-opacity-20 backdrop-blur-sm hover:bg-opacity-30 px-6 py-3 rounded-lg text-sm font-semibold transition-all duration-200 border border-white border-opacity-20">
                            <i class="fas fa-sync mr-2"></i>Refresh Analysis
                        </button>
                    </div>
                    
                    <!-- McKinsey-Style KPIs -->
                    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
                        <div class="text-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg p-4 border border-white border-opacity-20">
                            <div class="text-3xl font-bold mb-1" id="mckinsey-total-value">-</div>
                            <div class="text-sm text-blue-100 font-medium">Total Portfolio Value</div>
                        </div>
                        <div class="text-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg p-4 border border-white border-opacity-20">
                            <div class="text-3xl font-bold mb-1" id="mckinsey-portfolio-size">-</div>
                            <div class="text-sm text-blue-100 font-medium">Active Projects</div>
                        </div>
                        <div class="text-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg p-4 border border-white border-opacity-20">
                            <div class="text-3xl font-bold mb-1" id="mckinsey-capacity">-</div>
                            <div class="text-sm text-blue-100 font-medium">Installed Capacity</div>
                        </div>
                        <div class="text-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg p-4 border border-white border-opacity-20">
                            <div class="text-3xl font-bold mb-1" id="mckinsey-co2-impact">-</div>
                            <div class="text-sm text-blue-100 font-medium">CO₂ Impact (25y)</div>
                        </div>
                        <div class="text-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg p-4 border border-white border-opacity-20">
                            <div class="text-3xl font-bold mb-1" id="mckinsey-portfolio-maturity">-</div>
                            <div class="text-sm text-blue-100 font-medium">Portfolio Maturity</div>
                        </div>
                        <div class="text-center bg-white bg-opacity-10 backdrop-blur-sm rounded-lg p-4 border border-white border-opacity-20">
                            <div class="text-3xl font-bold mb-1" id="mckinsey-near-term-returns">-</div>
                            <div class="text-sm text-blue-100 font-medium">Ready-to-Build</div>
                        </div>
                    </div>
                </div>

                <!-- Executive Insights Panel -->
                <div class="bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl p-6 border-l-4 border-amber-400">
                    <div class="flex items-center mb-4">
                        <i class="fas fa-lightbulb text-amber-600 text-xl mr-3"></i>
                        <h2 class="text-xl font-bold text-gray-900">Strategic Insights & Recommendations</h2>
                    </div>
                    <div id="executive-insights-container" class="space-y-3">
                        <div class="text-center text-gray-500 py-4">
                            <i class="fas fa-spinner fa-spin text-2xl"></i>
                            <p class="mt-2">Generating executive insights...</p>
                        </div>
                    </div>
                </div>

                <!-- Executive Filters Panel -->
                <div class="bg-white rounded-xl shadow-lg border border-gray-200">
                    <div class="p-6 border-b border-gray-200">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center">
                                <i class="fas fa-filter text-blue-600 text-lg mr-3"></i>
                                <h2 class="text-lg font-bold text-gray-900">Advanced Filters</h2>
                                <span class="ml-3 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full font-medium">Portfolio Analysis</span>
                            </div>
                            <div class="flex items-center space-x-2">
                                <button onclick="resetExecutiveFilters()" 
                                        class="text-gray-500 hover:text-gray-700 text-sm font-medium transition-colors">
                                    <i class="fas fa-undo mr-1"></i>Reset
                                </button>
                                <button onclick="applyExecutiveFilters()" 
                                        class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                                    <i class="fas fa-search mr-2"></i>Apply Filters
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div class="p-6">
                        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                            <!-- Technology Filter -->
                            <div class="space-y-2">
                                <label class="block text-sm font-semibold text-gray-700">Technology</label>
                                <select id="filter-technology" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="all">All Technologies</option>
                                </select>
                            </div>
                            
                            <!-- Country Filter -->
                            <div class="space-y-2">
                                <label class="block text-sm font-semibold text-gray-700">Country</label>
                                <select id="filter-country" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="all">All Countries</option>
                                </select>
                            </div>
                            
                            <!-- Status Filter -->
                            <div class="space-y-2">
                                <label class="block text-sm font-semibold text-gray-700">Status EN</label>
                                <select id="filter-status" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="all">All Statuses</option>
                                </select>
                            </div>
                            
                            <!-- Scale Filter -->
                            <div class="space-y-2">
                                <label class="block text-sm font-semibold text-gray-700">Scale per Project</label>
                                <select id="filter-scale" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="all">All Scales</option>
                                </select>
                            </div>
                            
                            <!-- RTB Range Filter -->
                            <div class="space-y-2">
                                <label class="block text-sm font-semibold text-gray-700">RTB Min</label>
                                <select id="filter-rtb" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="all">All RTB Ranges</option>
                                </select>
                            </div>
                            
                            <!-- Priority Filter -->
                            <div class="space-y-2">
                                <label class="block text-sm font-semibold text-gray-700">Priority</label>
                                <select id="filter-priority" class="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                                    <option value="all">All Priorities</option>
                                </select>
                            </div>
                        </div>
                        
                        <!-- Filter Status Indicator -->
                        <div class="mt-4 p-3 bg-gray-50 rounded-lg">
                            <div class="flex items-center justify-between">
                                <div class="flex items-center">
                                    <i class="fas fa-info-circle text-blue-500 mr-2"></i>
                                    <span class="text-sm font-medium text-gray-700">Filter Status:</span>
                                    <span id="filter-status-text" class="ml-2 text-sm text-gray-600">No filters applied</span>
                                </div>
                                <div class="text-sm text-gray-600">
                                    Projects shown: <span id="filtered-projects-count" class="font-semibold text-blue-600">-</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Strategic Framework Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    
                    <!-- Strategic Options Matrix -->
                    <div class="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-bold text-gray-900">
                                <i class="fas fa-th mr-2 text-blue-600"></i>
                                Strategic Options Matrix
                            </h3>
                            <span class="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full font-medium">BCG Framework</span>
                        </div>
                        <div class="h-80">
                            <canvas id="strategic-options-chart"></canvas>
                        </div>
                        <div class="mt-4 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg">
                            <strong>Strategic Quadrants:</strong> 
                            <span class="text-green-600">★ Stars</span> (Low Cost, High Impact) | 
                            <span class="text-yellow-600">? Question Marks</span> (Low Cost, Low Impact) | 
                            <span class="text-red-600">⚠ Dogs</span> (High Cost, Low Impact)
                        </div>
                    </div>

                    <!-- Value Creation Waterfall -->
                    <div class="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-bold text-gray-900">
                                <i class="fas fa-chart-bar mr-2 text-green-600"></i>
                                Portfolio Progression
                            </h3>
                            <span class="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">Value Creation</span>
                        </div>
                        <div class="h-80">
                            <canvas id="value-waterfall-chart"></canvas>
                        </div>
                        <div class="mt-4 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg">
                            <strong>Portfolio Flow:</strong> Capacity progression through development stages, indicating portfolio velocity and execution capability
                        </div>
                    </div>

                    <!-- Risk-Return Investment Matrix -->
                    <div class="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-bold text-gray-900">
                                <i class="fas fa-crosshairs mr-2 text-purple-600"></i>
                                Investment Decision Framework
                            </h3>
                            <span class="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full font-medium">Risk-Return</span>
                        </div>
                        <div class="h-80">
                            <canvas id="risk-return-chart"></canvas>
                        </div>
                        <div class="mt-4 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg">
                            <strong>Investment Thesis:</strong> 
                            <span class="text-green-600">Green Zone</span> (Low Risk, High Return) | 
                            <span class="text-orange-600">Evaluation Zone</span> (High Risk, High Return) | 
                            <span class="text-red-600">Avoid Zone</span> (High Risk, Low Return)
                        </div>
                    </div>

                    <!-- Geographic Diversification -->
                    <div class="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
                        <div class="flex items-center justify-between mb-4">
                            <h3 class="text-lg font-bold text-gray-900">
                                <i class="fas fa-globe-americas mr-2 text-indigo-600"></i>
                                Geographic Diversification
                            </h3>
                            <span class="text-xs bg-indigo-100 text-indigo-800 px-2 py-1 rounded-full font-medium">Risk Management</span>
                        </div>
                        <div class="h-80">
                            <canvas id="geographic-diversification-chart"></canvas>
                        </div>
                        <div class="mt-4 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg">
                            <strong>Concentration Risk:</strong> Portfolio exposure by country. Optimal diversification reduces political and regulatory risks.
                        </div>
                    </div>

                </div>

                <!-- Executive Action Items -->
                <div class="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
                    <div class="flex items-center mb-6">
                        <i class="fas fa-clipboard-check text-red-600 text-xl mr-3"></i>
                        <h3 class="text-xl font-bold text-gray-900">Strategic Action Items</h3>
                        <span class="ml-auto text-xs bg-red-100 text-red-800 px-3 py-1 rounded-full font-medium">Executive Priority</span>
                    </div>
                    
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <div class="bg-blue-50 rounded-lg p-4 border border-blue-200">
                            <div class="flex items-center mb-2">
                                <i class="fas fa-rocket text-blue-600 mr-2"></i>
                                <h4 class="font-semibold text-blue-900">Portfolio Acceleration</h4>
                            </div>
                            <p class="text-sm text-blue-800">Identify bottlenecks in RTB pipeline and allocate additional resources to high-impact projects</p>
                            <div class="mt-3 text-xs text-blue-600 font-medium">Impact: High | Effort: Medium</div>
                        </div>
                        
                        <div class="bg-green-50 rounded-lg p-4 border border-green-200">
                            <div class="flex items-center mb-2">
                                <i class="fas fa-globe text-green-600 mr-2"></i>
                                <h4 class="font-semibold text-green-900">Geographic Expansion</h4>
                            </div>
                            <p class="text-sm text-green-800">Evaluate opportunities in new markets to reduce country concentration risk</p>
                            <div class="mt-3 text-xs text-green-600 font-medium">Impact: High | Effort: High</div>
                        </div>
                        
                        <div class="bg-purple-50 rounded-lg p-4 border border-purple-200">
                            <div class="flex items-center mb-2">
                                <i class="fas fa-cogs text-purple-600 mr-2"></i>
                                <h4 class="font-semibold text-purple-900">Operational Excellence</h4>
                            </div>
                            <p class="text-sm text-purple-800">Optimize CAPEX efficiency and benchmark against industry standards</p>
                            <div class="mt-3 text-xs text-purple-600 font-medium">Impact: Medium | Effort: Low</div>
                        </div>
                    </div>
                </div>
                </div>

                <!-- Main Executive Dashboard Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <!-- Deal Funnel -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-funnel-dollar mr-2 text-cortex-blue"></i>
                            Deal Funnel
                        </h3>
                        <div style="height: 300px;">
                            <canvas id="dealFunnelChart"></canvas>
                        </div>
                    </div>

                    <!-- Country Distribution -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-globe mr-2 text-cortex-blue"></i>
                            Mapa por País (CAPEX)
                        </h3>
                        <div style="height: 300px;">
                            <canvas id="countryMapChart"></canvas>
                        </div>
                    </div>

                    <!-- CAPEX vs Budget -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-line mr-2 text-cortex-blue"></i>
                            CAPEX vs Presupuesto
                        </h3>
                        <div style="height: 300px;">
                            <canvas id="capexBudgetChart"></canvas>
                        </div>
                    </div>
                </div>

                <!-- Top 10 Deals by CO₂ -->
                <div class="bg-white shadow rounded-lg">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <div class="flex items-center justify-between">
                            <h3 class="text-lg font-semibold text-gray-900">
                                <i class="fas fa-trophy mr-2 text-cortex-blue"></i>
                                Top 10 Deals por tCO₂ a 25 años
                            </h3>
                            <div class="text-sm text-gray-500">
                                Click "Abrir Data Room" para acceder a documentos
                            </div>
                        </div>
                    </div>
                    <div class="p-6">
                        <div id="top-deals-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                            <!-- Top deals will be loaded here -->
                        </div>
                    </div>
                </div>

                <!-- Quick Actions Executive -->
                <div class="bg-white shadow rounded-lg p-6">
                    <h3 class="text-lg font-semibold text-gray-900 mb-4">
                        <i class="fas fa-bolt mr-2 text-cortex-blue"></i>
                        Acciones Rápidas
                    </h3>
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <button onclick="showSection('pipeline')" class="flex items-center p-4 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors text-left">
                            <i class="fas fa-table text-cortex-blue text-2xl mr-4"></i>
                            <div>
                                <div class="font-semibold text-gray-900">Pipeline Deep Dive</div>
                                <div class="text-sm text-gray-500">Tabla maestra y análisis</div>
                            </div>
                        </button>
                        
                        <button onclick="showSection('milestones')" class="flex items-center p-4 bg-green-50 hover:bg-green-100 rounded-lg transition-colors text-left">
                            <i class="fas fa-calendar-check text-cortex-green text-2xl mr-4"></i>
                            <div>
                                <div class="font-semibold text-gray-900">Milestones & RTB</div>
                                <div class="text-sm text-gray-500">Gantt y heatmap</div>
                            </div>
                        </button>
                        
                        <button onclick="showSection('financials')" class="flex items-center p-4 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors text-left">
                            <i class="fas fa-chart-line text-cortex-orange text-2xl mr-4"></i>
                            <div>
                                <div class="font-semibold text-gray-900">Análisis Financiero</div>
                                <div class="text-sm text-gray-500">CAPEX y curvas de costo</div>
                            </div>
                        </button>
                        
                        <button onclick="showSection('dataroom')" class="flex items-center p-4 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors text-left">
                            <i class="fas fa-folder-open text-purple-600 text-2xl mr-4"></i>
                            <div>
                                <div class="font-semibold text-gray-900">Data Room</div>
                                <div class="text-sm text-gray-500">Documentos y Google Drive</div>
                            </div>
                        </button>
                        
                        <button onclick="generateExecutiveReport()" class="flex items-center p-4 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors text-left">
                            <i class="fas fa-file-pdf text-purple-600 text-2xl mr-4"></i>
                            <div>
                                <div class="font-semibold text-gray-900">Reporte GP</div>
                                <div class="text-sm text-gray-500">Exportar PDF</div>
                            </div>
                        </button>
                    </div>
                </div>
            </div>
            
            <!-- Pipeline Deep Dive Section (Página 2) -->
            <div id="pipeline-section" class="space-y-6 hidden">
                <!-- Header -->
                <div class="bg-white shadow rounded-lg p-6">
                    <div class="flex items-center justify-between">
                        <div>
                            <h1 class="text-2xl font-bold text-gray-900">
                                <i class="fas fa-table mr-3 text-cortex-blue"></i>
                                Pipeline Deep Dive
                            </h1>
                            <p class="text-gray-600 mt-1">Tabla maestra por Project_ID con análisis detallado</p>
                        </div>
                        <div class="flex items-center space-x-3">
                            <button onclick="exportPipelineData()" 
                                    class="bg-cortex-green text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
                                <i class="fas fa-download mr-2"></i>
                                Exportar CSV
                            </button>
                            <button onclick="initializePipelineDeepDive()" 
                                    class="bg-cortex-blue text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                                <i class="fas fa-sync mr-2"></i>
                                Actualizar
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Pipeline Stats -->
                <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-project-diagram text-cortex-blue text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Total Proyectos</p>
                                <p class="text-2xl font-bold text-gray-900" id="pipeline-total-projects">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-dollar-sign text-cortex-green text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">CAPEX Total</p>
                                <p class="text-2xl font-bold text-gray-900" id="pipeline-total-capex">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-bolt text-cortex-orange text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">MW Totales</p>
                                <p class="text-2xl font-bold text-gray-900" id="pipeline-total-mw">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-calculator text-purple-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">$/MW Promedio</p>
                                <p class="text-2xl font-bold text-gray-900" id="pipeline-avg-capex-per-mw">-</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Filters -->
                <div class="bg-white shadow rounded-lg p-6">
                    <h3 class="text-lg font-semibold text-gray-900 mb-4">Filtros</h3>
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
                            <input type="text" id="pipeline-search" placeholder="Nombre o ID de proyecto" 
                                   class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">País</label>
                            <select id="pipeline-country-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los países</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Tecnología</label>
                            <select id="pipeline-technology-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todas las tecnologías</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                            <select id="pipeline-status-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los estados</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Charts Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Bubble Chart -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-scatter mr-2 text-cortex-blue"></i>
                            Bubble Chart: MW vs $/MW
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="bubbleChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Tamaño de burbuja = CO₂ a 25 años. Colores = Fase del proyecto.
                        </p>
                    </div>

                    <!-- Waterfall Chart -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-bar mr-2 text-cortex-blue"></i>
                            CAPEX por Fase
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="waterfallChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Distribución del CAPEX total por fase del pipeline.
                        </p>
                    </div>
                </div>

                <!-- Master Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-lg">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <h3 class="text-lg font-semibold text-gray-900">
                            <i class="fas fa-table mr-2"></i>
                            Tabla Maestra del Pipeline
                        </h3>
                        <p class="text-sm text-gray-500 mt-1">
                            MW, CAPEX, $/MW, $/tCO₂(25y), Status, RTB, País, Tecnología, Scale, Riesgo
                        </p>
                    </div>
                    
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Project ID
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Proyecto
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        MW
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        CAPEX
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        $/MW
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        $/tCO₂(25y)
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Status
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        RTB
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Scale
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Riesgo
                                    </th>
                                </tr>
                            </thead>
                            <tbody id="pipeline-table-body" class="bg-white divide-y divide-gray-200">
                                <!-- Data will be loaded here -->
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- Legend -->
                    <div class="px-6 py-4 border-t border-gray-200 bg-gray-50">
                        <h4 class="text-sm font-medium text-gray-900 mb-2">Leyenda:</h4>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                            <div>
                                <strong>RTB Semáforo:</strong>
                                <span class="ml-2">
                                    <span class="inline-block w-3 h-3 bg-green-500 rounded-full mr-1"></span>≤ 90 días
                                    <span class="inline-block w-3 h-3 bg-yellow-500 rounded-full mr-1 ml-3"></span>90-180 días  
                                    <span class="inline-block w-3 h-3 bg-red-500 rounded-full mr-1 ml-3"></span>> 180 días
                                </span>
                            </div>
                            <div>
                                <strong>Scale:</strong> Small (<5MW), Medium (5-50MW), Large (50-200MW), Utility (>200MW)
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Milestones & RTB Section (Página 3) -->
            <div id="milestones-section" class="space-y-6 hidden">
                <!-- Header -->
                <div class="bg-white shadow rounded-lg p-6">
                    <div class="flex items-center justify-between">
                        <div>
                            <h1 class="text-2xl font-bold text-gray-900">
                                <i class="fas fa-calendar-check mr-3 text-cortex-blue"></i>
                                Milestones & RTB
                            </h1>
                            <p class="text-gray-600 mt-1">Gantt chart y heatmap de hitos por proyecto</p>
                        </div>
                        <div class="flex items-center space-x-3">
                            <button onclick="exportMilestonesData()" 
                                    class="bg-cortex-green text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
                                <i class="fas fa-download mr-2"></i>
                                Exportar CSV
                            </button>
                            <button onclick="generateMilestonesReport()" 
                                    class="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors">
                                <i class="fas fa-file-pdf mr-2"></i>
                                Reporte
                            </button>
                            <button onclick="initializeMilestonesRTB()" 
                                    class="bg-cortex-blue text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                                <i class="fas fa-sync mr-2"></i>
                                Actualizar
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Milestones Stats -->
                <div class="grid grid-cols-1 md:grid-cols-6 gap-6">
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-project-diagram text-cortex-blue text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Proyectos</p>
                                <p class="text-2xl font-bold text-gray-900" id="milestones-total-projects">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-calendar-day text-cortex-orange text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Total Hitos</p>
                                <p class="text-2xl font-bold text-gray-900" id="milestones-total-milestones">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-check-circle text-green-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Completados</p>
                                <p class="text-2xl font-bold text-gray-900" id="milestones-completed">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-exclamation-triangle text-red-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Atrasados</p>
                                <p class="text-2xl font-bold text-gray-900" id="milestones-overdue">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-clock text-yellow-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Próximos</p>
                                <p class="text-2xl font-bold text-gray-900" id="milestones-upcoming">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-percentage text-purple-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">% Completado</p>
                                <p class="text-2xl font-bold text-gray-900" id="milestones-avg-completion">-</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Filters -->
                <div class="bg-white shadow rounded-lg p-6">
                    <h3 class="text-lg font-semibold text-gray-900 mb-4">Filtros</h3>
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
                            <input type="text" id="milestones-search" placeholder="Nombre de hito o proyecto" 
                                   class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Proyecto</label>
                            <select id="milestones-project-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los proyectos</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Estado</label>
                            <select id="milestones-status-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los estados</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
                            <select id="milestones-type-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los tipos</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Charts Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- RTB Heatmap -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-th mr-2 text-cortex-blue"></i>
                            Heatmap RTB por País/Mes
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="rtbHeatmapChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Verde ≤90 días, Amarillo 90-180 días, Rojo >180 días
                        </p>
                    </div>

                    <!-- Gantt Chart -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-gantt mr-2 text-cortex-blue"></i>
                            Cronograma de Hitos (Top 10)
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="ganttChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Vista simplificada de los primeros 10 proyectos por fecha
                        </p>
                    </div>
                </div>

                <!-- Milestones Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-lg">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <h3 class="text-lg font-semibold text-gray-900">
                            <i class="fas fa-table mr-2"></i>
                            Tabla de Hitos
                        </h3>
                        <p class="text-sm text-gray-500 mt-1">
                            Listado completo de hitos con estado RTB y progreso
                        </p>
                    </div>
                    
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Project ID
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Proyecto
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Hito
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Tipo
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Fecha Planificada
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Fecha Real
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Estado
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        RTB
                                    </th>
                                </tr>
                            </thead>
                            <tbody id="milestones-table-body" class="bg-white divide-y divide-gray-200">
                                <!-- Data will be loaded here -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            
            <!-- Financials Section (Página 4) -->
            <div id="financials-section" class="space-y-6 hidden">
                <!-- Header -->
                <div class="bg-white shadow rounded-lg p-6">
                    <div class="flex items-center justify-between">
                        <div>
                            <h1 class="text-2xl font-bold text-gray-900">
                                <i class="fas fa-chart-line mr-3 text-cortex-blue"></i>
                                Análisis Financiero
                            </h1>
                            <p class="text-gray-600 mt-1">CAPEX por país, curva de costos y análisis $/MW comparativo</p>
                        </div>
                        <div class="flex items-center space-x-3">
                            <button onclick="exportFinancialData()" 
                                    class="bg-cortex-green text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
                                <i class="fas fa-download mr-2"></i>
                                Exportar CSV
                            </button>
                            <button onclick="generateFinancialReport()" 
                                    class="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors">
                                <i class="fas fa-file-pdf mr-2"></i>
                                Reporte
                            </button>
                            <button onclick="initializeFinancials()" 
                                    class="bg-cortex-blue text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                                <i class="fas fa-sync mr-2"></i>
                                Actualizar
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Financial Stats -->
                <div class="grid grid-cols-1 md:grid-cols-6 gap-6">
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-dollar-sign text-cortex-blue text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">CAPEX Total</p>
                                <p class="text-2xl font-bold text-gray-900" id="financials-total-capex">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-bolt text-cortex-orange text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">MW Totales</p>
                                <p class="text-2xl font-bold text-gray-900" id="financials-total-mw">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-calculator text-purple-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">$/MW Promedio</p>
                                <p class="text-2xl font-bold text-gray-900" id="financials-avg-capex-per-mw">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-globe text-green-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Países</p>
                                <p class="text-2xl font-bold text-gray-900" id="financials-countries">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-leaf text-green-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">tCO₂ Ahorradas</p>
                                <p class="text-2xl font-bold text-gray-900" id="financials-total-co2-savings">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-tree text-green-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">$/tCO₂ Promedio</p>
                                <p class="text-2xl font-bold text-gray-900" id="financials-avg-cost-per-co2">-</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Filters -->
                <div class="bg-white shadow rounded-lg p-6">
                    <h3 class="text-lg font-semibold text-gray-900 mb-4">Filtros</h3>
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
                            <input type="text" id="financials-search" placeholder="Nombre o ID de proyecto" 
                                   class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">País</label>
                            <select id="financials-country-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los países</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Tecnología</label>
                            <select id="financials-technology-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todas las tecnologías</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Escala</label>
                            <select id="financials-scale-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todas las escalas</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Charts Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- CAPEX by Country -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-pie mr-2 text-cortex-blue"></i>
                            CAPEX por País
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="capexByCountryChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Distribución del CAPEX total por país con número de proyectos
                        </p>
                    </div>

                    <!-- Cost Curve -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-line mr-2 text-cortex-blue"></i>
                            Curva de Costos
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="costCurveChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Curva de costos acumulativa ordenada por $/MW. Colores por tecnología.
                        </p>
                    </div>

                    <!-- CAPEX per MW Analysis -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-bar mr-2 text-cortex-blue"></i>
                            $/MW por Tecnología
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="capexPerMwChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Comparativo de costos promedio por MW según tecnología
                        </p>
                    </div>

                    <!-- Financial Trends -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-trending-up mr-2 text-cortex-blue"></i>
                            Tendencias Financieras
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="financialTrendsChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Evolución del CAPEX, capacidad y número de proyectos por trimestre
                        </p>
                    </div>
                </div>

                <!-- Financial Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-lg">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <h3 class="text-lg font-semibold text-gray-900">
                            <i class="fas fa-table mr-2"></i>
                            Tabla de Datos Financieros
                        </h3>
                        <p class="text-sm text-gray-500 mt-1">
                            Análisis detallado por proyecto con métricas financieras clave
                        </p>
                    </div>
                    
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Project ID
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Proyecto
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        País
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Tecnología
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        MW
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        CAPEX
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        $/MW
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        $/tCO₂(25y)
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Escala
                                    </th>
                                </tr>
                            </thead>
                            <tbody id="financials-table-body" class="bg-white divide-y divide-gray-200">
                                <!-- Data will be loaded here -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            
            <!-- Data Room Section (Página 5) -->
            <div id="dataroom-section" class="space-y-6 hidden">
                <!-- Header -->
                <div class="bg-white shadow rounded-lg p-6">
                    <div class="flex items-center justify-between">
                        <div>
                            <h1 class="text-2xl font-bold text-gray-900">
                                <i class="fas fa-folder-open mr-3 text-cortex-blue"></i>
                                Data Room
                            </h1>
                            <p class="text-gray-600 mt-1">Repositorio de documentos con acceso directo a Google Drive</p>
                        </div>
                        <div class="flex items-center space-x-3">
                            <button onclick="exportDocumentsData()" 
                                    class="bg-cortex-green text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors">
                                <i class="fas fa-download mr-2"></i>
                                Exportar CSV
                            </button>
                            <button onclick="generateDataRoomReport()" 
                                    class="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors">
                                <i class="fas fa-file-pdf mr-2"></i>
                                Reporte
                            </button>
                            <button onclick="initializeDataRoom()" 
                                    class="bg-cortex-blue text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors">
                                <i class="fas fa-sync mr-2"></i>
                                Actualizar
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Data Room Stats -->
                <div class="grid grid-cols-1 md:grid-cols-6 gap-6">
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-file text-cortex-blue text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Total Documentos</p>
                                <p class="text-2xl font-bold text-gray-900" id="dataroom-total-documents">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-project-diagram text-cortex-orange text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Proyectos</p>
                                <p class="text-2xl font-bold text-gray-900" id="dataroom-total-projects">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-tags text-purple-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Tipos Documento</p>
                                <p class="text-2xl font-bold text-gray-900" id="dataroom-document-types">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-hdd text-green-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Tamaño Total</p>
                                <p class="text-2xl font-bold text-gray-900" id="dataroom-total-size">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-upload text-blue-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Recientes (30d)</p>
                                <p class="text-2xl font-bold text-gray-900" id="dataroom-recent-uploads">-</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="bg-white shadow rounded-lg p-6">
                        <div class="flex items-center">
                            <div class="flex-shrink-0">
                                <i class="fas fa-calculator text-yellow-600 text-2xl"></i>
                            </div>
                            <div class="ml-4">
                                <p class="text-sm font-medium text-gray-500">Docs/Proyecto</p>
                                <p class="text-2xl font-bold text-gray-900" id="dataroom-avg-docs-per-project">-</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Filters -->
                <div class="bg-white shadow rounded-lg p-6">
                    <h3 class="text-lg font-semibold text-gray-900 mb-4">Filtros</h3>
                    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Buscar</label>
                            <input type="text" id="dataroom-search" placeholder="Nombre de documento" 
                                   class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Proyecto</label>
                            <select id="dataroom-project-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los proyectos</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
                            <select id="dataroom-type-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los tipos</option>
                            </select>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700 mb-1">Acceso</label>
                            <select id="dataroom-access-filter" class="w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue">
                                <option value="">Todos los niveles</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Charts Grid -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <!-- Documents Distribution -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-chart-bar mr-2 text-cortex-blue"></i>
                            Distribución por Tipo de Documento
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="documentsChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Cantidad de documentos por categoría
                        </p>
                    </div>

                    <!-- Access Level Distribution -->
                    <div class="bg-white shadow rounded-lg p-6">
                        <h3 class="text-lg font-semibold text-gray-900 mb-4">
                            <i class="fas fa-shield-alt mr-2 text-cortex-blue"></i>
                            Niveles de Acceso
                        </h3>
                        <div style="height: 400px;">
                            <canvas id="accessChart"></canvas>
                        </div>
                        <p class="text-sm text-gray-500 mt-2">
                            <i class="fas fa-info-circle mr-1"></i>
                            Distribución de documentos por nivel de acceso
                        </p>
                    </div>
                </div>

                <!-- Documents Table -->
                <div class="bg-white shadow overflow-hidden sm:rounded-lg">
                    <div class="px-6 py-4 border-b border-gray-200">
                        <div class="flex items-center justify-between">
                            <div>
                                <h3 class="text-lg font-semibold text-gray-900">
                                    <i class="fas fa-table mr-2"></i>
                                    Repositorio de Documentos
                                </h3>
                                <p class="text-sm text-gray-500 mt-1">
                                    Acceso directo a documentos almacenados en Google Drive
                                </p>
                            </div>
                            <div class="flex items-center space-x-2">
                                <button onclick="bulkUpdateAccess()" 
                                        class="bg-gray-600 text-white px-3 py-1 rounded text-sm hover:bg-gray-700 transition-colors">
                                    <i class="fas fa-edit mr-1"></i>
                                    Actualizar Acceso
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Project ID
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Documento
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Tipo
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Fecha Subida
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Tamaño
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Versión
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Acceso
                                    </th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Google Drive
                                    </th>
                                </tr>
                            </thead>
                            <tbody id="dataroom-table-body" class="bg-white divide-y divide-gray-200">
                                <!-- Data will be loaded here -->
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- Legend -->
                    <div class="px-6 py-4 border-t border-gray-200 bg-gray-50">
                        <h4 class="text-sm font-medium text-gray-900 mb-2">Niveles de Acceso:</h4>
                        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-gray-600">
                            <div class="flex items-center">
                                <span class="inline-block w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                                <strong>Public:</strong> Acceso libre
                            </div>
                            <div class="flex items-center">
                                <span class="inline-block w-3 h-3 bg-yellow-500 rounded-full mr-2"></span>
                                <strong>Restricted:</strong> Con permisos
                            </div>
                            <div class="flex items-center">
                                <span class="inline-block w-3 h-3 bg-red-500 rounded-full mr-2"></span>
                                <strong>Private:</strong> Solo propietario
                            </div>
                            <div class="flex items-center">
                                <span class="inline-block w-3 h-3 bg-blue-500 rounded-full mr-2"></span>
                                <strong>Team Only:</strong> Solo equipo
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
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
                        <div class="text-sm text-gray-500">
                            <i class="fas fa-info-circle mr-1"></i>
                            Use el botón "Nuevo" en el header para crear inversiones
                        </div>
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

            <!-- Google Sheets Integration Section -->
            <div id="sheets-section" class="hidden space-y-6">
                <div class="sm:flex sm:items-center">
                    <div class="sm:flex-auto">
                        <h1 class="text-xl font-semibold text-gray-900">Integración con Google Sheets</h1>
                        <p class="mt-2 text-sm text-gray-700">Configurar y sincronizar datos desde Google Sheets</p>
                    </div>
                    <div class="mt-4 sm:mt-0 sm:ml-16 sm:flex-none">
                        <button id="sync-sheets-btn" type="button" class="inline-flex items-center justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none">
                            <i class="fas fa-sync mr-2"></i>Sincronizar Ahora
                        </button>
                    </div>
                </div>

                <!-- Configuration Status -->
                <div class="bg-white overflow-hidden shadow rounded-lg">
                    <div class="px-4 py-5 sm:p-6">
                        <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                            <i class="fas fa-cog mr-2"></i>Estado de Configuración
                        </h3>
                        
                        <div id="sheets-status" class="space-y-4">
                            <!-- Status will be loaded here -->
                        </div>
                        
                        <div class="mt-6">
                            <button id="configure-sheets-btn" class="btn-primary">
                                <i class="fas fa-settings mr-2"></i>Configurar Google Sheets
                            </button>
                            <button id="download-template-btn" class="btn-secondary ml-3">
                                <i class="fas fa-download mr-2"></i>Descargar Template
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Sync History -->
                <div class="bg-white shadow overflow-hidden sm:rounded-md">
                    <div class="px-4 py-5 sm:px-6">
                        <h3 class="text-lg leading-6 font-medium text-gray-900">
                            <i class="fas fa-history mr-2"></i>Historial de Sincronización
                        </h3>
                        <p class="mt-1 max-w-2xl text-sm text-gray-500">
                            Últimas sincronizaciones con Google Sheets
                        </p>
                    </div>
                    <div id="sync-history" class="divide-y divide-gray-200">
                        <!-- Sync history will be loaded here -->
                    </div>
                </div>

                <!-- Available Sheets -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="px-4 py-5 sm:p-6">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                                <i class="fas fa-list mr-2"></i>Hojas Disponibles
                            </h3>
                            <div id="available-sheets" class="space-y-3">
                                <div class="flex items-center justify-between p-3 border-2 border-cortex-blue bg-blue-50 rounded-lg">
                                    <div class="flex items-center">
                                        <i class="fas fa-table text-cortex-blue mr-3"></i>
                                        <div>
                                            <div class="font-medium text-cortex-blue">Projects_Pipeline</div>
                                            <div class="text-sm text-blue-600">Tu hoja principal de proyectos</div>
                                        </div>
                                    </div>
                                    <span id="pipeline-last-sync" class="text-sm text-blue-600 font-medium">Configurar</span>
                                </div>
                                
                                <div class="p-3 border border-dashed border-gray-300 rounded-lg bg-gray-50">
                                    <div class="flex items-center">
                                        <i class="fas fa-plus text-gray-400 mr-3"></i>
                                        <div>
                                            <div class="font-medium text-gray-400">Hojas Futuras</div>
                                            <div class="text-sm text-gray-400">Configurar múltiples hojas si necesario</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white overflow-hidden shadow rounded-lg">
                        <div class="px-4 py-5 sm:p-6">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 mb-4">
                                <i class="fas fa-info-circle mr-2"></i>Instrucciones de Configuración
                            </h3>
                            <div class="space-y-4 text-sm">
                                <div class="flex items-start">
                                    <span class="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">1</span>
                                    <div>
                                        <div class="font-medium">Crear Google Sheet</div>
                                        <div class="text-gray-500">Descarga el template y créalo en Google Sheets</div>
                                    </div>
                                </div>
                                
                                <div class="flex items-start">
                                    <span class="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">2</span>
                                    <div>
                                        <div class="font-medium">Configurar Permisos</div>
                                        <div class="text-gray-500">Compartir la hoja con acceso de lectura</div>
                                    </div>
                                </div>
                                
                                <div class="flex items-start">
                                    <span class="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">3</span>
                                    <div>
                                        <div class="font-medium">Obtener ID</div>
                                        <div class="text-gray-500">Copiar el ID de la hoja desde la URL</div>
                                    </div>
                                </div>
                                
                                <div class="flex items-start">
                                    <span class="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-medium mr-3 mt-0.5">4</span>
                                    <div>
                                        <div class="font-medium">Configurar Sistema</div>
                                        <div class="text-gray-500">Introducir ID y configurar sincronización</div>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="mt-6 p-4 bg-yellow-50 rounded-lg">
                                <div class="flex">
                                    <i class="fas fa-exclamation-triangle text-yellow-400 mr-2 mt-0.5"></i>
                                    <div class="text-sm">
                                        <div class="font-medium text-yellow-800">Nota Importante</div>
                                        <div class="text-yellow-700">La sincronización sobrescribirá los datos locales con los datos de Google Sheets.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Data Migration Section -->
                <div class="bg-white shadow overflow-hidden sm:rounded-lg mb-6">
                    <div class="px-4 py-5 sm:px-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <h3 class="text-lg leading-6 font-medium text-gray-900">
                                    <i class="fas fa-exchange-alt mr-2"></i>Migración de Datos
                                </h3>
                                <p class="mt-1 max-w-2xl text-sm text-gray-500">
                                    Unificar datos de Projects_Pipeline con el sistema principal
                                </p>
                            </div>
                            <div class="flex items-center space-x-3">
                                <div id="migration-status" class="text-sm">
                                    <!-- Status will be loaded here -->
                                </div>
                                <button id="migrate-data-btn" type="button" class="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-cortex-blue hover:bg-blue-700 focus:outline-none">
                                    <i class="fas fa-arrow-right mr-2"></i>Migrar a Sistema Principal
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div class="px-4 py-4 border-t border-gray-200 bg-blue-50">
                        <div class="flex">
                            <i class="fas fa-info-circle text-blue-400 mr-2 mt-0.5"></i>
                            <div class="text-sm">
                                <div class="font-medium text-blue-800">¿Qué hace la migración?</div>
                                <div class="text-blue-700 mt-1">
                                    Transfiere tus 62 proyectos desde Projects_Pipeline a las tablas principales (Companies, Projects, Investments) 
                                    para que aparezcan en el dashboard principal y todos los análisis del sistema.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Projects Pipeline Data -->
                <div class="bg-white shadow overflow-hidden sm:rounded-lg">
                    <div class="px-4 py-5 sm:px-6">
                        <div class="flex items-center justify-between">
                            <div>
                                <h3 class="text-lg leading-6 font-medium text-gray-900">
                                    <i class="fas fa-database mr-2"></i>Datos Sincronizados - Projects_Pipeline
                                </h3>
                                <p class="mt-1 max-w-2xl text-sm text-gray-500">
                                    Datos importados desde tu hoja de Google Sheets (vista técnica)
                                </p>
                            </div>
                            <div class="flex items-center space-x-3">
                                <span id="pipeline-count" class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                    0 registros
                                </span>
                                <button id="refresh-pipeline-btn" type="button" class="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none">
                                    <i class="fas fa-refresh mr-1"></i>Actualizar
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Search and Filter -->
                    <div class="px-4 py-3 border-t border-gray-200 bg-gray-50">
                        <div class="flex items-center space-x-4">
                            <div class="flex-1">
                                <input id="pipeline-search" type="text" placeholder="Buscar en Projects Pipeline..." 
                                       class="block w-full border-gray-300 rounded-md shadow-sm focus:ring-cortex-blue focus:border-cortex-blue sm:text-sm">
                            </div>
                            <button id="search-pipeline-btn" type="button" class="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-cortex-blue hover:bg-blue-700 focus:outline-none">
                                <i class="fas fa-search mr-2"></i>Buscar
                            </button>
                        </div>
                    </div>
                    
                    <!-- Data Table -->
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Row ID</th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Datos Procesados</th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Última Sincronización</th>
                                    <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="pipeline-data-table" class="bg-white divide-y divide-gray-200">
                                <tr>
                                    <td colspan="4" class="px-6 py-4 text-center text-sm text-gray-500">
                                        No hay datos sincronizados. Configure Google Sheets y ejecute la primera sincronización.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    
                    <!-- Pagination -->
                    <div class="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                        <div class="flex-1 flex justify-between sm:hidden">
                            <button id="prev-page-mobile" class="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">Anterior</button>
                            <button id="next-page-mobile" class="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">Siguiente</button>
                        </div>
                        <div class="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                            <div>
                                <p class="text-sm text-gray-700">
                                    Mostrando <span id="showing-from" class="font-medium">0</span> a <span id="showing-to" class="font-medium">0</span> de <span id="total-records" class="font-medium">0</span> resultados
                                </p>
                            </div>
                            <div>
                                <nav class="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                                    <button id="prev-page" class="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50">
                                        <span class="sr-only">Previous</span>
                                        <i class="fas fa-chevron-left"></i>
                                    </button>
                                    <span id="page-info" class="relative inline-flex items-center px-4 py-2 border border-gray-300 bg-white text-sm font-medium text-gray-700">Página 1</span>
                                    <button id="next-page" class="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50">
                                        <span class="sr-only">Next</span>
                                        <i class="fas fa-chevron-right"></i>
                                    </button>
                                </nav>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>

        <!-- Modals -->
        
        <!-- Modal for New Project -->
        <div id="new-project-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full hidden z-50">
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

        <!-- Modal for New Investment -->
        <div id="new-investment-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full hidden z-50">
            <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
                <div class="mt-3">
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-lg font-medium text-gray-900">Crear Nueva Inversión</h3>
                        <button class="close-modal text-gray-400 hover:text-gray-600">
                            <i class="fas fa-times text-xl"></i>
                        </button>
                    </div>
                    
                    <form id="new-investment-form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Proyecto *</label>
                                <select name="project_id" required class="mt-1 form-select" id="investment-project-select">
                                    <option value="">Seleccionar proyecto</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Monto de Inversión (USD) *</label>
                                <input type="number" name="investment_amount" required class="mt-1 form-input" placeholder="50000000">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Fecha de Inversión *</label>
                                <input type="date" name="investment_date" required class="mt-1 form-input">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Tipo de Inversión *</label>
                                <select name="investment_type" required class="mt-1 form-select">
                                    <option value="">Seleccionar tipo</option>
                                    <option value="equity">Equity</option>
                                    <option value="debt">Deuda</option>
                                    <option value="mezzanine">Mezzanine</option>
                                    <option value="convertible">Convertible</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Porcentaje de Ownership (%)</label>
                                <input type="number" name="ownership_percentage" step="0.1" max="100" class="mt-1 form-input" placeholder="25.0">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Estado *</label>
                                <select name="status" required class="mt-1 form-select">
                                    <option value="committed">Comprometido</option>
                                    <option value="deployed">Desembolsado</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">IRR Esperado (%)</label>
                                <input type="number" name="expected_return" step="0.1" class="mt-1 form-input" placeholder="12.5">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Valoración Actual (USD)</label>
                                <input type="number" name="current_valuation" class="mt-1 form-input" placeholder="55000000">
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Notas</label>
                            <textarea name="notes" rows="3" class="mt-1 form-input" placeholder="Notas adicionales sobre la inversión..."></textarea>
                        </div>
                        
                        <div class="flex justify-end space-x-3 pt-6">
                            <button type="button" class="cancel-modal btn-secondary">Cancelar</button>
                            <button type="submit" class="btn-primary">Crear Inversión</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <!-- Modal for New Company -->
        <div id="new-company-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full hidden z-50">
            <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
                <div class="mt-3">
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-lg font-medium text-gray-900">Crear Nueva Compañía</h3>
                        <button class="close-modal text-gray-400 hover:text-gray-600">
                            <i class="fas fa-times text-xl"></i>
                        </button>
                    </div>
                    
                    <form id="new-company-form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Nombre de la Compañía *</label>
                                <input type="text" name="name" required class="mt-1 form-input" placeholder="ej. Renewable Energy Corp">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Tipo *</label>
                                <select name="type" required class="mt-1 form-select">
                                    <option value="">Seleccionar tipo</option>
                                    <option value="developer">Desarrollador</option>
                                    <option value="utility">Utility</option>
                                    <option value="contractor">Contratista</option>
                                    <option value="investor">Inversionista</option>
                                    <option value="other">Otro</option>
                                </select>
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Email de Contacto</label>
                                <input type="email" name="contact_email" class="mt-1 form-input" placeholder="contact@company.com">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Teléfono</label>
                                <input type="tel" name="contact_phone" class="mt-1 form-input" placeholder="+1 555-0123">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">País</label>
                                <input type="text" name="country" class="mt-1 form-input" placeholder="España">
                            </div>
                            
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Sitio Web</label>
                                <input type="url" name="website" class="mt-1 form-input" placeholder="https://company.com">
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Descripción</label>
                            <textarea name="description" rows="3" class="mt-1 form-input" placeholder="Descripción de la compañía y sus actividades..."></textarea>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Dirección</label>
                            <textarea name="address" rows="2" class="mt-1 form-input" placeholder="Dirección completa de la compañía..."></textarea>
                        </div>
                        
                        <div class="flex justify-end space-x-3 pt-6">
                            <button type="button" class="cancel-modal btn-secondary">Cancelar</button>
                            <button type="submit" class="btn-primary">Crear Compañía</button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <!-- Login Modal for Google Auth -->
        <div id="login-modal" class="fixed inset-0 bg-gray-600 bg-opacity-75 flex items-center justify-center z-50 hidden">
            <div class="auth-card">
                <div class="text-center mb-8">
                    <i class="fas fa-bolt text-cortex-blue text-4xl mb-4"></i>
                    <h1 class="text-2xl font-bold text-gray-900 mb-2">Cortex Energy</h1>
                    <p class="text-gray-600">Inicia sesión para acceder al sistema de gestión de inversiones</p>
                </div>
                
                <button id="google-login-btn" class="google-btn">
                    <img src="https://developers.google.com/identity/images/g-logo.png" alt="Google">
                    Continuar con Google
                </button>
                
                <div class="mt-6 text-center text-sm text-gray-500">
                    <p>Al continuar, aceptas nuestros términos de uso y política de privacidad</p>
                </div>
            </div>
        </div>

        <!-- Modal for Google Sheets Configuration -->
        <div id="sheets-config-modal" class="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full hidden z-50">
            <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
                <div class="mt-3">
                    <div class="flex items-center justify-between mb-4">
                        <div>
                            <h3 class="text-lg font-medium text-gray-900">Configurar Google Sheets - Projects_Pipeline</h3>
                            <p class="text-sm text-gray-500 mt-1">Conectar tu hoja específica de proyectos</p>
                        </div>
                        <button class="close-modal text-gray-400 hover:text-gray-600">
                            <i class="fas fa-times text-xl"></i>
                        </button>
                    </div>
                    
                    <form id="sheets-config-form" class="space-y-6">
                        <div>
                            <label class="block text-sm font-medium text-gray-700">ID de Google Sheets *</label>
                            <input type="text" name="spreadsheet_id" required class="mt-1 form-input" 
                                   placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms">
                            <p class="mt-1 text-sm text-gray-500">
                                Copia el ID desde la URL de tu Google Sheet: 
                                <code class="text-xs bg-gray-100 px-1 rounded">docs.google.com/spreadsheets/d/[ID]/edit</code>
                            </p>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">API Key de Google *</label>
                            <input type="password" name="api_key" required class="mt-1 form-input" 
                                   placeholder="AIza...">
                            <p class="mt-1 text-sm text-gray-500">
                                Crea una API Key en Google Cloud Console con acceso a Google Sheets API
                            </p>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Nombre de la Hoja *</label>
                            <input type="text" name="sheet_name" value="Projects_Pipeline" required class="mt-1 form-input">
                            <p class="mt-1 text-sm text-gray-500">
                                El nombre exacto de la pestaña en tu Google Sheet (case-sensitive)
                            </p>
                        </div>
                        
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700">Intervalo de Sincronización</label>
                                <select name="sync_interval" class="mt-1 form-select">
                                    <option value="5">Cada 5 minutos</option>
                                    <option value="15" selected>Cada 15 minutos</option>
                                    <option value="30">Cada 30 minutos</option>
                                    <option value="60">Cada hora</option>
                                    <option value="0">Solo manual</option>
                                </select>
                            </div>
                            
                            <div class="flex items-center">
                                <input type="checkbox" name="sync_enabled" id="sync_enabled" class="h-4 w-4 text-blue-600 rounded">
                                <label for="sync_enabled" class="ml-2 text-sm text-gray-700">Activar sincronización automática</label>
                            </div>
                        </div>
                        
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Hojas a Sincronizar</label>
                            <div class="mt-2 space-y-2">
                                <label class="flex items-center">
                                    <input type="checkbox" name="sync_sheets" value="companies" checked class="h-4 w-4 text-blue-600 rounded">
                                    <span class="ml-2 text-sm text-gray-700">Companies (Compañías)</span>
                                </label>
                                <label class="flex items-center">
                                    <input type="checkbox" name="sync_sheets" value="projects" checked class="h-4 w-4 text-blue-600 rounded">
                                    <span class="ml-2 text-sm text-gray-700">Projects (Proyectos)</span>
                                </label>
                                <label class="flex items-center">
                                    <input type="checkbox" name="sync_sheets" value="investments" checked class="h-4 w-4 text-blue-600 rounded">
                                    <span class="ml-2 text-sm text-gray-700">Investments (Inversiones)</span>
                                </label>
                                <label class="flex items-center">
                                    <input type="checkbox" name="sync_sheets" value="financial_metrics" checked class="h-4 w-4 text-blue-600 rounded">
                                    <span class="ml-2 text-sm text-gray-700">Financial Metrics (Métricas Financieras)</span>
                                </label>
                                <label class="flex items-center">
                                    <input type="checkbox" name="sync_sheets" value="portfolio_performance" checked class="h-4 w-4 text-blue-600 rounded">
                                    <span class="ml-2 text-sm text-gray-700">Portfolio Performance</span>
                                </label>
                            </div>
                        </div>
                        
                        <div class="bg-blue-50 p-4 rounded-lg">
                            <div class="flex">
                                <i class="fas fa-info-circle text-blue-400 mr-2 mt-0.5"></i>
                                <div class="text-sm">
                                    <div class="font-medium text-blue-800">Configuración Recomendada</div>
                                    <ul class="text-blue-700 mt-1 list-disc list-inside">
                                        <li>Haz que tu Google Sheet sea público o compártelo con acceso de lectura</li>
                                        <li>Usa el template proporcionado para mantener la estructura correcta</li>
                                        <li>La sincronización automática cada 15 minutos es suficiente para la mayoría de casos</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                        
                        <div class="flex justify-end space-x-3 pt-6">
                            <button type="button" class="cancel-modal btn-secondary">Cancelar</button>
                            <button type="button" id="test-connection-btn" class="btn-secondary">
                                <i class="fas fa-plug mr-2"></i>Probar Conexión
                            </button>
                            <button type="submit" class="btn-primary">
                                <i class="fas fa-save mr-2"></i>Guardar Configuración
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <script src="https://accounts.google.com/gsi/client" async defer></script>
        <script src="/static/executive-mckinsey.js"></script>
        <script src="/static/executive-view.js"></script>
        <script src="/static/pipeline-deep-dive.js"></script>
        <script src="/static/milestones-rtb.js"></script>
        <script src="/static/financials.js"></script>
        <script src="/static/data-room.js"></script>
        <script src="/static/diagnostics.js"></script>
        <script src="/static/app.js"></script>
    </body>
    </html>
  `)
})

// Executive View Legacy Endpoints (compatibility)
app.get('/api/executive/hero-kpis', async (c) => {
  try {
    const { env } = c;

    const heroKPIs = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(risk_adjusted_mw) as risk_adj_mw,
        SUM(f.risk_adjusted_capex) as risk_adj_capex,
        SUM(f.co2_savings_25y) as risk_adj_co2_yr,
        COUNT(CASE WHEN p.rtb_days_from_today <= 90 THEN 1 END) as rtb_next_90_days,
        ROUND(AVG(CASE 
          WHEN p.status_en = 'Pipeline' THEN 20
          WHEN p.status_en = 'Development' THEN 40  
          WHEN p.status_en = 'RTB' THEN 70
          WHEN p.status_en = 'Construction' THEN 85
          WHEN p.status_en = 'Operational' THEN 100
        END), 1) as avg_pipeline_percentage
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
    `).first();

    return c.json(heroKPIs || {});
  } catch (error) {
    console.error('Hero KPIs error:', error);
    return c.json({ error: 'Failed to fetch hero KPIs' }, 500);
  }
});

app.get('/api/executive/deal-funnel', async (c) => {
  try {
    const { env } = c;

    // Create deal funnel from projects data
    const dealFunnel = await env.DB.prepare(`
      SELECT 
        p.status_en as phase,
        COUNT(*) as count,
        SUM(p.risk_adjusted_mw) as mw,
        SUM(f.risk_adjusted_capex) as capex,
        AVG(p.rtb_days_from_today) as avg_rtb_days
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      GROUP BY p.status_en
      ORDER BY 
        CASE p.status_en
          WHEN 'Pipeline' THEN 1
          WHEN 'Development' THEN 2  
          WHEN 'RTB' THEN 3
          WHEN 'Construction' THEN 4
          WHEN 'Operational' THEN 5
        END
    `).all();

    return c.json(dealFunnel.results || []);
  } catch (error) {
    console.error('Deal Funnel error:', error);
    return c.json({ error: 'Failed to fetch deal funnel' }, 500);
  }
});

app.get('/api/executive/top-deals', async (c) => {
  try {
    const { env } = c;

    const topDeals = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        p.country,
        p.technology,
        p.risk_adjusted_mw,
        f.risk_adjusted_capex,
        f.co2_savings_25y,
        f.cost_per_co2_25y,
        p.status_en,
        p.rtb_days_from_today
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.co2_savings_25y IS NOT NULL
      ORDER BY f.co2_savings_25y DESC
      LIMIT 10
    `).all();

    return c.json(topDeals.results || []);
  } catch (error) {
    console.error('Top Deals error:', error);
    return c.json({ error: 'Failed to fetch top deals' }, 500);
  }
});

app.get('/api/executive/country-map', async (c) => {
  try {
    const { env } = c;

    const countryData = await env.DB.prepare(`
      SELECT 
        p.country,
        COUNT(*) as projects,
        SUM(p.risk_adjusted_mw) as total_mw,
        SUM(f.risk_adjusted_capex) as total_capex,
        SUM(f.co2_savings_25y) as total_co2_savings
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      GROUP BY p.country
      ORDER BY total_mw DESC
    `).all();

    return c.json(countryData.results || []);
  } catch (error) {
    console.error('Country Map error:', error);
    return c.json({ error: 'Failed to fetch country map data' }, 500);
  }
});

app.get('/api/executive/capex-vs-budget', async (c) => {
  try {
    const { env } = c;

    const capexVsBudget = await env.DB.prepare(`
      SELECT 
        p.country,
        SUM(f.risk_adjusted_capex) as actual_capex,
        SUM(f.risk_adjusted_capex * 1.1) as budget_capex,
        COUNT(*) as projects
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      GROUP BY p.country
      ORDER BY actual_capex DESC
      LIMIT 10
    `).all();

    return c.json(capexVsBudget.results || []);
  } catch (error) {
    console.error('CAPEX vs Budget error:', error);
    return c.json({ error: 'Failed to fetch CAPEX vs budget data' }, 500);
  }
});

// Debug Endpoints
app.get('/api/debug/table-count', async (c) => {
  try {
    const { env } = c;
    const table = c.req.query('table');
    
    if (!table) {
      return c.json({ error: 'Table parameter required' }, 400);
    }
    
    const result = await env.DB.prepare(`SELECT COUNT(*) as count FROM ${table}`).first();
    return c.json({ table, count: result?.count || 0 });
    
  } catch (error) {
    console.error(`Table count error for ${c.req.query('table')}:`, error);
    return c.json({ error: error.message }, 500);
  }
});

app.get('/api/debug/endpoints-status', async (c) => {
  try {
    const { env } = c;
    
    // Test database connection
    const dbTest = await env.DB.prepare('SELECT 1 as test').first();
    
    // Get table counts
    const tables = ['projects', 'financials_data', 'key_milestones', 'document_registry', 'projects_pipeline_extended'];
    const tableCounts = {};
    
    for (const table of tables) {
      try {
        const result = await env.DB.prepare(`SELECT COUNT(*) as count FROM ${table}`).first();
        tableCounts[table] = result?.count || 0;
      } catch (error) {
        tableCounts[table] = { error: error.message };
      }
    }
    
    return c.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: {
        connected: !!dbTest,
        tables: tableCounts
      },
      environment: {
        hasDB: !!env.DB,
        // Add other environment checks as needed
      }
    });
    
  } catch (error) {
    console.error('Debug endpoints status error:', error);
    return c.json({ error: error.message }, 500);
  }
});

// Executive View Multi-Sheet Endpoints
app.get('/api/multi-sheets/executive/stats', async (c) => {
  try {
    const { env } = c;

    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(risk_adjusted_mw) as total_mw,
        SUM(f.risk_adjusted_capex) as total_capex,
        SUM(f.co2_savings_25y) as total_co2_savings,
        COUNT(CASE WHEN p.rtb_days_from_today <= 90 THEN 1 END) as rtb_next_90_days,
        ROUND(AVG(CASE 
          WHEN p.status_en = 'Pipeline' THEN 20
          WHEN p.status_en = 'Development' THEN 40  
          WHEN p.status_en = 'RTB' THEN 70
          WHEN p.status_en = 'Construction' THEN 85
          WHEN p.status_en = 'Operational' THEN 100
        END), 1) as avg_pipeline_percentage
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
    `).first();

    return c.json(stats || {});
  } catch (error) {
    console.error('Executive Stats error:', error);
    return c.json({ error: 'Failed to fetch executive stats' }, 500);
  }
});

app.get('/api/multi-sheets/executive/top-deals', async (c) => {
  try {
    const { env } = c;

    const topDeals = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        p.country,
        p.technology,
        p.risk_adjusted_mw as mw,
        f.risk_adjusted_capex as capex,
        f.co2_savings_25y,
        f.capex_per_tco2 as cost_per_co2_25y,
        p.status_en as status,
        p.rtb_days_from_today as rtb_days
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.co2_savings_25y IS NOT NULL
      ORDER BY f.co2_savings_25y DESC
      LIMIT 10
    `).all();

    return c.json(topDeals.results || []);
  } catch (error) {
    console.error('Top Deals error:', error);
    return c.json({ error: 'Failed to fetch top deals' }, 500);
  }
});

// Pipeline Deep Dive Endpoints
app.get('/api/multi-sheets/pipeline/stats', async (c) => {
  try {
    const { env } = c;

    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(f.risk_adjusted_capex) as total_capex,
        SUM(p.risk_adjusted_mw) as total_mw,
        AVG(f.capex_per_mw) as avg_capex_per_mw
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
    `).first();

    return c.json(stats || {});
  } catch (error) {
    console.error('Pipeline Stats error:', error);
    return c.json({ error: 'Failed to fetch pipeline stats' }, 500);
  }
});

app.get('/api/multi-sheets/pipeline', async (c) => {
  try {
    const { env } = c;
    
    const projects = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        p.country,
        p.technology,
        p.risk_adjusted_mw as mw,
        f.risk_adjusted_capex as capex_total,
        f.capex_per_mw as cost_per_mw,
        f.capex_per_tco2 as cost_per_co2_25y,
        p.status_en as status,
        p.rtb_days_from_today as rtb_days,
        CASE 
          WHEN p.risk_adjusted_mw < 5 THEN 'Small'
          WHEN p.risk_adjusted_mw < 50 THEN 'Medium'
          WHEN p.risk_adjusted_mw < 200 THEN 'Large'
          ELSE 'Utility'
        END as scale,
        CASE 
          WHEN p.rtb_days_from_today <= 90 THEN 'Low'
          WHEN p.rtb_days_from_today <= 180 THEN 'Medium'
          ELSE 'High'
        END as risk
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      ORDER BY f.risk_adjusted_capex DESC
    `).all();

    return c.json(projects.results || []);
  } catch (error) {
    console.error('Pipeline Data error:', error);
    return c.json({ error: 'Failed to fetch pipeline data' }, 500);
  }
});

// Financials Endpoints
app.get('/api/multi-sheets/financials/stats', async (c) => {
  try {
    const { env } = c;

    const stats = await env.DB.prepare(`
      SELECT 
        SUM(f.risk_adjusted_capex) as totalCapex,
        SUM(p.risk_adjusted_mw) as totalMW,
        AVG(f.capex_per_mw) as avgCapexPerMW,
        COUNT(DISTINCT p.country) as countries,
        SUM(f.co2_savings_25y) as totalCO2Savings,
        AVG(f.capex_per_tco2) as avgCostPerCO2
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.risk_adjusted_capex IS NOT NULL
    `).first();

    return c.json(stats || {});
  } catch (error) {
    console.error('Financials Stats error:', error);
    return c.json({ error: 'Failed to fetch financials stats' }, 500);
  }
});

app.get('/api/multi-sheets/financials', async (c) => {
  try {
    const { env } = c;

    const financials = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        p.country,
        p.technology,
        p.risk_adjusted_mw as capacity_mw,
        f.risk_adjusted_capex as capex_total,
        f.capex_per_mw as cost_per_mw,
        f.capex_per_tco2 as cost_per_co2_25y,
        CASE 
          WHEN p.risk_adjusted_mw < 5 THEN 'Small'
          WHEN p.risk_adjusted_mw < 50 THEN 'Medium'
          WHEN p.risk_adjusted_mw < 200 THEN 'Large'
          ELSE 'Utility'
        END as scale
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.risk_adjusted_capex IS NOT NULL
      ORDER BY f.risk_adjusted_capex DESC
    `).all();

    return c.json(financials.results || []);
  } catch (error) {
    console.error('Financials Data error:', error);
    return c.json({ error: 'Failed to fetch financials data' }, 500);
  }
});

// Documents/Data Room Endpoints
app.get('/api/multi-sheets/documents/stats', async (c) => {
  try {
    const { env } = c;

    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as totalDocuments,
        COUNT(DISTINCT project_id) as totalProjects,
        COUNT(DISTINCT document_type) as documentTypes,
        '1.2 GB' as totalSize,
        COUNT(CASE WHEN date(upload_date) > date('now', '-30 days') THEN 1 END) as recentUploads,
        ROUND(CAST(COUNT(*) AS FLOAT) / COUNT(DISTINCT project_id), 1) as avgDocsPerProject
      FROM document_registry
    `).first();

    return c.json(stats || {});
  } catch (error) {
    console.error('Documents Stats error:', error);
    return c.json({ error: 'Failed to fetch documents stats' }, 500);
  }
});

// Milestones Endpoints
app.get('/api/multi-sheets/milestones/stats', async (c) => {
  try {
    const { env } = c;

    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(DISTINCT project_id) as totalProjects,
        COUNT(*) as totalMilestones,
        COUNT(CASE WHEN status = 'Completado' THEN 1 END) as completed,
        COUNT(CASE WHEN status = 'Atrasado' THEN 1 END) as overdue,
        COUNT(CASE WHEN status = 'En progreso' THEN 1 END) as upcoming,
        ROUND(
          CAST(COUNT(CASE WHEN status = 'Completado' THEN 1 END) AS FLOAT) / COUNT(*) * 100, 1
        ) as avgCompletion
      FROM key_milestones
    `).first();

    return c.json(stats || {});
  } catch (error) {
    console.error('Milestones Stats error:', error);
    return c.json({ error: 'Failed to fetch milestones stats' }, 500);
  }
});

app.get('/api/multi-sheets/milestones', async (c) => {
  try {
    const { env } = c;
    const { project_id, status, type, search } = c.req.query();

    let query = `
      SELECT 
        km.*,
        p.project_name,
        CASE 
          WHEN km.target_date IS NULL THEN 'gray'
          WHEN date(km.target_date) <= date('now', '+90 days') THEN 'green'
          WHEN date(km.target_date) <= date('now', '+180 days') THEN 'yellow'
          ELSE 'red'
        END as rtb_status
      FROM key_milestones km
      LEFT JOIN projects_pipeline_extended p ON km.project_id = p.project_id
      WHERE 1=1
    `;

    const params = [];
    if (project_id) {
      query += ' AND km.project_id = ?';
      params.push(project_id);
    }
    if (status) {
      query += ' AND km.status = ?';
      params.push(status);
    }
    if (type) {
      query += ' AND km.milestone_type = ?';
      params.push(type);
    }
    if (search) {
      query += ' AND (km.milestone_name LIKE ? OR p.project_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY km.target_date DESC LIMIT 100';

    const milestones = await env.DB.prepare(query).bind(...params).all();
    return c.json(milestones.results || []);
  } catch (error) {
    console.error('Milestones Data error:', error);
    return c.json({ error: 'Failed to fetch milestones data' }, 500);
  }
});

// Multi-Sheet Sync Endpoints
app.post('/api/multi-sheets/sync', async (c) => {
  try {
    const { env } = c;
    const body = await c.req.json();
    const { spreadsheetId = '1hcUoJDCGpJ2KTQV3E-GRJpDy36lcwdTQ58aczuQnsbw' } = body;

    // Import the multi-sheet service
    const { MultiSheetSyncService } = await import('./services/multi-sheet-sync-service.js');
    const service = new MultiSheetSyncService();
    
    const result = await service.syncAllSheets(spreadsheetId, env.DB);
    
    return c.json({
      success: true,
      message: 'Multi-sheet sync completed',
      results: result
    });
  } catch (error) {
    console.error('Multi-sheet sync error:', error);
    return c.json({ 
      success: false,
      error: 'Multi-sheet sync failed',
      details: error.message 
    }, 500);
  }
});

// Executive Dashboard - Hero KPIs
app.get('/api/multi-sheets/executive/hero-kpis', async (c) => {
  try {
    const { env } = c;

    const heroKPIs = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(risk_adjusted_mw) as risk_adj_mw,
        SUM(f.risk_adjusted_capex) as risk_adj_capex,
        SUM(f.co2_savings_25y) as risk_adj_co2_yr,
        COUNT(CASE WHEN p.rtb_days_from_today <= 90 THEN 1 END) as rtb_next_90_days,
        ROUND(AVG(CASE 
          WHEN p.status_en = 'Pipeline' THEN 20
          WHEN p.status_en = 'Development' THEN 40  
          WHEN p.status_en = 'RTB' THEN 70
          WHEN p.status_en = 'Construction' THEN 85
          WHEN p.status_en = 'Operational' THEN 100
        END), 1) as avg_pipeline_percentage
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
    `).first();

    return c.json(heroKPIs || {});
  } catch (error) {
    console.error('Hero KPIs error:', error);
    return c.json({ error: 'Failed to fetch hero KPIs' }, 500);
  }
});

// Deal Funnel
app.get('/api/multi-sheets/executive/deal-funnel', async (c) => {
  try {
    const { env } = c;

    const dealFunnel = await env.DB.prepare(`
      SELECT * FROM deal_funnel_view
    `).all();

    return c.json(dealFunnel.results || []);
  } catch (error) {
    console.error('Deal Funnel error:', error);
    return c.json({ error: 'Failed to fetch deal funnel' }, 500);
  }
});

// Top 10 Deals by CO₂
app.get('/api/multi-sheets/executive/top-deals-co2', async (c) => {
  try {
    const { env } = c;

    const topDeals = await env.DB.prepare(`
      SELECT * FROM top_deals_co2_view
    `).all();

    return c.json(topDeals.results || []);
  } catch (error) {
    console.error('Top Deals CO2 error:', error);
    return c.json({ error: 'Failed to fetch top deals' }, 500);
  }
});

// Pipeline Deep Dive Table
app.get('/api/multi-sheets/pipeline/deep-dive', async (c) => {
  try {
    const { env } = c;
    const { limit = 50, offset = 0, country, technology, status } = c.req.query();

    let query = `
      SELECT 
        p.project_id,
        p.project_name,
        p.technology,
        p.country,
        p.mw_capacity,
        f.capex_usd,
        f.capex_per_mw,
        f.capex_per_tco2,
        p.status_en,
        m.rtb_min_date,
        m.rtb_max_date,
        p.rtb_days_from_today,
        p.rtb_status_color,
        p.scale_per_project,
        p.risk_category
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      LEFT JOIN key_milestones m ON p.project_id = m.project_id AND m.milestone_type = 'RTB'
      WHERE 1=1
    `;
    
    const params = [];
    
    if (country) {
      query += ' AND p.country = ?';
      params.push(country);
    }
    
    if (technology) {
      query += ' AND p.technology = ?';
      params.push(technology);
    }
    
    if (status) {
      query += ' AND p.status_en = ?';
      params.push(status);
    }
    
    query += ' ORDER BY f.co2_savings_25y DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const result = await env.DB.prepare(query).bind(...params).all();
    return c.json(result.results || []);
  } catch (error) {
    console.error('Pipeline Deep Dive error:', error);
    return c.json({ error: 'Failed to fetch pipeline data' }, 500);
  }
});

// Milestones & RTB Gantt Data
app.get('/api/multi-sheets/milestones/gantt', async (c) => {
  try {
    const { env } = c;

    const ganttData = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        m.milestone_type,
        m.milestone_name,
        m.target_date,
        m.rtb_min_date,
        m.rtb_max_date,
        m.status,
        m.risk_level,
        p.rtb_days_from_today,
        p.rtb_status_color
      FROM projects_pipeline_extended p
      LEFT JOIN key_milestones m ON p.project_id = m.project_id
      WHERE m.milestone_type IN ('RTB', 'Financial_Close', 'COD', 'Permits')
      ORDER BY m.target_date ASC
    `).all();

    return c.json(ganttData.results || []);
  } catch (error) {
    console.error('Gantt data error:', error);
    return c.json({ error: 'Failed to fetch gantt data' }, 500);
  }
});

// Milestone Heatmap
app.get('/api/multi-sheets/milestones/rtb-heatmap', async (c) => {
  try {
    const { env } = c;

    const heatmapData = await env.DB.prepare(`
      SELECT 
        strftime('%Y-%m', target_date) as month,
        COUNT(*) as milestone_count,
        milestone_type
      FROM key_milestones 
      WHERE target_date IS NOT NULL 
        AND target_date >= date('now', '-12 months')
        AND target_date <= date('now', '+24 months')
      GROUP BY strftime('%Y-%m', target_date), milestone_type
      ORDER BY month ASC
    `).all();

    return c.json(heatmapData.results || []);
  } catch (error) {
    console.error('Heatmap data error:', error);
    return c.json({ error: 'Failed to fetch heatmap data' }, 500);
  }
});

// Financial Analytics
app.get('/api/multi-sheets/financials/capex-by-country', async (c) => {
  try {
    const { env } = c;

    const countryData = await env.DB.prepare(`
      SELECT 
        p.country,
        COUNT(*) as project_count,
        SUM(f.capex_usd) as total_capex,
        AVG(f.capex_per_mw) as avg_capex_per_mw,
        AVG(f.capex_per_tco2) as avg_capex_per_tco2,
        SUM(f.co2_savings_25y) as total_co2_savings
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.capex_usd IS NOT NULL
      GROUP BY p.country
      ORDER BY total_capex DESC
    `).all();

    return c.json(countryData.results || []);
  } catch (error) {
    console.error('Country financials error:', error);
    return c.json({ error: 'Failed to fetch country financials' }, 500);
  }
});

// Cost Curve Data
app.get('/api/multi-sheets/financials/cost-curve', async (c) => {
  try {
    const { env } = c;

    const costCurve = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        f.capex_per_tco2,
        f.co2_savings_25y,
        SUM(f.co2_savings_25y) OVER (
          ORDER BY f.capex_per_tco2 ASC 
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) as cumulative_co2
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.capex_per_tco2 IS NOT NULL 
        AND f.co2_savings_25y IS NOT NULL
      ORDER BY f.capex_per_tco2 ASC
    `).all();

    return c.json(costCurve.results || []);
  } catch (error) {
    console.error('Cost curve error:', error);
    return c.json({ error: 'Failed to fetch cost curve' }, 500);
  }
});

// Document Registry / Data Room
app.get('/api/multi-sheets/documents', async (c) => {
  try {
    const { env } = c;
    const { project_id, category, status } = c.req.query();

    let query = `
      SELECT 
        d.*,
        p.project_name
      FROM document_registry d
      LEFT JOIN projects_pipeline_extended p ON d.project_id = p.project_id
      WHERE 1=1
    `;
    
    const params = [];
    
    if (project_id) {
      query += ' AND d.project_id = ?';
      params.push(project_id);
    }
    
    if (category) {
      query += ' AND d.document_category = ?';
      params.push(category);
    }
    
    if (status) {
      query += ' AND d.document_status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY d.created_at DESC';

    const result = await env.DB.prepare(query).bind(...params).all();
    return c.json(result.results || []);
  } catch (error) {
    console.error('Document registry error:', error);
    return c.json({ error: 'Failed to fetch documents' }, 500);
  }
});

// Document Categories for Filters
app.get('/api/multi-sheets/documents/categories', async (c) => {
  try {
    const { env } = c;

    const categories = await env.DB.prepare(`
      SELECT DISTINCT document_category as category, COUNT(*) as count
      FROM document_registry
      GROUP BY document_category
      ORDER BY count DESC
    `).all();

    return c.json(categories.results || []);
  } catch (error) {
    console.error('Document categories error:', error);
    return c.json({ error: 'Failed to fetch document categories' }, 500);
  }
});

// Executive Dashboard Unified View
app.get('/api/executive/dashboard', async (c) => {
  try {
    const { env } = c;

    const executiveDashboard = await env.DB.prepare(`
      SELECT * FROM executive_dashboard_view
      LIMIT 10
    `).all();

    return c.json(executiveDashboard.results || []);
  } catch (error) {
    console.error('Executive dashboard error:', error);
    return c.json({ error: 'Failed to fetch executive dashboard' }, 500);
  }
});

// Generate Synthetic Data for Demo
app.post('/api/generate-synthetic-data', async (c) => {
  try {
    const { env } = c;

    // Import the synthetic data generator
    const { SyntheticDataGenerator } = await import('./services/synthetic-data-generator.js');
    const generator = new SyntheticDataGenerator();
    
    const result = await generator.generateAllSyntheticData(env.DB);
    
    return c.json({
      success: true,
      message: 'Synthetic data generated successfully',
      results: result
    });
  } catch (error) {
    console.error('Synthetic data generation error:', error);
    return c.json({ 
      success: false,
      error: 'Synthetic data generation failed',
      details: error.message 
    }, 500);
  }
});

// Diagnostic endpoint
app.get('/api/multi-sheets/diagnostic', async (c) => {
  return c.json({
    status: 'OK',
    message: 'Multi-sheets endpoints are working',
    timestamp: new Date().toISOString()
  });
});

// Add missing endpoints for all pages

// Pipeline endpoints
app.get('/api/multi-sheets/pipeline/stats', async (c) => {
  try {
    const { env } = c;
    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as totalProjects,
        COALESCE(SUM(f.capex_usd), 0) as totalCapex,
        COALESCE(SUM(p.mw_capacity), 0) as totalMW,
        COALESCE(AVG(f.capex_per_mw), 0) as avgCapexPerMW
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
    `).first();
    
    return c.json(stats || {});
  } catch (error) {
    console.error('Pipeline stats error:', error);
    return c.json({ error: 'Failed to fetch pipeline stats' }, 500);
  }
});

app.get('/api/multi-sheets/pipeline/bubble-chart', async (c) => {
  try {
    const { env } = c;
    const data = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        p.mw_capacity as capacity_mw,
        f.capex_per_mw as cost_per_mw,
        f.co2_savings_25y,
        p.status_en,
        p.country,
        p.technology
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.capex_per_mw IS NOT NULL AND p.mw_capacity IS NOT NULL
      ORDER BY f.co2_savings_25y DESC
    `).all();
    
    return c.json(data.results || []);
  } catch (error) {
    console.error('Bubble chart error:', error);
    return c.json({ error: 'Failed to fetch bubble chart data' }, 500);
  }
});

app.get('/api/multi-sheets/pipeline/waterfall', async (c) => {
  try {
    const { env } = c;
    const data = await env.DB.prepare(`
      SELECT 
        p.status_en as phase,
        COUNT(*) as project_count,
        COALESCE(SUM(f.capex_usd), 0) as total_capex
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      GROUP BY p.status_en
      ORDER BY 
        CASE p.status_en 
          WHEN 'Pipeline' THEN 1
          WHEN 'Development' THEN 2
          WHEN 'RTB' THEN 3
          WHEN 'Construction' THEN 4
          WHEN 'Operational' THEN 5
          ELSE 6
        END
    `).all();
    
    return c.json(data.results || []);
  } catch (error) {
    console.error('Waterfall chart error:', error);
    return c.json({ error: 'Failed to fetch waterfall data' }, 500);
  }
});

app.get('/api/multi-sheets/pipeline/filters', async (c) => {
  try {
    const { env } = c;
    
    const [countries, technologies, statuses] = await Promise.all([
      env.DB.prepare(`SELECT DISTINCT country FROM projects_pipeline_extended WHERE country IS NOT NULL ORDER BY country`).all(),
      env.DB.prepare(`SELECT DISTINCT technology FROM projects_pipeline_extended WHERE technology IS NOT NULL ORDER BY technology`).all(),
      env.DB.prepare(`SELECT DISTINCT status_en FROM projects_pipeline_extended WHERE status_en IS NOT NULL ORDER BY status_en`).all()
    ]);
    
    return c.json({
      countries: countries.results?.map(r => r.country) || [],
      technologies: technologies.results?.map(r => r.technology) || [],
      statuses: statuses.results?.map(r => r.status_en) || []
    });
  } catch (error) {
    console.error('Pipeline filters error:', error);
    return c.json({ error: 'Failed to fetch filters' }, 500);
  }
});

// Milestones endpoints
app.get('/api/multi-sheets/milestones/stats', async (c) => {
  try {
    const { env } = c;
    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(DISTINCT km.project_id) as totalProjects,
        COUNT(*) as totalMilestones,
        COUNT(CASE WHEN km.status = 'Completado' THEN 1 END) as completed,
        COUNT(CASE WHEN km.status = 'Atrasado' THEN 1 END) as overdue,
        COUNT(CASE WHEN km.status = 'Próximo' THEN 1 END) as upcoming,
        ROUND(AVG(CASE WHEN km.status = 'Completado' THEN 100 ELSE 0 END), 1) as avgCompletion
      FROM key_milestones km
    `).first();
    
    return c.json(stats || {});
  } catch (error) {
    console.error('Milestones stats error:', error);
    return c.json({ error: 'Failed to fetch milestones stats' }, 500);
  }
});


app.get('/api/multi-sheets/milestones/filters', async (c) => {
  try {
    const { env } = c;
    
    const [projects, statuses, types] = await Promise.all([
      env.DB.prepare(`SELECT DISTINCT km.project_id, p.project_name FROM key_milestones km LEFT JOIN projects_pipeline_extended p ON km.project_id = p.project_id ORDER BY km.project_id`).all(),
      env.DB.prepare(`SELECT DISTINCT status FROM key_milestones WHERE status IS NOT NULL ORDER BY status`).all(),
      env.DB.prepare(`SELECT DISTINCT milestone_type FROM key_milestones WHERE milestone_type IS NOT NULL ORDER BY milestone_type`).all()
    ]);
    
    return c.json({
      projects: projects.results || [],
      statuses: statuses.results?.map(r => r.status) || [],
      types: types.results?.map(r => r.milestone_type) || []
    });
  } catch (error) {
    console.error('Milestones filters error:', error);
    return c.json({ error: 'Failed to fetch filters' }, 500);
  }
});

// Financials endpoints
app.get('/api/multi-sheets/financials/stats', async (c) => {
  try {
    const { env } = c;
    const stats = await env.DB.prepare(`
      SELECT 
        COALESCE(SUM(f.capex_total), 0) as totalCapex,
        COALESCE(SUM(f.capacity_mw), 0) as totalMW,
        COALESCE(AVG(f.cost_per_mw), 0) as avgCapexPerMW,
        COUNT(DISTINCT f.country) as countries,
        COALESCE(SUM(f.co2_savings_25y), 0) as totalCO2Savings,
        COALESCE(AVG(f.cost_per_co2_25y), 0) as avgCostPerCO2
      FROM financials_data f
    `).first();
    
    return c.json(stats || {});
  } catch (error) {
    console.error('Financials stats error:', error);
    return c.json({ error: 'Failed to fetch financial stats' }, 500);
  }
});

app.get('/api/multi-sheets/financials', async (c) => {
  try {
    const { env } = c;
    const { country, technology, scale, search } = c.req.query();
    
    let query = `
      SELECT 
        f.*,
        p.project_name
      FROM financials_data f
      LEFT JOIN projects_pipeline_extended p ON f.project_id = p.project_id
      WHERE 1=1
    `;
    
    const params = [];
    if (country) {
      query += ` AND f.country = ?`;
      params.push(country);
    }
    if (technology) {
      query += ` AND f.technology = ?`;
      params.push(technology);
    }
    if (scale) {
      query += ` AND f.scale = ?`;
      params.push(scale);
    }
    if (search) {
      query += ` AND (f.project_id LIKE ? OR p.project_name LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }
    
    query += ` ORDER BY f.capex_total DESC`;
    
    const data = await env.DB.prepare(query).bind(...params).all();
    return c.json(data.results || []);
  } catch (error) {
    console.error('Financials error:', error);
    return c.json({ error: 'Failed to fetch financial data' }, 500);
  }
});

app.get('/api/multi-sheets/financials/filters', async (c) => {
  try {
    const { env } = c;
    
    const [countries, technologies, scales] = await Promise.all([
      env.DB.prepare(`SELECT DISTINCT country FROM financials_data WHERE country IS NOT NULL ORDER BY country`).all(),
      env.DB.prepare(`SELECT DISTINCT technology FROM financials_data WHERE technology IS NOT NULL ORDER BY technology`).all(),
      env.DB.prepare(`SELECT DISTINCT scale FROM financials_data WHERE scale IS NOT NULL ORDER BY scale`).all()
    ]);
    
    return c.json({
      countries: countries.results?.map(r => r.country) || [],
      technologies: technologies.results?.map(r => r.technology) || [],
      scales: scales.results?.map(r => r.scale) || []
    });
  } catch (error) {
    console.error('Financials filters error:', error);
    return c.json({ error: 'Failed to fetch filters' }, 500);
  }
});

// Documents/Data Room endpoints
app.get('/api/multi-sheets/documents/stats', async (c) => {
  try {
    const { env } = c;
    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as totalDocuments,
        COUNT(DISTINCT project_id) as totalProjects,
        COUNT(DISTINCT document_type) as documentTypes,
        COALESCE(SUM(file_size), 0) as totalSize,
        COUNT(CASE WHEN upload_date >= datetime('now', '-30 days') THEN 1 END) as recentUploads,
        ROUND(CAST(COUNT(*) AS FLOAT) / COUNT(DISTINCT project_id), 1) as avgDocsPerProject
      FROM document_registry
    `).first();
    
    return c.json({
      ...stats,
      totalSize: `${Math.round((stats?.totalSize || 0) / 1024 / 1024)} MB`
    });
  } catch (error) {
    console.error('Documents stats error:', error);
    return c.json({ error: 'Failed to fetch document stats' }, 500);
  }
});

app.get('/api/multi-sheets/documents/filters', async (c) => {
  try {
    const { env } = c;
    
    const [projects, types, accessLevels] = await Promise.all([
      env.DB.prepare(`SELECT DISTINCT dr.project_id, p.project_name FROM document_registry dr LEFT JOIN projects_pipeline_extended p ON dr.project_id = p.project_id ORDER BY dr.project_id`).all(),
      env.DB.prepare(`SELECT DISTINCT document_type FROM document_registry WHERE document_type IS NOT NULL ORDER BY document_type`).all(),
      env.DB.prepare(`SELECT DISTINCT access_level FROM document_registry WHERE access_level IS NOT NULL ORDER BY access_level`).all()
    ]);
    
    return c.json({
      projects: projects.results || [],
      types: types.results?.map(r => r.document_type) || [],
      accessLevels: accessLevels.results?.map(r => r.access_level) || []
    });
  } catch (error) {
    console.error('Documents filters error:', error);
    return c.json({ error: 'Failed to fetch filters' }, 500);
  }
});

// Diagnostics page
app.get('/diagnostics', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>System Diagnostics - Cortex Capital</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
        <style>
            .status-ok { color: #10b981; }
            .status-warning { color: #f59e0b; }
            .status-error { color: #ef4444; }
        </style>
    </head>
    <body class="bg-gray-50 p-6">
        <div class="max-w-6xl mx-auto">
            <header class="mb-8">
                <div class="flex items-center justify-between">
                    <h1 class="text-3xl font-bold text-gray-900">
                        <i class="fas fa-stethoscope mr-2"></i>
                        System Diagnostics
                    </h1>
                    <button onclick="runFullDiagnostics()" class="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg">
                        <i class="fas fa-play mr-2"></i>Run Full Diagnostics
                    </button>
                </div>
                <p class="text-gray-600 mt-2">Complete system health check for Cortex Capital platform</p>
            </header>

            <div id="diagnostics-container">
                <!-- Diagnostics results will be loaded here -->
                <div class="text-center py-8">
                    <i class="fas fa-spinner fa-spin text-4xl text-gray-400 mb-4"></i>
                    <p class="text-gray-600">Loading diagnostics system...</p>
                </div>
            </div>
        </div>

        <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
        <script src="/static/diagnostics.js"></script>
        <script>
            // Auto-run diagnostics when page loads
            document.addEventListener('DOMContentLoaded', function() {
                setTimeout(() => {
                    if (typeof runFullDiagnostics === 'function') {
                        runFullDiagnostics();
                    }
                }, 1000);
            });
        </script>
    </body>
    </html>
  `)
});

// Financial data by country endpoint (for Country Map)
app.get('/api/financials/by-country', async (c) => {
  try {
    const { env } = c;
    
    const countryData = await env.DB.prepare(`
      SELECT 
        p.country,
        COUNT(*) as project_count,
        SUM(p.mw_capacity) as total_mw,
        SUM(f.capex_usd) as total_capex,
        SUM(f.co2_savings_25y) as total_co2_savings,
        AVG(f.investment_irr) as avg_irr,
        AVG(f.capex_per_mw) as avg_capex_per_mw
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE p.country IS NOT NULL AND f.capex_usd IS NOT NULL
      GROUP BY p.country
      ORDER BY total_capex DESC
    `).all();
    
    return c.json(countryData.results || []);
  } catch (error) {
    console.error('Country financials error:', error);
    return c.json({ error: 'Failed to fetch country financials' }, 500);
  }
});

// CAPEX vs Budget endpoint
app.get('/api/executive/capex-budget', async (c) => {
  try {
    const { env } = c;
    
    const budgetData = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        f.capex_usd as actual_capex,
        f.budget_target,
        f.capex_usd - f.budget_target as variance,
        ROUND((f.capex_usd - f.budget_target) / f.budget_target * 100, 2) as variance_pct,
        p.status_en,
        p.mw_capacity
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE f.budget_target IS NOT NULL AND f.capex_usd IS NOT NULL
      ORDER BY ABS(variance) DESC
      LIMIT 20
    `).all();
    
    return c.json(budgetData.results || []);
  } catch (error) {
    console.error('CAPEX budget error:', error);
    return c.json({ error: 'Failed to fetch CAPEX budget data' }, 500);
  }
});

// Executive filters endpoint - opciones para todos los filtros
app.get('/api/executive/filters', async (c) => {
  try {
    const { env } = c;
    
    const [technologies, countries, statuses, scales, priorities] = await Promise.all([
      // Technologies - Use only real data from database
      env.DB.prepare(`
        SELECT DISTINCT technology as technology_value 
        FROM projects_pipeline_extended 
        WHERE technology IS NOT NULL 
        ORDER BY technology_value
      `).all(),
      
      // Countries  
      env.DB.prepare(`
        SELECT DISTINCT country 
        FROM projects_pipeline_extended 
        WHERE country IS NOT NULL 
        ORDER BY country
      `).all(),
      
      // Statuses - Use real database values
      env.DB.prepare(`
        SELECT DISTINCT status_en as status_value
        FROM projects_pipeline_extended 
        WHERE status_en IS NOT NULL 
        ORDER BY 
          CASE status_en 
            WHEN 'Pipeline' THEN 1
            WHEN 'Development' THEN 2  
            WHEN 'RTB' THEN 3
            WHEN 'Construction' THEN 4
            WHEN 'Operational' THEN 5
            ELSE 6
          END
      `).all(),
      
      // Scales - Use real database values
      env.DB.prepare(`
        SELECT DISTINCT scale_per_project as scale_value
        FROM projects_pipeline_extended 
        WHERE scale_per_project IS NOT NULL 
        ORDER BY scale_per_project
      `).all(),
      
      // Risk categories (as priorities)
      env.DB.prepare(`
        SELECT DISTINCT risk_category 
        FROM projects_pipeline_extended 
        WHERE risk_category IS NOT NULL 
        ORDER BY risk_category
      `).all()
    ]);
    
    // RTB ranges (calculated)
    const rtbRanges = [
      { value: '0-90', label: '0-90 días' },
      { value: '91-180', label: '91-180 días' },
      { value: '181-365', label: '181-365 días' },
      { value: '365+', label: '365+ días' }
    ];
    
    return c.json({
      technologies: technologies.results?.map(r => r.technology_value) || [],
      countries: countries.results?.map(r => r.country) || [],
      statuses: statuses.results?.map(r => r.status_value) || [],
      scales: scales.results?.map(r => r.scale_value) || [],
      priorities: priorities.results?.map(r => r.risk_category) || [],
      rtbRanges: rtbRanges
    });
    
  } catch (error) {
    console.error('Executive filters error:', error);
    return c.json({ error: 'Failed to fetch filter options' }, 500);
  }
});

// Executive filtered data endpoint
app.get('/api/executive/filtered-data', async (c) => {
  try {
    const { env } = c;
    const { technology, country, status, scale, rtb_range, priority } = c.req.query();
    
    let whereConditions = ['1=1'];
    let params = [];
    
    if (technology && technology !== 'all') {
      whereConditions.push('p.technology = ?');
      params.push(technology);
    }
    
    if (country && country !== 'all') {
      whereConditions.push('p.country = ?');
      params.push(country);
    }
    
    if (status && status !== 'all') {
      whereConditions.push('p.status_en = ?');
      params.push(status);
    }
    
    if (scale && scale !== 'all') {
      whereConditions.push('p.scale_per_project = ?');
      params.push(scale);
    }
    
    if (priority && priority !== 'all') {
      whereConditions.push('p.risk_category = ?');
      params.push(priority);
    }
    
    // RTB range filter
    if (rtb_range && rtb_range !== 'all') {
      switch (rtb_range) {
        case '0-90':
          whereConditions.push('p.rtb_days_from_today BETWEEN 0 AND 90');
          break;
        case '91-180':
          whereConditions.push('p.rtb_days_from_today BETWEEN 91 AND 180');
          break;
        case '181-365':
          whereConditions.push('p.rtb_days_from_today BETWEEN 181 AND 365');
          break;
        case '365+':
          whereConditions.push('p.rtb_days_from_today > 365');
          break;
      }
    }
    
    const whereClause = whereConditions.join(' AND ');
    
    // Get filtered summary stats
    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(p.mw_capacity) as total_mw,
        SUM(f.capex_usd) as total_capex,
        SUM(f.co2_savings_25y) as total_co2_savings,
        COUNT(CASE WHEN p.rtb_days_from_today <= 90 THEN 1 END) as rtb_next_90_days,
        AVG(p.phase_percentage) as avg_pipeline_percentage
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE ${whereClause}
    `).bind(...params).first();
    
    // Get filtered projects data - map field names to match original data structure
    const projects = await env.DB.prepare(`
      SELECT 
        p.project_id,
        p.project_name,
        p.technology,
        p.country,
        p.status_en as status,
        p.mw_capacity as mw,
        p.rtb_days_from_today as rtb_days,
        p.risk_category,
        f.capex_usd as capex,
        f.co2_savings_25y,
        f.investment_irr,
        f.investment_npv,
        ROUND(f.capex_usd / f.co2_savings_25y * 1000000, 2) as cost_per_co2_25y
      FROM projects_pipeline_extended p
      LEFT JOIN financials_data f ON p.project_id = f.project_id
      WHERE ${whereClause}
      ORDER BY f.capex_usd DESC
      LIMIT 50
    `).bind(...params).all();
    
    // Get filtered funnel data
    const funnel = await env.DB.prepare(`
      SELECT 
        p.status_en,
        COUNT(*) as project_count,
        SUM(p.mw_capacity) as total_mw,
        SUM(p.risk_adjusted_mw) as total_risk_adj_mw
      FROM projects_pipeline_extended p
      WHERE ${whereClause}
      GROUP BY p.status_en
      ORDER BY 
        CASE p.status_en 
          WHEN 'Pipeline' THEN 1
          WHEN 'Development' THEN 2
          WHEN 'RTB' THEN 3
          WHEN 'Construction' THEN 4
          WHEN 'Operational' THEN 5
          ELSE 6
        END
    `).bind(...params).all();
    
    // Calculate percentages for funnel
    const totalProjects = stats?.total_projects || 1;
    const funnelWithPercentages = (funnel.results || []).map(stage => ({
      ...stage,
      percentage: (stage.project_count / totalProjects) * 100
    }));
    
    return c.json({
      stats: stats || {},
      deals: projects.results || [], // Use 'deals' to match original structure
      projects: projects.results || [], // Keep for compatibility
      funnel: funnelWithPercentages,
      filters_applied: {
        technology, country, status, scale, rtb_range, priority
      }
    });
    
  } catch (error) {
    console.error('Executive filtered data error:', error);
    return c.json({ error: 'Failed to fetch filtered data' }, 500);
  }
});

// Database Audit and Validation Endpoints
app.get('/api/database/audit', async (c) => {
  try {
    const { env } = c;
    
    // Get all table names
    const tables = await env.DB.prepare(`
      SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
    `).all();
    
    return c.json({
      timestamp: new Date().toISOString(),
      tables: tables.results?.map(t => t.name) || []
    });
    
  } catch (error) {
    console.error('Database audit error:', error);
    return c.json({ error: error.message }, 500);
  }
});

app.get('/api/database/table/:tableName', async (c) => {
  try {
    const { env } = c;
    const tableName = c.req.param('tableName');
    
    // Get column info
    const columns = await env.DB.prepare(`PRAGMA table_info(${tableName})`).all();
    
    // Get sample data
    const sampleData = await env.DB.prepare(`SELECT * FROM ${tableName} LIMIT 5`).all();
    
    // Get row count
    const count = await env.DB.prepare(`SELECT COUNT(*) as count FROM ${tableName}`).first();
    
    return c.json({
      tableName,
      columns: columns.results?.map(col => ({
        name: col.name,
        type: col.type,
        nullable: !col.notnull
      })) || [],
      rowCount: count?.count || 0,
      sampleData: sampleData.results || []
    });
    
  } catch (error) {
    console.error(`Table ${tableName} audit error:`, error);
    return c.json({ error: error.message }, 500);
  }
});

app.get('/api/database/validate', async (c) => {
  try {
    const { env } = c;
    
    const validationResults = {
      timestamp: new Date().toISOString(),
      errors: [],
      warnings: [],
      summary: {}
    };
    
    // Check projects_pipeline_extended table consistency
    const projectsValidation = await env.DB.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        COUNT(DISTINCT project_id) as unique_project_ids,
        COUNT(CASE WHEN project_name IS NULL OR project_name = '' THEN 1 END) as missing_names,
        COUNT(CASE WHEN technology IS NULL OR technology = '' THEN 1 END) as missing_technology,
        COUNT(CASE WHEN country IS NULL OR country = '' THEN 1 END) as missing_country,
        COUNT(CASE WHEN status_en IS NULL OR status_en = '' THEN 1 END) as missing_status_en,
        COUNT(CASE WHEN mw_capacity IS NULL OR mw_capacity <= 0 THEN 1 END) as invalid_capacity,
        COUNT(DISTINCT technology) as unique_technologies,
        COUNT(DISTINCT country) as unique_countries,
        COUNT(DISTINCT status_en) as unique_statuses,
        COUNT(DISTINCT scale_per_project) as unique_scales
      FROM projects_pipeline_extended
    `).first();
    
    // Check for duplicate project IDs
    if (projectsValidation.total_projects !== projectsValidation.unique_project_ids) {
      validationResults.errors.push({
        type: 'DUPLICATE_PROJECT_IDS',
        message: `Found duplicate project IDs: ${projectsValidation.total_projects - projectsValidation.unique_project_ids} duplicates`
      });
    }
    
    // Check for missing critical fields
    if (projectsValidation.missing_names > 0) {
      validationResults.errors.push({
        type: 'MISSING_PROJECT_NAMES',
        message: `${projectsValidation.missing_names} projects missing names`
      });
    }
    
    if (projectsValidation.missing_technology > 0) {
      validationResults.warnings.push({
        type: 'MISSING_TECHNOLOGY',
        message: `${projectsValidation.missing_technology} projects missing technology`
      });
    }
    
    if (projectsValidation.invalid_capacity > 0) {
      validationResults.errors.push({
        type: 'INVALID_CAPACITY',
        message: `${projectsValidation.invalid_capacity} projects with invalid MW capacity`
      });
    }
    
    // Get distinct values for filter validation
    const technologies = await env.DB.prepare(`
      SELECT DISTINCT technology, COUNT(*) as count 
      FROM projects_pipeline_extended 
      WHERE technology IS NOT NULL 
      GROUP BY technology 
      ORDER BY count DESC
    `).all();
    
    const statuses = await env.DB.prepare(`
      SELECT DISTINCT status_en, COUNT(*) as count 
      FROM projects_pipeline_extended 
      WHERE status_en IS NOT NULL 
      GROUP BY status_en 
      ORDER BY count DESC
    `).all();
    
    const scales = await env.DB.prepare(`
      SELECT DISTINCT scale_per_project, COUNT(*) as count 
      FROM projects_pipeline_extended 
      WHERE scale_per_project IS NOT NULL 
      GROUP BY scale_per_project 
      ORDER BY count DESC
    `).all();
    
    validationResults.summary = {
      projects: projectsValidation,
      technologies: technologies.results || [],
      statuses: statuses.results || [],
      scales: scales.results || []
    };
    
    return c.json(validationResults);
    
  } catch (error) {
    console.error('Database validation error:', error);
    return c.json({ error: 'Failed to validate database' }, 500);
  }
});

// Enhanced Multi-Sheet Synchronization Endpoint
app.post('/api/sheets/sync-enhanced', async (c) => {
  try {
    const { env } = c;
    const { force = false } = await c.req.json().catch(() => ({}));
    
    // Get configuration
    const config = await env.DB.prepare(`
      SELECT id, sheet_id, api_key, sheet_name, sync_enabled, sync_interval_minutes,
             last_sync, last_sync_status
      FROM sheets_config 
      ORDER BY created_at DESC 
      LIMIT 1
    `).first();

    if (!config || !config.sync_enabled) {
      return c.json({ error: 'Google Sheets not configured or sync disabled' }, 400);
    }

    const syncStartTime = new Date();
    
    // Import the working service
    const { ProjectsPipelineService } = await import('./services/projects-pipeline-service.js');
    const service = new ProjectsPipelineService(config.api_key, config.sheet_id);
    
    // Perform enhanced sync using the working service
    const basicSyncResult = await service.syncToDatabase(env.DB, config.sheet_name);
    
    // Format results to match expected structure
    const syncResults = {
      projects_pipeline: {
        success: basicSyncResult.synced !== undefined,
        count: basicSyncResult.synced || 0,
        errors: basicSyncResult.errors || []
      }
    };
    
    // Calculate sync metrics
    const totalProcessed = Object.values(syncResults).reduce((sum, result) => sum + result.count, 0);
    const totalErrors = Object.values(syncResults).reduce((sum, result) => sum + result.errors.length, 0);
    const syncDuration = new Date() - syncStartTime;
    
    // Enhanced reporting
    const enhancedResults = {
      timestamp: syncStartTime.toISOString(),
      duration_ms: syncDuration,
      total_processed: totalProcessed,
      total_errors: totalErrors,
      success_rate: totalErrors === 0 ? 100 : ((totalProcessed - totalErrors) / totalProcessed * 100).toFixed(2),
      sheets: syncResults,
      data_consistency: await validateDataConsistency(env.DB),
      recommendations: generateSyncRecommendations(syncResults)
    };
    
    // Update sync status with enhanced results
    await env.DB.prepare(`
      UPDATE sheets_config 
      SET last_sync = CURRENT_TIMESTAMP,
          last_sync_status = ?
      WHERE id = ?
    `).bind(JSON.stringify(enhancedResults), config.id).run();

    return c.json({
      success: totalErrors === 0,
      message: totalErrors === 0 ? 'Enhanced sync completed successfully' : `Sync completed with ${totalErrors} errors`,
      results: enhancedResults
    });
    
  } catch (error) {
    console.error('Enhanced sync error:', error);
    
    // Update sync status with error
    try {
      const config = await c.env.DB.prepare(`SELECT id FROM sheets_config ORDER BY created_at DESC LIMIT 1`).first();
      if (config) {
        await c.env.DB.prepare(`
          UPDATE sheets_config 
          SET last_sync = CURRENT_TIMESTAMP,
              last_sync_status = ?
          WHERE id = ?
        `).bind(JSON.stringify({ 
          error: error.message, 
          timestamp: new Date().toISOString(),
          type: 'enhanced_sync_error'
        }), config.id).run();
      }
    } catch (updateError) {
      console.error('Failed to update sync error status:', updateError);
    }

    return c.json({ 
      success: false, 
      error: 'Enhanced sync failed', 
      details: error.message 
    }, 500);
  }
});

// Data consistency validation function
async function validateDataConsistency(database) {
  try {
    const checks = [];
    
    // Check for duplicate project IDs
    const duplicates = await database.prepare(`
      SELECT project_id, COUNT(*) as count 
      FROM projects_pipeline_extended 
      GROUP BY project_id 
      HAVING count > 1
    `).all();
    
    checks.push({
      name: 'duplicate_project_ids',
      passed: duplicates.results.length === 0,
      count: duplicates.results.length,
      details: duplicates.results
    });
    
    // Check for missing critical fields
    const missingNames = await database.prepare(`
      SELECT COUNT(*) as count 
      FROM projects_pipeline_extended 
      WHERE project_name IS NULL OR project_name = ''
    `).first();
    
    checks.push({
      name: 'missing_project_names',
      passed: missingNames.count === 0,
      count: missingNames.count
    });
    
    // Check for invalid capacities
    const invalidCapacities = await database.prepare(`
      SELECT COUNT(*) as count 
      FROM projects_pipeline_extended 
      WHERE mw_capacity IS NULL OR mw_capacity <= 0
    `).first();
    
    checks.push({
      name: 'invalid_capacities',
      passed: invalidCapacities.count === 0,
      count: invalidCapacities.count
    });
    
    // Check for orphaned financial records
    const orphanedFinancials = await database.prepare(`
      SELECT COUNT(*) as count 
      FROM financials_data f
      LEFT JOIN projects_pipeline_extended p ON f.project_id = p.project_id
      WHERE p.project_id IS NULL
    `).first();
    
    checks.push({
      name: 'orphaned_financial_records',
      passed: orphanedFinancials.count === 0,
      count: orphanedFinancials.count
    });
    
    const overallScore = (checks.filter(c => c.passed).length / checks.length * 100).toFixed(2);
    
    return {
      overall_score: parseFloat(overallScore),
      checks: checks,
      status: overallScore == 100 ? 'excellent' : overallScore >= 90 ? 'good' : overallScore >= 70 ? 'warning' : 'critical'
    };
    
  } catch (error) {
    console.error('Data consistency validation error:', error);
    return {
      overall_score: 0,
      status: 'error',
      error: error.message
    };
  }
}

// Generate sync recommendations
function generateSyncRecommendations(syncResults) {
  const recommendations = [];
  
  Object.entries(syncResults).forEach(([sheetName, result]) => {
    if (!result.success) {
      recommendations.push({
        type: 'error',
        sheet: sheetName,
        message: `Failed to sync ${sheetName}. Check sheet structure and API permissions.`,
        errors: result.errors
      });
    }
    
    if (result.errors && result.errors.length > 0) {
      recommendations.push({
        type: 'warning',
        sheet: sheetName,
        message: `${sheetName} has ${result.errors.length} data issues that need attention.`,
        errors: result.errors.slice(0, 5) // Show first 5 errors
      });
    }
    
    if (result.count === 0 && result.success) {
      recommendations.push({
        type: 'info',
        sheet: sheetName,
        message: `${sheetName} sync completed but no new data was found. This may be normal if data is up to date.`
      });
    }
  });
  
  if (recommendations.length === 0) {
    recommendations.push({
      type: 'success',
      message: 'All sheets synchronized successfully with no issues detected.'
    });
  }
  
  return recommendations;
}

// Sync monitoring endpoint
app.get('/api/sheets/sync-status', async (c) => {
  try {
    const { env } = c;
    
    // Get latest sync status
    const config = await env.DB.prepare(`
      SELECT id, sheet_id, sheet_name, sync_enabled, sync_interval_minutes,
             last_sync, last_sync_status, created_at
      FROM sheets_config 
      ORDER BY created_at DESC 
      LIMIT 1
    `).first();
    
    if (!config) {
      return c.json({ 
        configured: false, 
        message: 'No sync configuration found' 
      });
    }
    
    const lastSyncStatus = config.last_sync_status ? JSON.parse(config.last_sync_status) : null;
    const lastSyncDate = config.last_sync ? new Date(config.last_sync) : null;
    const now = new Date();
    const timeSinceLastSync = lastSyncDate ? now - lastSyncDate : null;
    const intervalMs = config.sync_interval_minutes * 60 * 1000;
    
    const status = {
      configured: true,
      sync_enabled: Boolean(config.sync_enabled),
      sheet_id: config.sheet_id,
      sheet_name: config.sheet_name,
      sync_interval_minutes: config.sync_interval_minutes,
      last_sync: config.last_sync,
      last_sync_status: lastSyncStatus,
      time_since_last_sync_ms: timeSinceLastSync,
      time_since_last_sync_human: timeSinceLastSync ? formatDuration(timeSinceLastSync) : 'Never',
      next_sync_due: timeSinceLastSync ? timeSinceLastSync > intervalMs : false,
      health_status: determineHealthStatus(lastSyncStatus, timeSinceLastSync, intervalMs)
    };
    
    return c.json(status);
    
  } catch (error) {
    console.error('Sync status error:', error);
    return c.json({ 
      error: 'Failed to get sync status',
      details: error.message 
    }, 500);
  }
});

// Helper functions
function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

function determineHealthStatus(lastSyncStatus, timeSinceLastSync, intervalMs) {
  if (!lastSyncStatus) return 'unknown';
  
  if (lastSyncStatus.error) return 'error';
  
  if (timeSinceLastSync > intervalMs * 2) return 'warning'; // More than 2x interval
  
  if (lastSyncStatus.total_errors && lastSyncStatus.total_errors > 0) return 'warning';
  
  if (lastSyncStatus.success_rate && lastSyncStatus.success_rate < 95) return 'warning';
  
  return 'healthy';
}

// Database Health Dashboard
app.get('/api/database/health', async (c) => {
  try {
    const { env } = c;
    
    const healthReport = {
      timestamp: new Date().toISOString(),
      overall_status: 'healthy',
      tables: {},
      sync_status: null,
      recommendations: []
    };
    
    // Check main tables
    const tablesToCheck = [
      'projects_pipeline_extended',
      'financials_data', 
      'key_milestones',
      'document_registry'
    ];
    
    for (const tableName of tablesToCheck) {
      try {
        const count = await env.DB.prepare(`SELECT COUNT(*) as count FROM ${tableName}`).first();
        const recentUpdate = await env.DB.prepare(`
          SELECT MAX(updated_at) as last_update 
          FROM ${tableName} 
          WHERE updated_at IS NOT NULL
        `).first().catch(() => ({ last_update: null }));
        
        healthReport.tables[tableName] = {
          exists: true,
          record_count: count?.count || 0,
          last_update: recentUpdate?.last_update,
          status: count?.count > 0 ? 'healthy' : 'empty'
        };
      } catch (error) {
        healthReport.tables[tableName] = {
          exists: false,
          error: error.message,
          status: 'error'
        };
      }
    }
    
    // Get sync status
    try {
      const syncConfig = await env.DB.prepare(`
        SELECT sync_enabled, last_sync, last_sync_status
        FROM sheets_config 
        ORDER BY created_at DESC 
        LIMIT 1
      `).first();
      
      if (syncConfig) {
        const lastSyncStatus = syncConfig.last_sync_status ? 
          JSON.parse(syncConfig.last_sync_status) : null;
        
        healthReport.sync_status = {
          enabled: Boolean(syncConfig.sync_enabled),
          last_sync: syncConfig.last_sync,
          last_sync_success: lastSyncStatus ? !lastSyncStatus.error : null,
          last_sync_errors: lastSyncStatus?.total_errors || 0
        };
      }
    } catch (error) {
      healthReport.sync_status = { error: error.message };
    }
    
    // Generate recommendations
    const totalRecords = Object.values(healthReport.tables)
      .reduce((sum, table) => sum + (table.record_count || 0), 0);
    
    if (totalRecords === 0) {
      healthReport.overall_status = 'critical';
      healthReport.recommendations.push({
        type: 'critical',
        message: 'No data found in any table. Run initial sync from Google Sheets.',
        action: 'sync'
      });
    } else if (totalRecords < 50) {
      healthReport.overall_status = 'warning';
      healthReport.recommendations.push({
        type: 'warning', 
        message: 'Low data volume detected. Consider running a fresh sync.',
        action: 'sync'
      });
    }
    
    if (healthReport.sync_status && !healthReport.sync_status.enabled) {
      healthReport.recommendations.push({
        type: 'warning',
        message: 'Automatic sync is disabled. Data may become stale.',
        action: 'enable_sync'
      });
    }
    
    const emptyTables = Object.entries(healthReport.tables)
      .filter(([name, table]) => table.record_count === 0);
    
    if (emptyTables.length > 0) {
      healthReport.recommendations.push({
        type: 'info',
        message: `${emptyTables.length} tables are empty: ${emptyTables.map(([name]) => name).join(', ')}`,
        action: 'investigate'
      });
    }
    
    return c.json(healthReport);
    
  } catch (error) {
    console.error('Database health check error:', error);
    return c.json({
      timestamp: new Date().toISOString(),
      overall_status: 'error',
      error: error.message
    }, 500);
  }
});

export default app