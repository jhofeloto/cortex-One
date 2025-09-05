// Service for integrating with Projects_Pipeline Google Sheet
export class ProjectsPipelineService {
  constructor(apiKey, sheetId) {
    this.apiKey = apiKey;
    this.sheetId = sheetId;
    this.baseUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
  }

  /**
   * Fetch data from Projects_Pipeline sheet
   */
  async fetchProjectsPipeline(sheetName = 'Projects_Pipeline') {
    try {
      const range = `${sheetName}!A:Z`; // Fetch all columns
      const url = `${this.baseUrl}/${this.sheetId}/values/${range}?key=${this.apiKey}`;
      
      console.log('Fetching from Projects_Pipeline:', url);
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Google Sheets API error: ${response.status} - ${response.statusText}`);
      }
      
      const data = await response.json();
      return this.transformProjectsPipelineData(data.values || []);
    } catch (error) {
      console.error('Error fetching Projects_Pipeline data:', error);
      throw error;
    }
  }

  /**
   * Transform raw Google Sheets data to database format using intelligent mapping
   */
  transformProjectsPipelineData(rawData) {
    if (rawData.length === 0) return [];
    
    const headers = rawData[0]; // First row contains headers
    const dataRows = rawData.slice(1); // Remaining rows contain data
    
    console.log('Projects_Pipeline Headers:', headers);
    console.log('Sample data row:', dataRows[0]);
    
    // Create intelligent field mapping
    const fieldMappings = headers.map(header => {
      return {
        originalHeader: header,
        normalizedField: this.intelligentHeaderMapping(header),
        columnIndex: headers.indexOf(header)
      };
    });
    
    console.log('Field Mappings:', fieldMappings);
    
    return {
      headers,
      dataRows,
      fieldMappings,
      transformedProjects: dataRows.map((row, index) => {
        const project = {};
        
        // Map each column using intelligent mapping
        fieldMappings.forEach(mapping => {
          const rawValue = row[mapping.columnIndex] || '';
          const fieldName = mapping.normalizedField;
          const normalizedValue = this.intelligentValueMapping(rawValue, fieldName);
          
          project[fieldName] = normalizedValue;
          
          // Also keep original values for reference
          project[`original_${mapping.originalHeader}`] = rawValue;
        });
        
        // Ensure we have required fields
        project.source_row_id = index + 2; // +2 because we skip header and start from row 2
        project.source_sheet = 'Projects_Pipeline';
        project.last_synced = new Date().toISOString();
        
        return project;
      })
    };
  }

  /**
   * Intelligent header mapping based on content analysis
   */
  intelligentHeaderMapping(header) {
    if (!header) return 'unknown_field';
    
    const headerStr = header.toString().toLowerCase().trim();
    
    // Direct mapping patterns
    const mappingPatterns = [
      { pattern: /^p-\d+$/i, field: 'project_code' },
      { pattern: /(project.*code|codigo.*proyecto)/i, field: 'project_code' },
      { pattern: /(project.*name|nombre.*proyecto)/i, field: 'project_name' },
      { pattern: /(country|pais)/i, field: 'country' },
      { pattern: /(location|ubicacion|ciudad)/i, field: 'location' },
      { pattern: /(capacity|capacidad|mw|potencia)/i, field: 'capacity_mw' },
      { pattern: /(technology|tecnologia|tipo)/i, field: 'technology' },
      { pattern: /(stage|etapa|fase)/i, field: 'stage' },
      { pattern: /(status|estado)/i, field: 'status' },
      { pattern: /(investment|inversion|capex)/i, field: 'investment_amount' },
      { pattern: /(irr|tir|rentabilidad)/i, field: 'irr' },
      { pattern: /(npv|van)/i, field: 'npv' },
      { pattern: /(date.*start|fecha.*inicio)/i, field: 'start_date' },
      { pattern: /(date.*cod|fecha.*cod|fecha.*comercial)/i, field: 'cod_date' },
      { pattern: /(link|enlace|drive|documento)/i, field: 'drive_link' },
      { pattern: /(phase|desarrollo)/i, field: 'development_phase' },
      { pattern: /(revenue|ingreso)/i, field: 'revenue' },
      { pattern: /(generation|generacion)/i, field: 'generation' },
    ];
    
    // Check patterns
    for (const { pattern, field } of mappingPatterns) {
      if (pattern.test(headerStr)) {
        return field;
      }
    }
    
    // If no pattern matches, normalize the header
    return this.normalizeHeader(header);
  }

  /**
   * Intelligent value mapping based on field type
   */
  intelligentValueMapping(value, fieldType) {
    if (!value || value === '') return null;
    
    const stringValue = value.toString().trim();
    
    // Technology mapping
    if (fieldType === 'technology') {
      const techMappings = {
        'solar fotovoltaica': 'solar',
        'solar': 'solar',
        'fotovoltaica': 'solar',
        'pv': 'solar',
        'eolica': 'wind',
        'wind': 'wind',
        'viento': 'wind',
        'hidraulica': 'hydro',
        'hydro': 'hydro',
        'agua': 'hydro',
        'baterias': 'battery',
        'battery': 'battery',
        'almacenamiento': 'battery'
      };
      return techMappings[stringValue.toLowerCase()] || stringValue.toLowerCase();
    }
    
    // Stage mapping
    if (fieldType === 'stage') {
      const stageMappings = {
        'prefactibilidad': 'early_stage',
        'pre-factibilidad': 'early_stage',
        'identificacion': 'early_stage',
        'factibilidad': 'development',
        'desarrollo': 'development',
        'estructuracion': 'development',
        'fase 2': 'development',
        'listo para construccion': 'ready_to_build',
        'construccion': 'under_construction',
        'operacion': 'operational',
        'salida': 'exit'
      };
      return stageMappings[stringValue.toLowerCase()] || stringValue.toLowerCase();
    }
    
    // Numeric fields
    if (['capacity_mw', 'investment_amount', 'irr', 'npv', 'revenue', 'generation'].includes(fieldType)) {
      const cleanNumber = stringValue.replace(/[$,\s]/g, '').replace(/[^\d.-]/g, '');
      const number = parseFloat(cleanNumber);
      return isNaN(number) ? null : number;
    }
    
    // Date fields
    if (fieldType.includes('date')) {
      return this.parseDate(stringValue);
    }
    
    // Default: return cleaned string
    return stringValue;
  }

  /**
   * Normalize header names for database compatibility
   */
  normalizeHeader(header) {
    return header
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  /**
   * Normalize values based on field type
   */
  normalizeValue(value, fieldName) {
    if (!value || value === '') return null;
    
    // Handle different data types
    if (fieldName.includes('date') || fieldName.includes('cod') || fieldName.includes('updated')) {
      return this.parseDate(value);
    }
    
    if (fieldName.includes('amount') || fieldName.includes('usd') || fieldName.includes('investment') || 
        fieldName.includes('mw') || fieldName.includes('capacity') || fieldName.includes('irr') || 
        fieldName.includes('npv') || fieldName.includes('payback')) {
      return this.parseNumber(value);
    }
    
    if (fieldName.includes('percentage') || fieldName.includes('percent')) {
      return this.parsePercentage(value);
    }
    
    return value.toString().trim();
  }

  /**
   * Parse date values from various formats
   */
  parseDate(value) {
    if (!value) return null;
    
    try {
      // Try different date formats
      const dateFormats = [
        /^\d{4}-\d{2}-\d{2}$/, // YYYY-MM-DD
        /^\d{2}\/\d{2}\/\d{4}$/, // MM/DD/YYYY
        /^\d{2}-\d{2}-\d{4}$/, // MM-DD-YYYY
      ];
      
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0]; // Return YYYY-MM-DD format
      }
    } catch (error) {
      console.warn('Could not parse date:', value);
    }
    
    return value; // Return original if parsing fails
  }

  /**
   * Parse numeric values, removing commas and currency symbols
   */
  parseNumber(value) {
    if (!value) return null;
    
    const cleanValue = value.toString()
      .replace(/[$,\s]/g, '') // Remove $, commas, spaces
      .replace(/[^\d.-]/g, ''); // Keep only digits, dots, and minus
    
    const number = parseFloat(cleanValue);
    return isNaN(number) ? null : number;
  }

  /**
   * Parse percentage values
   */
  parsePercentage(value) {
    if (!value) return null;
    
    const cleanValue = value.toString().replace(/%/g, '');
    const number = parseFloat(cleanValue);
    return isNaN(number) ? null : number;
  }

  /**
   * Test connection to Google Sheets
   */
  async testConnection(sheetName = 'Projects_Pipeline') {
    try {
      const data = await this.fetchProjectsPipeline(sheetName);
      return {
        success: true,
        message: 'Connection successful',
        headerCount: data.headers.length,
        recordCount: data.dataRows.length,
        headers: data.headers
      };
    } catch (error) {
      return {
        success: false,
        message: `Connection failed: ${error.message}`,
        error: error.message
      };
    }
  }

  /**
   * Sync Projects_Pipeline data to database
   */
  async syncToDatabase(db, sheetName = 'Projects_Pipeline') {
    try {
      const data = await this.fetchProjectsPipeline(sheetName);
      const results = {
        synced: 0,
        errors: 0,
        created: 0,
        updated: 0,
        details: []
      };

      // Start transaction
      const stmt = db.prepare(`
        INSERT INTO projects_pipeline (
          source_row_id, source_sheet, raw_data, 
          parsed_data, last_synced, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(source_row_id, source_sheet) 
        DO UPDATE SET 
          raw_data = excluded.raw_data,
          parsed_data = excluded.parsed_data,
          last_synced = excluded.last_synced
      `);

      for (const project of data.transformedProjects) {
        try {
          const rawData = JSON.stringify(data.dataRows[project.source_row_id - 2]);
          const parsedData = JSON.stringify(project);
          const now = new Date().toISOString();

          const result = stmt.bind(
            project.source_row_id,
            project.source_sheet,
            rawData,
            parsedData,
            now,
            now
          ).run();

          if (result.changes > 0) {
            results.synced++;
            // Check if meta exists and has last_row_id to determine if it's a new record
            if (result.meta && result.meta.last_row_id) {
              results.created++;
            } else {
              results.updated++;
            }
          }

          results.details.push({
            row: project.source_row_id,
            status: 'success',
            action: (result.meta && result.meta.last_row_id) ? 'created' : 'updated'
          });

        } catch (error) {
          results.errors++;
          results.details.push({
            row: project.source_row_id,
            status: 'error',
            error: error.message
          });
        }
      }

      return results;
    } catch (error) {
      throw new Error(`Sync failed: ${error.message}`);
    }
  }
}