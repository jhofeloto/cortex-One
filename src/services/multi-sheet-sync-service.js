// Multi-Sheet Synchronization Service
// Servicios para sincronizar las 4 hojas: Projects_Pipeline, Financials_Data, Key_Milestones, Document_Registry

export class MultiSheetSyncService {
  constructor() {
    this.baseUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
    this.apiKey = 'AIzaSyA-dhL7QCuNfJqpuFoxiHmm0kOdT_zh5tc'; // API Key público
  }

  /**
   * Sincronizar todas las hojas de Google Sheets
   */
  async syncAllSheets(spreadsheetId, database) {
    const results = {
      projects_pipeline: { success: false, count: 0, errors: [] },
      financials_data: { success: false, count: 0, errors: [] },
      key_milestones: { success: false, count: 0, errors: [] },
      document_registry: { success: false, count: 0, errors: [] }
    };

    try {
      // 1. Sincronizar Projects_Pipeline (extendido)
      const pipelineResult = await this.syncProjectsPipeline(spreadsheetId, database);
      results.projects_pipeline = pipelineResult;

      // 2. Sincronizar Financials_Data  
      const financialsResult = await this.syncFinancialsData(spreadsheetId, database);
      results.financials_data = financialsResult;

      // 3. Sincronizar Key_Milestones
      const milestonesResult = await this.syncKeyMilestones(spreadsheetId, database);
      results.key_milestones = milestonesResult;

      // 4. Sincronizar Document_Registry
      const documentsResult = await this.syncDocumentRegistry(spreadsheetId, database);
      results.document_registry = documentsResult;

      console.log('Multi-sheet sync completed:', results);
      return results;

    } catch (error) {
      console.error('Multi-sheet sync error:', error);
      throw error;
    }
  }

  /**
   * Sincronizar Projects_Pipeline con campos extendidos
   */
  async syncProjectsPipeline(spreadsheetId, database) {
    try {
      const sheetName = 'Projects_Pipeline';
      const range = `${sheetName}!A:Z`; // Rango amplio para capturar todos los campos
      
      const url = `${this.baseUrl}/${spreadsheetId}/values/${range}?key=${this.apiKey}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Google Sheets API error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.values || data.values.length === 0) {
        return { success: false, count: 0, errors: ['No data found in Projects_Pipeline'] };
      }

      const headers = data.values[0];
      const rows = data.values.slice(1);

      // Mapping inteligente de headers
      const headerMap = this.mapProjectsPipelineHeaders(headers);
      
      let successCount = 0;
      const errors = [];

      // Limpiar tabla antes de insertar
      await database.prepare('DELETE FROM projects_pipeline_extended').run();

      for (const row of rows) {
        try {
          const projectData = this.transformProjectsPipelineRow(row, headerMap, headers);
          
          if (projectData.project_id) {
            // Calcular campos derivados
            projectData.rtb_days_from_today = this.calculateRTBDays(projectData.rtb_min_date);
            projectData.rtb_status_color = this.getRTBStatusColor(projectData.rtb_days_from_today);
            projectData.risk_adjusted_mw = this.calculateRiskAdjustedMW(projectData.mw_capacity, projectData.risk_score);

            await this.insertProjectPipelineExtended(database, projectData);
            successCount++;
          }
        } catch (error) {
          errors.push(`Row error: ${error.message}`);
        }
      }

      return { success: true, count: successCount, errors };

    } catch (error) {
      console.error('Projects Pipeline sync error:', error);
      return { success: false, count: 0, errors: [error.message] };
    }
  }

  /**
   * Sincronizar Financials_Data
   */
  async syncFinancialsData(spreadsheetId, database) {
    try {
      const sheetName = 'Financials_Data';
      const range = `${sheetName}!A:Z`;
      
      const url = `${this.baseUrl}/${spreadsheetId}/values/${range}?key=${this.apiKey}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Google Sheets API error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.values || data.values.length === 0) {
        return { success: false, count: 0, errors: ['No data found in Financials_Data'] };
      }

      const headers = data.values[0];
      const rows = data.values.slice(1);
      const headerMap = this.mapFinancialsHeaders(headers);
      
      let successCount = 0;
      const errors = [];

      // Limpiar tabla antes de insertar
      await database.prepare('DELETE FROM financials_data').run();

      for (const row of rows) {
        try {
          const financialData = this.transformFinancialsRow(row, headerMap, headers);
          
          if (financialData.project_id) {
            await this.insertFinancialData(database, financialData);
            successCount++;
          }
        } catch (error) {
          errors.push(`Financials row error: ${error.message}`);
        }
      }

      return { success: true, count: successCount, errors };

    } catch (error) {
      console.error('Financials Data sync error:', error);
      return { success: false, count: 0, errors: [error.message] };
    }
  }

  /**
   * Sincronizar Key_Milestones
   */
  async syncKeyMilestones(spreadsheetId, database) {
    try {
      const sheetName = 'Key_Milestones';
      const range = `${sheetName}!A:Z`;
      
      const url = `${this.baseUrl}/${spreadsheetId}/values/${range}?key=${this.apiKey}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Google Sheets API error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.values || data.values.length === 0) {
        return { success: false, count: 0, errors: ['No data found in Key_Milestones'] };
      }

      const headers = data.values[0];
      const rows = data.values.slice(1);
      const headerMap = this.mapMilestonesHeaders(headers);
      
      let successCount = 0;
      const errors = [];

      // Limpiar tabla antes de insertar
      await database.prepare('DELETE FROM key_milestones').run();

      for (const row of rows) {
        try {
          const milestoneData = this.transformMilestonesRow(row, headerMap, headers);
          
          if (milestoneData.project_id) {
            await this.insertMilestoneData(database, milestoneData);
            successCount++;
          }
        } catch (error) {
          errors.push(`Milestones row error: ${error.message}`);
        }
      }

      return { success: true, count: successCount, errors };

    } catch (error) {
      console.error('Key Milestones sync error:', error);
      return { success: false, count: 0, errors: [error.message] };
    }
  }

  /**
   * Sincronizar Document_Registry
   */
  async syncDocumentRegistry(spreadsheetId, database) {
    try {
      const sheetName = 'Document_Registry';
      const range = `${sheetName}!A:Z`;
      
      const url = `${this.baseUrl}/${spreadsheetId}/values/${range}?key=${this.apiKey}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Google Sheets API error: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.values || data.values.length === 0) {
        return { success: false, count: 0, errors: ['No data found in Document_Registry'] };
      }

      const headers = data.values[0];
      const rows = data.values.slice(1);
      const headerMap = this.mapDocumentsHeaders(headers);
      
      let successCount = 0;
      const errors = [];

      // Limpiar tabla antes de insertar
      await database.prepare('DELETE FROM document_registry').run();

      for (const row of rows) {
        try {
          const documentData = this.transformDocumentsRow(row, headerMap, headers);
          
          if (documentData.project_id) {
            await this.insertDocumentData(database, documentData);
            successCount++;
          }
        } catch (error) {
          errors.push(`Documents row error: ${error.message}`);
        }
      }

      return { success: true, count: successCount, errors };

    } catch (error) {
      console.error('Document Registry sync error:', error);
      return { success: false, count: 0, errors: [error.message] };
    }
  }

  // Mapeo de headers para Projects_Pipeline extendido
  mapProjectsPipelineHeaders(headers) {
    const map = {};
    
    headers.forEach((header, index) => {
      const normalized = header.toLowerCase().trim();
      
      // Mapeo de campos conocidos
      if (normalized.includes('project') && normalized.includes('id')) map.project_id = index;
      if (normalized.includes('project') && normalized.includes('name')) map.project_name = index;
      if (normalized.includes('technology') || normalized.includes('tecnologia')) map.technology = index;
      if (normalized.includes('country') || normalized.includes('pais')) map.country = index;
      if (normalized.includes('mw') || normalized.includes('capacity')) map.mw_capacity = index;
      if (normalized.includes('status') && normalized.includes('en')) map.status_en = index;
      if (normalized.includes('status') && normalized.includes('es')) map.status_es = index;
      if (normalized.includes('risk') && normalized.includes('score')) map.risk_score = index;
      if (normalized.includes('scale')) map.scale_per_project = index;
      if (normalized.includes('latitude') || normalized.includes('lat')) map.latitude = index;
      if (normalized.includes('longitude') || normalized.includes('lng')) map.longitude = index;
      if (normalized.includes('rtb') && normalized.includes('min')) map.rtb_min_date = index;
      if (normalized.includes('rtb') && normalized.includes('max')) map.rtb_max_date = index;
    });

    return map;
  }

  // Mapeo para Financials_Data
  mapFinancialsHeaders(headers) {
    const map = {};
    
    headers.forEach((header, index) => {
      const normalized = header.toLowerCase().trim();
      
      if (normalized.includes('project') && normalized.includes('id')) map.project_id = index;
      if (normalized.includes('capex') && !normalized.includes('per')) map.capex_usd = index;
      if (normalized.includes('capex') && normalized.includes('per') && normalized.includes('mw')) map.capex_per_mw = index;
      if (normalized.includes('co2') || normalized.includes('carbon')) map.co2_savings_25y = index;
      if (normalized.includes('capex') && normalized.includes('tco2')) map.capex_per_tco2 = index;
      if (normalized.includes('budget')) map.budget_target = index;
      if (normalized.includes('irr')) map.investment_irr = index;
      if (normalized.includes('npv')) map.investment_npv = index;
      if (normalized.includes('ppa') && normalized.includes('price')) map.ppa_price = index;
      if (normalized.includes('revenue')) map.revenue_projection = index;
    });

    return map;
  }

  // Mapeo para Key_Milestones
  mapMilestonesHeaders(headers) {
    const map = {};
    
    headers.forEach((header, index) => {
      const normalized = header.toLowerCase().trim();
      
      if (normalized.includes('project') && normalized.includes('id')) map.project_id = index;
      if (normalized.includes('milestone') && normalized.includes('type')) map.milestone_type = index;
      if (normalized.includes('milestone') && normalized.includes('name')) map.milestone_name = index;
      if (normalized.includes('target') && normalized.includes('date')) map.target_date = index;
      if (normalized.includes('actual') && normalized.includes('date')) map.actual_date = index;
      if (normalized.includes('status')) map.status = index;
      if (normalized.includes('responsible')) map.responsible_party = index;
      if (normalized.includes('risk')) map.risk_level = index;
      if (normalized.includes('rtb') && normalized.includes('min')) map.rtb_min_date = index;
      if (normalized.includes('rtb') && normalized.includes('max')) map.rtb_max_date = index;
      if (normalized.includes('confidence')) map.rtb_confidence = index;
    });

    return map;
  }

  // Mapeo para Document_Registry
  mapDocumentsHeaders(headers) {
    const map = {};
    
    headers.forEach((header, index) => {
      const normalized = header.toLowerCase().trim();
      
      if (normalized.includes('project') && normalized.includes('id')) map.project_id = index;
      if (normalized.includes('category')) map.document_category = index;
      if (normalized.includes('document') && normalized.includes('name')) map.document_name = index;
      if (normalized.includes('type')) map.document_type = index;
      if (normalized.includes('status')) map.document_status = index;
      if (normalized.includes('version')) map.version = index;
      if (normalized.includes('link')) map.link_to_document = index;
      if (normalized.includes('gdrive') || normalized.includes('drive')) map.gdrive_id = index;
      if (normalized.includes('access')) map.access_level = index;
      if (normalized.includes('tags')) map.tags = index;
    });

    return map;
  }

  // Transformadores de datos
  transformProjectsPipelineRow(row, headerMap, headers) {
    const data = {};
    
    Object.keys(headerMap).forEach(key => {
      const index = headerMap[key];
      if (index !== undefined && row[index] !== undefined) {
        data[key] = row[index]?.toString().trim();
      }
    });

    // Procesamiento específico
    if (data.mw_capacity) data.mw_capacity = parseFloat(data.mw_capacity) || 0;
    if (data.risk_score) data.risk_score = parseFloat(data.risk_score) || 5;
    if (data.latitude) data.latitude = parseFloat(data.latitude) || null;
    if (data.longitude) data.longitude = parseFloat(data.longitude) || null;

    return data;
  }

  transformFinancialsRow(row, headerMap, headers) {
    const data = {};
    
    Object.keys(headerMap).forEach(key => {
      const index = headerMap[key];
      if (index !== undefined && row[index] !== undefined) {
        data[key] = row[index]?.toString().trim();
      }
    });

    // Conversiones numéricas
    const numericFields = ['capex_usd', 'capex_per_mw', 'co2_savings_25y', 'capex_per_tco2', 
                          'budget_target', 'investment_irr', 'investment_npv', 'ppa_price', 'revenue_projection'];
    
    numericFields.forEach(field => {
      if (data[field]) data[field] = parseFloat(data[field]) || 0;
    });

    return data;
  }

  transformMilestonesRow(row, headerMap, headers) {
    const data = {};
    
    Object.keys(headerMap).forEach(key => {
      const index = headerMap[key];
      if (index !== undefined && row[index] !== undefined) {
        data[key] = row[index]?.toString().trim();
      }
    });

    // Procesamiento de fechas
    if (data.target_date) data.target_date = this.parseDate(data.target_date);
    if (data.actual_date) data.actual_date = this.parseDate(data.actual_date);
    if (data.rtb_min_date) data.rtb_min_date = this.parseDate(data.rtb_min_date);
    if (data.rtb_max_date) data.rtb_max_date = this.parseDate(data.rtb_max_date);
    if (data.rtb_confidence) data.rtb_confidence = parseFloat(data.rtb_confidence) || 0;

    return data;
  }

  transformDocumentsRow(row, headerMap, headers) {
    const data = {};
    
    Object.keys(headerMap).forEach(key => {
      const index = headerMap[key];
      if (index !== undefined && row[index] !== undefined) {
        data[key] = row[index]?.toString().trim();
      }
    });

    return data;
  }

  // Funciones de inserción en base de datos
  async insertProjectPipelineExtended(database, data) {
    const stmt = database.prepare(`
      INSERT OR REPLACE INTO projects_pipeline_extended (
        project_id, project_name, technology, country, mw_capacity, risk_adjusted_mw,
        status_en, status_es, risk_score, scale_per_project, rtb_days_from_today,
        rtb_status_color, latitude, longitude
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    return await stmt.bind(
      data.project_id, data.project_name, data.technology, data.country,
      data.mw_capacity, data.risk_adjusted_mw, data.status_en, data.status_es,
      data.risk_score, data.scale_per_project, data.rtb_days_from_today,
      data.rtb_status_color, data.latitude, data.longitude
    ).run();
  }

  async insertFinancialData(database, data) {
    const stmt = database.prepare(`
      INSERT OR REPLACE INTO financials_data (
        project_id, capex_usd, capex_per_mw, co2_savings_25y, capex_per_tco2,
        budget_target, investment_irr, investment_npv, ppa_price, revenue_projection
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    return await stmt.bind(
      data.project_id, data.capex_usd, data.capex_per_mw, data.co2_savings_25y,
      data.capex_per_tco2, data.budget_target, data.investment_irr, data.investment_npv,
      data.ppa_price, data.revenue_projection
    ).run();
  }

  async insertMilestoneData(database, data) {
    const stmt = database.prepare(`
      INSERT OR REPLACE INTO key_milestones (
        project_id, milestone_type, milestone_name, target_date, actual_date,
        status, responsible_party, risk_level, rtb_min_date, rtb_max_date, rtb_confidence
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    return await stmt.bind(
      data.project_id, data.milestone_type, data.milestone_name, data.target_date,
      data.actual_date, data.status, data.responsible_party, data.risk_level,
      data.rtb_min_date, data.rtb_max_date, data.rtb_confidence
    ).run();
  }

  async insertDocumentData(database, data) {
    const stmt = database.prepare(`
      INSERT OR REPLACE INTO document_registry (
        project_id, document_category, document_name, document_type, document_status,
        version, link_to_document, gdrive_id, access_level, tags
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    return await stmt.bind(
      data.project_id, data.document_category, data.document_name, data.document_type,
      data.document_status, data.version, data.link_to_document, data.gdrive_id,
      data.access_level, data.tags
    ).run();
  }

  // Funciones auxiliares
  calculateRTBDays(rtbDate) {
    if (!rtbDate) return null;
    const today = new Date();
    const rtb = new Date(rtbDate);
    const diffTime = rtb - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  getRTBStatusColor(days) {
    if (!days) return 'gray';
    if (days <= 90) return 'green';
    if (days <= 180) return 'amber';
    return 'red';
  }

  calculateRiskAdjustedMW(mw, riskScore) {
    if (!mw || !riskScore) return mw;
    // Ajuste simple: riesgo alto reduce MW efectivo
    const riskFactor = Math.max(0.3, 1 - (riskScore - 5) * 0.1);
    return mw * riskFactor;
  }

  parseDate(dateStr) {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? null : date.toISOString().split('T')[0];
  }
}