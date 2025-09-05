// Synthetic Data Generator
// Genera datos sintéticos realistas para las tablas faltantes basándose en Projects_Pipeline

export class SyntheticDataGenerator {
  constructor() {
    // Datos base realistas para generación
    this.techMultipliers = {
      'solar': { capex_per_mw: 950000, co2_per_mw: 1200, irr_range: [10, 15] },
      'wind': { capex_per_mw: 1200000, co2_per_mw: 1800, irr_range: [11, 16] },
      'hydro': { capex_per_mw: 2000000, co2_per_mw: 800, irr_range: [8, 12] },
      'battery': { capex_per_mw: 800000, co2_per_mw: 400, irr_range: [12, 18] }
    };

    this.countryRiskFactors = {
      'Colombia': 1.1,
      'Panamá': 1.0,
      'Argentina': 1.3,
      'Brasil': 1.2,
      'Ecuador': 1.4,
      'México': 1.1,
      'Chile': 0.9,
      'Perú': 1.2
    };

    this.milestoneTypes = [
      'RTB', 'Financial_Close', 'COD', 'Permits', 'EIA_Approval', 
      'Grid_Connection', 'Construction_Start', 'Commissioning'
    ];

    this.documentCategories = [
      'term_sheet', 'ppa', 'permits', 'technical', 'financial', 
      'legal', 'environmental', 'data_room'
    ];
  }

  /**
   * Generar todos los datos sintéticos basados en Projects_Pipeline existente
   */
  async generateAllSyntheticData(database) {
    try {
      console.log('Generating synthetic data for all tables...');
      
      // Obtener proyectos existentes
      const projects = await database.prepare(`
        SELECT project_code, name, country, technology, capacity_mw, created_at 
        FROM projects 
        ORDER BY created_at DESC
      `).all();

      if (!projects.results || projects.results.length === 0) {
        throw new Error('No projects found in database. Please sync Projects_Pipeline first.');
      }

      const projectList = projects.results;
      console.log(`Found ${projectList.length} projects to generate data for`);

      const results = {
        projects_pipeline_extended: { count: 0, errors: [] },
        financials_data: { count: 0, errors: [] },
        key_milestones: { count: 0, errors: [] },
        document_registry: { count: 0, errors: [] }
      };

      // 1. Generar Projects Pipeline Extended
      await this.generateProjectsPipelineExtended(database, projectList, results);

      // 2. Generar Financials Data
      await this.generateFinancialsData(database, projectList, results);

      // 3. Generar Key Milestones
      await this.generateKeyMilestones(database, projectList, results);

      // 4. Generar Document Registry
      await this.generateDocumentRegistry(database, projectList, results);

      console.log('Synthetic data generation completed:', results);
      return results;

    } catch (error) {
      console.error('Synthetic data generation error:', error);
      throw error;
    }
  }

  /**
   * Generar Projects Pipeline Extended
   */
  async generateProjectsPipelineExtended(database, projects, results) {
    try {
      // Limpiar tabla
      await database.prepare('DELETE FROM projects_pipeline_extended').run();

      for (const project of projects) {
        const extendedData = this.generateProjectExtendedData(project);
        
        await database.prepare(`
          INSERT OR REPLACE INTO projects_pipeline_extended (
            project_id, project_name, technology, country, mw_capacity, risk_adjusted_mw,
            status_en, status_es, risk_score, scale_per_project, rtb_days_from_today,
            rtb_status_color, latitude, longitude
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          project.project_code,
          project.name,
          project.technology,
          project.country,
          project.capacity_mw,
          extendedData.risk_adjusted_mw,
          extendedData.status_en,
          extendedData.status_es,
          extendedData.risk_score,
          extendedData.scale_per_project,
          extendedData.rtb_days_from_today,
          extendedData.rtb_status_color,
          extendedData.latitude,
          extendedData.longitude
        ).run();

        results.projects_pipeline_extended.count++;
      }
    } catch (error) {
      results.projects_pipeline_extended.errors.push(error.message);
    }
  }

  /**
   * Generar Financials Data
   */
  async generateFinancialsData(database, projects, results) {
    try {
      // Limpiar tabla
      await database.prepare('DELETE FROM financials_data').run();

      for (const project of projects) {
        const financialData = this.generateFinancialData(project);
        
        await database.prepare(`
          INSERT OR REPLACE INTO financials_data (
            project_id, capex_usd, capex_per_mw, risk_adjusted_capex, co2_savings_25y,
            capex_per_tco2, budget_target, investment_irr, investment_npv, ppa_price, revenue_projection
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          project.project_code,
          financialData.capex_usd,
          financialData.capex_per_mw,
          financialData.risk_adjusted_capex,
          financialData.co2_savings_25y,
          financialData.capex_per_tco2,
          financialData.budget_target,
          financialData.investment_irr,
          financialData.investment_npv,
          financialData.ppa_price,
          financialData.revenue_projection
        ).run();

        results.financials_data.count++;
      }
    } catch (error) {
      results.financials_data.errors.push(error.message);
    }
  }

  /**
   * Generar Key Milestones
   */
  async generateKeyMilestones(database, projects, results) {
    try {
      // Limpiar tabla
      await database.prepare('DELETE FROM key_milestones').run();

      for (const project of projects) {
        const milestones = this.generateMilestonesData(project);
        
        for (const milestone of milestones) {
          await database.prepare(`
            INSERT OR REPLACE INTO key_milestones (
              project_id, milestone_type, milestone_name, target_date, status,
              responsible_party, risk_level, rtb_min_date, rtb_max_date, rtb_confidence
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            project.project_code,
            milestone.milestone_type,
            milestone.milestone_name,
            milestone.target_date,
            milestone.status,
            milestone.responsible_party,
            milestone.risk_level,
            milestone.rtb_min_date,
            milestone.rtb_max_date,
            milestone.rtb_confidence
          ).run();

          results.key_milestones.count++;
        }
      }
    } catch (error) {
      results.key_milestones.errors.push(error.message);
    }
  }

  /**
   * Generar Document Registry
   */
  async generateDocumentRegistry(database, projects, results) {
    try {
      // Limpiar tabla
      await database.prepare('DELETE FROM document_registry').run();

      for (const project of projects) {
        const documents = this.generateDocumentsData(project);
        
        for (const doc of documents) {
          await database.prepare(`
            INSERT OR REPLACE INTO document_registry (
              project_id, document_category, document_name, document_type, document_status,
              version, link_to_document, access_level, tags
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(
            project.project_code,
            doc.document_category,
            doc.document_name,
            doc.document_type,
            doc.document_status,
            doc.version,
            doc.link_to_document,
            doc.access_level,
            doc.tags
          ).run();

          results.document_registry.count++;
        }
      }
    } catch (error) {
      results.document_registry.errors.push(error.message);
    }
  }

  /**
   * Generar datos extendidos del proyecto
   */
  generateProjectExtendedData(project) {
    const riskScore = this.calculateRiskScore(project);
    const rtbDays = this.calculateRTBDays(project);
    
    return {
      risk_adjusted_mw: project.capacity_mw * (1 - (riskScore - 5) * 0.05),
      status_en: this.getStatusEN(project),
      status_es: this.getStatusES(project),
      risk_score: riskScore,
      scale_per_project: this.getProjectScale(project.capacity_mw),
      rtb_days_from_today: rtbDays,
      rtb_status_color: this.getRTBColor(rtbDays),
      latitude: this.getCoordinate(project.country, 'lat'),
      longitude: this.getCoordinate(project.country, 'lng')
    };
  }

  /**
   * Generar datos financieros realistas
   */
  generateFinancialData(project) {
    const tech = project.technology || 'solar';
    const multiplier = this.techMultipliers[tech] || this.techMultipliers['solar'];
    const countryRisk = this.countryRiskFactors[project.country] || 1.0;
    const capacity = project.capacity_mw || 1;
    
    const baseCapex = capacity * multiplier.capex_per_mw * countryRisk;
    const variation = 0.8 + Math.random() * 0.4; // ±20% variation
    
    const capex_usd = Math.round(baseCapex * variation);
    const capex_per_mw = Math.round(capex_usd / capacity);
    const co2_savings_25y = Math.round(capacity * multiplier.co2_per_mw * 25);
    const capex_per_tco2 = Math.round(capex_usd / co2_savings_25y);
    
    return {
      capex_usd,
      capex_per_mw,
      risk_adjusted_capex: Math.round(capex_usd * 0.85), // 15% risk adjustment
      co2_savings_25y,
      capex_per_tco2,
      budget_target: Math.round(capex_usd * 1.1), // 10% buffer
      investment_irr: this.randomRange(multiplier.irr_range[0], multiplier.irr_range[1]),
      investment_npv: Math.round(capex_usd * 0.25), // Assumed 25% NPV
      ppa_price: this.randomRange(45, 85), // USD/MWh
      revenue_projection: Math.round(capacity * 2000 * 65) // Assumed generation and price
    };
  }

  /**
   * Generar hitos del proyecto
   */
  generateMilestonesData(project) {
    const milestones = [];
    const baseDate = new Date();
    
    // RTB milestone (principal)
    const rtbDays = this.calculateRTBDays(project);
    const rtbDate = new Date(baseDate.getTime() + rtbDays * 24 * 60 * 60 * 1000);
    
    milestones.push({
      milestone_type: 'RTB',
      milestone_name: `Ready to Build - ${project.name}`,
      target_date: this.formatDate(rtbDate),
      status: rtbDays <= 0 ? 'completed' : (rtbDays <= 90 ? 'in_progress' : 'pending'),
      responsible_party: 'Development Team',
      risk_level: this.getRiskLevel(rtbDays),
      rtb_min_date: this.formatDate(new Date(rtbDate.getTime() - 30 * 24 * 60 * 60 * 1000)),
      rtb_max_date: this.formatDate(new Date(rtbDate.getTime() + 60 * 24 * 60 * 60 * 1000)),
      rtb_confidence: this.randomRange(65, 95)
    });

    // Otros hitos
    const otherMilestones = ['Financial_Close', 'COD', 'Permits'];
    otherMilestones.forEach((type, index) => {
      const days = rtbDays + (index + 1) * 120; // Escalonados cada 4 meses
      const date = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
      
      milestones.push({
        milestone_type: type,
        milestone_name: `${type.replace('_', ' ')} - ${project.name}`,
        target_date: this.formatDate(date),
        status: days <= 0 ? 'completed' : (days <= 180 ? 'in_progress' : 'pending'),
        responsible_party: type === 'Financial_Close' ? 'Finance Team' : 'Project Team',
        risk_level: this.getRiskLevel(days),
        rtb_min_date: null,
        rtb_max_date: null,
        rtb_confidence: null
      });
    });

    return milestones;
  }

  /**
   * Generar documentos del proyecto
   */
  generateDocumentsData(project) {
    const documents = [];
    
    this.documentCategories.forEach(category => {
      // 2-4 documentos por categoría
      const docCount = Math.floor(Math.random() * 3) + 2;
      
      for (let i = 0; i < docCount; i++) {
        documents.push({
          document_category: category,
          document_name: `${this.getCategoryName(category)} ${i + 1} - ${project.name}`,
          document_type: 'PDF',
          document_status: this.getDocumentStatus(),
          version: `v${Math.floor(Math.random() * 5) + 1}.${Math.floor(Math.random() * 10)}`,
          link_to_document: `https://drive.google.com/file/d/sample_${category}_${project.project_code}_${i}/view`,
          access_level: category === 'data_room' ? 'restricted' : 'confidential',
          tags: `${project.technology},${project.country},${category}`
        });
      }
    });

    return documents;
  }

  // Funciones auxiliares
  calculateRiskScore(project) {
    let score = 5; // Base score
    
    // Adjust by country
    const countryRisk = this.countryRiskFactors[project.country] || 1.0;
    score += (countryRisk - 1) * 5;
    
    // Adjust by capacity (larger = less risky)
    if (project.capacity_mw > 100) score -= 1;
    if (project.capacity_mw > 500) score -= 1;
    
    // Add some randomness
    score += (Math.random() - 0.5) * 2;
    
    return Math.max(1, Math.min(10, Math.round(score * 10) / 10));
  }

  calculateRTBDays(project) {
    // Based on project age and typical development timelines
    const createdDate = new Date(project.created_at);
    const daysSinceCreated = Math.floor((Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // Typical development timeline: 18-36 months
    const baseRTBDays = 540 - daysSinceCreated; // 18 months
    const variation = Math.random() * 360 - 180; // ±6 months
    
    return Math.round(baseRTBDays + variation);
  }

  getStatusEN(project) {
    const statuses = ['Pipeline', 'Development', 'RTB', 'Construction'];
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  getStatusES(project) {
    const statusMap = {
      'Pipeline': 'Pipeline',
      'Development': 'Desarrollo', 
      'RTB': 'Listo para Construir',
      'Construction': 'Construcción'
    };
    return statusMap[this.getStatusEN(project)] || 'Desarrollo';
  }

  getProjectScale(capacity) {
    if (capacity < 5) return 'Small';
    if (capacity < 50) return 'Medium';
    if (capacity < 200) return 'Large';
    return 'Utility';
  }

  getRTBColor(days) {
    if (days <= 90) return 'green';
    if (days <= 180) return 'amber';
    return 'red';
  }

  getRiskLevel(days) {
    if (days <= 90) return 'low';
    if (days <= 180) return 'medium';
    if (days <= 365) return 'high';
    return 'critical';
  }

  getCoordinate(country, type) {
    const coords = {
      'Colombia': { lat: 4.570868, lng: -74.297333 },
      'Panamá': { lat: 8.537981, lng: -80.782127 },
      'Argentina': { lat: -38.416097, lng: -63.616672 },
      'Brasil': { lat: -14.235004, lng: -51.925280 },
      'Ecuador': { lat: -1.831239, lng: -78.183406 }
    };
    
    const coord = coords[country] || coords['Colombia'];
    const base = coord[type];
    const variation = (Math.random() - 0.5) * 2; // ±1 degree
    
    return Math.round((base + variation) * 1000000) / 1000000;
  }

  getDocumentStatus() {
    const statuses = ['draft', 'review', 'approved', 'executed'];
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  getCategoryName(category) {
    const names = {
      'term_sheet': 'Term Sheet',
      'ppa': 'Power Purchase Agreement',
      'permits': 'Environmental Permit',
      'technical': 'Technical Study',
      'financial': 'Financial Model',
      'legal': 'Legal Agreement',
      'environmental': 'EIA Report',
      'data_room': 'Data Room Index'
    };
    return names[category] || 'Document';
  }

  formatDate(date) {
    return date.toISOString().split('T')[0];
  }

  randomRange(min, max) {
    return Math.round((min + Math.random() * (max - min)) * 10) / 10;
  }
}