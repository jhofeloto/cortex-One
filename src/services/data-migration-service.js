// Data Migration Service - Projects Pipeline to Main Tables
export class DataMigrationService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Migrate Projects_Pipeline data to main system tables
   */
  async migrateProjectsPipelineData() {
    try {
      console.log('Starting Projects_Pipeline data migration...');
      
      // Get all projects_pipeline data
      const pipelineData = await this.db.prepare(`
        SELECT * FROM projects_pipeline ORDER BY source_row_id
      `).all();

      console.log(`Found ${pipelineData.results.length} pipeline records to migrate`);

      const migrationResults = {
        companies: { created: 0, updated: 0, errors: 0 },
        projects: { created: 0, updated: 0, errors: 0 },
        investments: { created: 0, updated: 0, errors: 0 },
        totalProcessed: pipelineData.results.length
      };

      // Process each pipeline record
      for (const pipelineRecord of pipelineData.results) {
        try {
          const parsedData = JSON.parse(pipelineRecord.parsed_data);
          
          // 1. Create/Update Company (if we can extract developer info)
          const companyResult = await this.createOrUpdateCompany(parsedData);
          if (companyResult.created) migrationResults.companies.created++;
          else if (companyResult.updated) migrationResults.companies.updated++;
          
          // 2. Create/Update Project
          const projectResult = await this.createOrUpdateProject(parsedData, companyResult.companyId);
          if (projectResult.created) migrationResults.projects.created++;
          else if (projectResult.updated) migrationResults.projects.updated++;
          
          // 3. Create/Update Investment (if we have investment data)
          const investmentResult = await this.createOrUpdateInvestment(parsedData, projectResult.projectId);
          if (investmentResult.created) migrationResults.investments.created++;
          else if (investmentResult.updated) migrationResults.investments.updated++;
          
        } catch (error) {
          console.error(`Error processing pipeline record ${pipelineRecord.id}:`, error);
          migrationResults.companies.errors++;
          migrationResults.projects.errors++;
          migrationResults.investments.errors++;
        }
      }

      console.log('Migration completed:', migrationResults);
      return migrationResults;
      
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }

  /**
   * Create or update company from project data
   */
  async createOrUpdateCompany(projectData) {
    try {
      // Extract company information from project data
      const companyName = this.extractCompanyName(projectData);
      const country = projectData.country || 'Unknown';
      
      if (!companyName) {
        // Create a default "Cortex Energy" company if no developer info
        const cortexCompany = await this.createCortexEnergyCompany(country);
        return { companyId: cortexCompany.id, created: cortexCompany.created, updated: !cortexCompany.created };
      }

      // Check if company exists
      const existingCompany = await this.db.prepare(`
        SELECT id FROM companies WHERE name = ? AND country = ?
      `).bind(companyName, country).first();

      if (existingCompany) {
        return { companyId: existingCompany.id, created: false, updated: true };
      }

      // Create new company
      const result = await this.db.prepare(`
        INSERT INTO companies (name, type, description, country, created_at, updated_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).bind(
        companyName,
        'developer',
        `Solar project developer in ${country}`,
        country
      ).run();

      return { companyId: result.meta.last_row_id, created: true, updated: false };
      
    } catch (error) {
      console.error('Error creating/updating company:', error);
      return { companyId: null, created: false, updated: false };
    }
  }

  /**
   * Create or update project from pipeline data
   */
  async createOrUpdateProject(projectData, developerId) {
    try {
      const projectCode = projectData.project_id || projectData.project_code;
      
      if (!projectCode) {
        throw new Error('No project code found');
      }

      // Check if project exists
      const existingProject = await this.db.prepare(`
        SELECT id FROM projects WHERE project_code = ?
      `).bind(projectCode).first();

      const projectName = projectData.project_name || projectCode;
      const technology = this.normalizeTechnology(projectData.technology);
      const capacity = parseFloat(projectData.capacity_mw) || 0;
      const status = this.normalizeStatus(projectData.status);
      const stage = this.normalizeStage(projectData.stage);
      const location = projectData.municipality || projectData.location || '';
      const country = projectData.country || 'Unknown';
      const description = `${technology} project in ${location}, ${country}`;
      const targetInvestment = parseFloat(projectData.investment_amount) || 0;
      const irr = parseFloat(projectData.irr) || 0;
      const expectedCod = this.parseDate(projectData.last_updated) || new Date().toISOString().split('T')[0];

      if (existingProject) {
        // Update existing project
        await this.db.prepare(`
          UPDATE projects 
          SET name = ?, technology = ?, capacity_mw = ?, status = ?, stage = ?,
              description = ?, location = ?, country = ?, developer_id = ?,
              target_investment = ?, investment_irr = ?, expected_cod = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).bind(
          projectName, technology, capacity, status, stage,
          description, location, country, developerId,
          targetInvestment, irr, expectedCod,
          existingProject.id
        ).run();

        return { projectId: existingProject.id, created: false, updated: true };
      }

      // Create new project
      const result = await this.db.prepare(`
        INSERT INTO projects (
          name, project_code, technology, capacity_mw, status, stage,
          description, location, country, developer_id, target_investment,
          investment_irr, expected_cod, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).bind(
        projectName, projectCode, technology, capacity, status, stage,
        description, location, country, developerId, targetInvestment,
        irr, expectedCod
      ).run();

      return { projectId: result.meta.last_row_id, created: true, updated: false };
      
    } catch (error) {
      console.error('Error creating/updating project:', error);
      return { projectId: null, created: false, updated: false };
    }
  }

  /**
   * Create or update investment from pipeline data
   */
  async createOrUpdateInvestment(projectData, projectId) {
    try {
      if (!projectId || !projectData.investment_amount) {
        return { created: false, updated: false };
      }

      const investmentAmount = parseFloat(projectData.investment_amount);
      if (investmentAmount <= 0) {
        return { created: false, updated: false };
      }

      // Check if investment exists for this project
      const existingInvestment = await this.db.prepare(`
        SELECT id FROM investments WHERE project_id = ? LIMIT 1
      `).bind(projectId).first();

      const investmentDate = this.parseDate(projectData.last_updated) || new Date().toISOString().split('T')[0];
      const expectedReturn = parseFloat(projectData.irr) || 12.0;
      const status = this.normalizeInvestmentStatus(projectData.stage);
      const investmentType = 'equity'; // Default to equity for solar projects
      const ownershipPercentage = 100; // Assume 100% ownership initially

      if (existingInvestment) {
        // Update existing investment
        await this.db.prepare(`
          UPDATE investments 
          SET investment_amount = ?, investment_date = ?, ownership_percentage = ?,
              investment_type = ?, status = ?, expected_return = ?,
              current_valuation = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).bind(
          investmentAmount, investmentDate, ownershipPercentage,
          investmentType, status, expectedReturn,
          investmentAmount, // Use investment amount as initial valuation
          existingInvestment.id
        ).run();

        return { created: false, updated: true };
      }

      // Create new investment
      const result = await this.db.prepare(`
        INSERT INTO investments (
          project_id, investment_amount, investment_date, ownership_percentage,
          investment_type, status, expected_return, current_valuation,
          notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).bind(
        projectId, investmentAmount, investmentDate, ownershipPercentage,
        investmentType, status, expectedReturn, investmentAmount,
        `Migrated from Projects_Pipeline - ${projectData.project_name || ''}`
      ).run();

      return { created: true, updated: false };
      
    } catch (error) {
      console.error('Error creating/updating investment:', error);
      return { created: false, updated: false };
    }
  }

  // Helper methods
  extractCompanyName(projectData) {
    // Try to extract company name from various fields
    // For now, create generic names based on country/region
    const country = projectData.country || 'Unknown';
    return `${country} Solar Development`;
  }

  async createCortexEnergyCompany(country) {
    const companyName = 'Cortex Energy';
    
    // Check if Cortex Energy already exists
    const existing = await this.db.prepare(`
      SELECT id FROM companies WHERE name = ?
    `).bind(companyName).first();

    if (existing) {
      return { id: existing.id, created: false };
    }

    // Create Cortex Energy company
    const result = await this.db.prepare(`
      INSERT INTO companies (name, type, description, country, created_at, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(
      companyName,
      'investor',
      'Clean energy investment fund focused on Latin America',
      country
    ).run();

    return { id: result.meta.last_row_id, created: true };
  }

  normalizeTechnology(tech) {
    if (!tech) return 'solar';
    const techLower = tech.toLowerCase();
    
    if (techLower.includes('solar') || techLower.includes('fotovolt')) return 'solar';
    if (techLower.includes('wind') || techLower.includes('eolic')) return 'wind';
    if (techLower.includes('hydro') || techLower.includes('agua')) return 'hydro';
    if (techLower.includes('bater')) return 'battery';
    
    return 'solar'; // Default to solar
  }

  normalizeStatus(status) {
    if (!status) return 'development';
    const statusLower = status.toLowerCase();
    
    if (statusLower.includes('rtb') || statusLower.includes('ready')) return 'development';
    if (statusLower.includes('construccion') || statusLower.includes('construction')) return 'construction';
    if (statusLower.includes('operacion') || statusLower.includes('operational')) return 'operational';
    if (statusLower.includes('cancelled') || statusLower.includes('cancelado')) return 'cancelled';
    
    return 'development'; // Default to development
  }

  normalizeStage(stage) {
    if (!stage) return 'development';
    const stageLower = stage.toLowerCase();
    
    if (stageLower.includes('origen') || stageLower.includes('concept')) return 'early_stage';
    if (stageLower.includes('desarrollo') || stageLower.includes('development')) return 'development';
    if (stageLower.includes('rtb') || stageLower.includes('ready')) return 'ready_to_build';
    if (stageLower.includes('construccion') || stageLower.includes('construction')) return 'under_construction';
    if (stageLower.includes('operacion') || stageLower.includes('operational')) return 'operational';
    
    return 'development'; // Default to development
  }

  normalizeInvestmentStatus(stage) {
    if (!stage) return 'committed';
    const stageLower = stage.toLowerCase();
    
    if (stageLower.includes('operacion') || stageLower.includes('operational')) return 'deployed';
    if (stageLower.includes('construccion') || stageLower.includes('construction')) return 'deployed';
    
    return 'committed'; // Default to committed
  }

  parseDate(dateStr) {
    if (!dateStr) return null;
    
    try {
      // Handle various date formats
      let date;
      
      if (dateStr.includes('/')) {
        // MM/DD/YYYY format
        const parts = dateStr.split('/');
        if (parts.length === 3) {
          date = new Date(parts[2], parts[0] - 1, parts[1]);
        }
      } else if (dateStr.includes('-')) {
        // YYYY-MM-DD format
        date = new Date(dateStr);
      } else {
        date = new Date(dateStr);
      }
      
      if (isNaN(date.getTime())) {
        return null;
      }
      
      return date.toISOString().split('T')[0];
    } catch (error) {
      return null;
    }
  }
}