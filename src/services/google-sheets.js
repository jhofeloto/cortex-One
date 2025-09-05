// Google Sheets Integration Service for Cortex Energy
// This service handles synchronization between Google Sheets and the local database

import { SHEETS_CONFIG, GOOGLE_SHEETS_CONFIG } from '../google-sheets-config.js';

export class GoogleSheetsService {
  constructor(apiKey, spreadsheetId) {
    this.apiKey = apiKey;
    this.spreadsheetId = spreadsheetId;
    this.baseUrl = GOOGLE_SHEETS_CONFIG.BASE_URL;
    this.cache = new Map();
  }

  /**
   * Fetch data from a specific sheet range
   */
  async fetchSheetData(sheetName, range = null) {
    try {
      const sheetConfig = SHEETS_CONFIG.SHEETS[sheetName.toUpperCase()];
      if (!sheetConfig) {
        throw new Error(`Sheet configuration not found for: ${sheetName}`);
      }

      const sheetRange = range || sheetConfig.range;
      const url = `${this.baseUrl}/${this.spreadsheetId}/values/${sheetRange}?key=${this.apiKey}`;
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Google Sheets API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return this.transformSheetData(data.values || [], sheetConfig);
    } catch (error) {
      console.error(`Error fetching sheet data for ${sheetName}:`, error);
      throw error;
    }
  }

  /**
   * Transform raw sheet data into structured objects
   */
  transformSheetData(rows, sheetConfig) {
    if (!rows || rows.length === 0) {
      return [];
    }

    const headers = Object.values(sheetConfig.headers);
    const transformedData = [];

    for (const row of rows) {
      if (this.isEmptyRow(row)) continue;

      const item = {};
      headers.forEach((header, index) => {
        const value = row[index] || '';
        const fieldName = header.toLowerCase();
        
        // Transform data types
        if (SHEETS_CONFIG.TRANSFORMATIONS.DATE_FIELDS.includes(header)) {
          item[fieldName] = this.parseDate(value);
        } else if (SHEETS_CONFIG.TRANSFORMATIONS.NUMERIC_FIELDS.includes(header)) {
          item[fieldName] = this.parseNumber(value);
        } else {
          item[fieldName] = value.toString().trim();
        }
      });

      // Validate required fields
      if (item.id && item.name) {
        transformedData.push(item);
      }
    }

    return transformedData;
  }

  /**
   * Sync all sheets data to local database
   */
  async syncAllSheets(database) {
    const syncResults = {
      success: [],
      errors: [],
      summary: {
        total_sheets: 0,
        synced_sheets: 0,
        total_records: 0,
        synced_records: 0
      }
    };

    const sheets = ['COMPANIES', 'PROJECTS', 'INVESTMENTS', 'FINANCIAL_METRICS', 'PORTFOLIO_PERFORMANCE'];
    syncResults.summary.total_sheets = sheets.length;

    for (const sheetName of sheets) {
      try {
        const data = await this.fetchSheetData(sheetName);
        const result = await this.syncSheetToDatabase(sheetName, data, database);
        
        syncResults.success.push({
          sheet: sheetName,
          records: result.count,
          message: `Successfully synced ${result.count} records`
        });

        syncResults.summary.synced_sheets++;
        syncResults.summary.total_records += data.length;
        syncResults.summary.synced_records += result.count;

      } catch (error) {
        syncResults.errors.push({
          sheet: sheetName,
          error: error.message
        });
      }
    }

    return syncResults;
  }

  /**
   * Sync specific sheet data to database
   */
  async syncSheetToDatabase(sheetName, data, database) {
    const tableName = sheetName.toLowerCase();
    let syncedCount = 0;

    try {
      // Begin transaction
      await database.exec('BEGIN TRANSACTION');

      for (const record of data) {
        try {
          switch (sheetName) {
            case 'COMPANIES':
              await this.upsertCompany(record, database);
              break;
            case 'PROJECTS':
              await this.upsertProject(record, database);
              break;
            case 'INVESTMENTS':
              await this.upsertInvestment(record, database);
              break;
            case 'FINANCIAL_METRICS':
              await this.upsertFinancialMetric(record, database);
              break;
            case 'PORTFOLIO_PERFORMANCE':
              await this.upsertPortfolioPerformance(record, database);
              break;
          }
          syncedCount++;
        } catch (recordError) {
          console.error(`Error syncing record in ${sheetName}:`, recordError, record);
        }
      }

      // Commit transaction
      await database.exec('COMMIT');

      return { count: syncedCount };
    } catch (error) {
      // Rollback on error
      await database.exec('ROLLBACK');
      throw error;
    }
  }

  /**
   * Database upsert methods
   */
  async upsertCompany(record, db) {
    const stmt = await db.prepare(`
      INSERT OR REPLACE INTO companies (
        id, name, type, description, website, contact_email, contact_phone, country, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `);
    
    return await stmt.bind(
      record.id,
      record.name,
      record.type,
      record.description,
      record.website,
      record.contact_email,
      record.contact_phone,
      record.country
    ).run();
  }

  async upsertProject(record, db) {
    const stmt = await db.prepare(`
      INSERT OR REPLACE INTO projects (
        id, name, project_code, technology, capacity_mw, status, stage, description,
        location, country, developer_id, target_investment, investment_currency,
        expected_cod, investment_irr, investment_npr, payback_period,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `);
    
    return await stmt.bind(
      record.id,
      record.name,
      record.project_code,
      record.technology,
      record.capacity_mw,
      record.status,
      record.stage,
      record.description,
      record.location,
      record.country,
      record.developer_id,
      record.target_investment_usd,
      'USD',
      record.expected_cod,
      record.investment_irr,
      record.investment_npv_usd,
      record.payback_period_years
    ).run();
  }

  async upsertInvestment(record, db) {
    const stmt = await db.prepare(`
      INSERT OR REPLACE INTO investments (
        id, project_id, investment_amount, investment_currency, investment_date,
        ownership_percentage, investment_type, status, expected_return, current_valuation,
        notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `);
    
    return await stmt.bind(
      record.id,
      record.project_id,
      record.investment_amount_usd,
      'USD',
      record.investment_date,
      record.ownership_percentage,
      record.investment_type,
      record.status,
      record.expected_return,
      record.current_valuation_usd,
      record.notes
    ).run();
  }

  async upsertFinancialMetric(record, db) {
    const stmt = await db.prepare(`
      INSERT OR REPLACE INTO financial_metrics (
        id, project_id, metric_date, revenue_ltm, ebitda_ltm, debt_amount,
        equity_value, enterprise_value, generation_mwh, capacity_factor,
        availability, ppa_price, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    
    return await stmt.bind(
      record.id,
      record.project_id,
      record.metric_date,
      record.revenue_ltm_usd,
      record.ebitda_ltm_usd,
      record.debt_amount_usd,
      record.equity_value_usd,
      record.enterprise_value_usd,
      record.generation_mwh,
      record.capacity_factor_percent,
      record.availability_percent,
      record.ppa_price_usd_mwh,
      record.notes || ''
    ).run();
  }

  async upsertPortfolioPerformance(record, db) {
    const stmt = await db.prepare(`
      INSERT OR REPLACE INTO portfolio_performance (
        id, date, total_deployed, total_committed, portfolio_value,
        total_irr, total_moic, realized_returns, unrealized_returns, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    
    return await stmt.bind(
      record.id,
      record.date,
      record.total_deployed_usd,
      record.total_committed_usd,
      record.portfolio_value_usd,
      record.total_irr_percent,
      record.total_moic,
      record.realized_returns_usd,
      record.unrealized_returns_usd,
      record.notes || ''
    ).run();
  }

  /**
   * Utility methods
   */
  parseDate(dateString) {
    if (!dateString || dateString.trim() === '') return null;
    
    try {
      const date = new Date(dateString);
      return isNaN(date.getTime()) ? null : date.toISOString().split('T')[0];
    } catch {
      return null;
    }
  }

  parseNumber(numberString) {
    if (!numberString || numberString.trim() === '') return null;
    
    const cleaned = numberString.toString().replace(/[,$\s]/g, '');
    const number = parseFloat(cleaned);
    return isNaN(number) ? null : number;
  }

  isEmptyRow(row) {
    return !row || row.every(cell => !cell || cell.toString().trim() === '');
  }

  /**
   * Get sync status and statistics
   */
  async getSyncStatus() {
    return {
      last_sync: this.cache.get('last_sync') || null,
      sync_enabled: this.cache.get('sync_enabled') || false,
      spreadsheet_id: this.spreadsheetId,
      available_sheets: Object.keys(SHEETS_CONFIG.SHEETS),
      sync_interval: GOOGLE_SHEETS_CONFIG.SYNC_INTERVAL,
      cache_ttl: GOOGLE_SHEETS_CONFIG.CACHE_TTL
    };
  }

  /**
   * Validate Google Sheets connection
   */
  async validateConnection() {
    try {
      const url = `${this.baseUrl}/${this.spreadsheetId}?key=${this.apiKey}&fields=properties.title`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Connection failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return {
        valid: true,
        spreadsheet_title: data.properties?.title || 'Unknown',
        spreadsheet_id: this.spreadsheetId
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }
}

export default GoogleSheetsService;