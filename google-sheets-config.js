// Google Sheets Configuration for Cortex Energy Investment Management
// This file defines the structure of Google Sheets that will feed the system

export const SHEETS_CONFIG = {
  // Main spreadsheet structure
  SPREADSHEET_ID: process.env.GOOGLE_SHEETS_ID || 'your-google-sheets-id-here',
  
  // Sheet definitions
  SHEETS: {
    // Companies Sheet
    COMPANIES: {
      name: 'Companies',
      range: 'Companies!A2:I1000',
      headers: {
        A: 'ID',
        B: 'Name', 
        C: 'Type',
        D: 'Description',
        E: 'Website',
        F: 'Contact_Email',
        G: 'Contact_Phone',
        H: 'Country',
        I: 'Status'
      },
      validation: {
        Type: ['developer', 'utility', 'contractor', 'investor', 'other'],
        Status: ['active', 'inactive']
      }
    },
    
    // Projects Sheet
    PROJECTS: {
      name: 'Projects',
      range: 'Projects!A2:Q1000', 
      headers: {
        A: 'ID',
        B: 'Name',
        C: 'Project_Code',
        D: 'Technology',
        E: 'Capacity_MW',
        F: 'Status',
        G: 'Stage',
        H: 'Description',
        I: 'Location',
        J: 'Country',
        K: 'Developer_ID',
        L: 'Target_Investment_USD',
        M: 'Expected_COD',
        N: 'Investment_IRR',
        O: 'Investment_NPV_USD',
        P: 'Payback_Period_Years',
        Q: 'Last_Updated'
      },
      validation: {
        Technology: ['solar', 'wind', 'hydro', 'battery', 'geothermal', 'biomass', 'hydrogen', 'nuclear', 'transmission', 'other'],
        Status: ['pipeline', 'development', 'construction', 'operational', 'decommissioned', 'cancelled'],
        Stage: ['early_stage', 'development', 'ready_to_build', 'under_construction', 'operational', 'exit']
      }
    },
    
    // Investments Sheet
    INVESTMENTS: {
      name: 'Investments',
      range: 'Investments!A2:L1000',
      headers: {
        A: 'ID',
        B: 'Project_ID', 
        C: 'Investment_Amount_USD',
        D: 'Investment_Date',
        E: 'Ownership_Percentage',
        F: 'Investment_Type',
        G: 'Status',
        H: 'Expected_Return',
        I: 'Current_Valuation_USD',
        J: 'Notes',
        K: 'Created_Date',
        L: 'Last_Updated'
      },
      validation: {
        Investment_Type: ['equity', 'debt', 'mezzanine', 'convertible'],
        Status: ['committed', 'deployed', 'exited', 'written_off']
      }
    },
    
    // Financial Metrics Sheet  
    FINANCIAL_METRICS: {
      name: 'Financial_Metrics',
      range: 'Financial_Metrics!A2:M1000',
      headers: {
        A: 'ID',
        B: 'Project_ID',
        C: 'Metric_Date',
        D: 'Revenue_LTM_USD',
        E: 'EBITDA_LTM_USD', 
        F: 'Debt_Amount_USD',
        G: 'Equity_Value_USD',
        H: 'Enterprise_Value_USD',
        I: 'Generation_MWh',
        J: 'Capacity_Factor_Percent',
        K: 'Availability_Percent',
        L: 'PPA_Price_USD_MWh',
        M: 'Last_Updated'
      }
    },
    
    // Portfolio Performance Sheet
    PORTFOLIO_PERFORMANCE: {
      name: 'Portfolio_Performance', 
      range: 'Portfolio_Performance!A2:J1000',
      headers: {
        A: 'ID',
        B: 'Date',
        C: 'Total_Deployed_USD',
        D: 'Total_Committed_USD',
        E: 'Portfolio_Value_USD',
        F: 'Total_IRR_Percent',
        G: 'Total_MOIC',
        H: 'Realized_Returns_USD',
        I: 'Unrealized_Returns_USD',
        J: 'Notes'
      }
    },
    
    // Configuration Sheet
    CONFIG: {
      name: 'Config',
      range: 'Config!A2:C100',
      headers: {
        A: 'Setting_Key',
        B: 'Setting_Value', 
        C: 'Description'
      }
    }
  },
  
  // Data transformation rules
  TRANSFORMATIONS: {
    // Date fields that need parsing
    DATE_FIELDS: ['Investment_Date', 'Expected_COD', 'Created_Date', 'Last_Updated', 'Metric_Date', 'Date'],
    
    // Numeric fields that need parsing
    NUMERIC_FIELDS: [
      'Capacity_MW', 'Target_Investment_USD', 'Investment_IRR', 'Investment_NPV_USD', 'Payback_Period_Years',
      'Investment_Amount_USD', 'Ownership_Percentage', 'Expected_Return', 'Current_Valuation_USD',
      'Revenue_LTM_USD', 'EBITDA_LTM_USD', 'Debt_Amount_USD', 'Equity_Value_USD', 'Enterprise_Value_USD',
      'Generation_MWh', 'Capacity_Factor_Percent', 'Availability_Percent', 'PPA_Price_USD_MWh',
      'Total_Deployed_USD', 'Total_Committed_USD', 'Portfolio_Value_USD', 'Total_IRR_Percent',
      'Total_MOIC', 'Realized_Returns_USD', 'Unrealized_Returns_USD'
    ],
    
    // ID mapping for foreign keys
    ID_MAPPINGS: {
      'Developer_ID': 'COMPANIES',
      'Project_ID': 'PROJECTS'
    }
  }
};

// Google Sheets API configuration
export const GOOGLE_SHEETS_CONFIG = {
  // Scopes needed for the integration
  SCOPES: [
    'https://www.googleapis.com/auth/spreadsheets.readonly',
    'https://www.googleapis.com/auth/drive.readonly'
  ],
  
  // API endpoints
  BASE_URL: 'https://sheets.googleapis.com/v4/spreadsheets',
  
  // Batch read configuration
  BATCH_SIZE: 1000,
  
  // Sync frequency (in minutes)
  SYNC_INTERVAL: 15,
  
  // Cache TTL (in seconds)
  CACHE_TTL: 300
};

// Sample data structure for creating the Google Sheet template
export const SAMPLE_DATA = {
  COMPANIES: [
    ['1', 'SolarTech Development', 'developer', 'Leading solar project developer', 'https://solartech.example', 'info@solartech.example', '+1-555-0123', 'USA', 'active'],
    ['2', 'WindPower Solutions', 'developer', 'Offshore and onshore wind development', 'https://windpower.example', 'contact@windpower.example', '+44-20-1234', 'UK', 'active'],
    ['3', 'Green Energy Utilities', 'utility', 'Regional utility company', 'https://greenenergy.example', 'info@greenenergy.example', '+49-30-5678', 'Germany', 'active']
  ],
  
  PROJECTS: [
    ['1', 'Desert Sun Solar Farm', 'DSS-001', 'solar', '150.5', 'development', 'development', 'Large-scale solar PV facility', 'Phoenix, AZ', 'USA', '1', '180000000', '2025-12-15', '12.5', '45000000', '7.8', '2025-09-01'],
    ['2', 'Atlantic Wind Park', 'AWP-002', 'wind', '300', 'construction', 'under_construction', 'Offshore wind farm with 50 turbines', 'North Sea', 'UK', '2', '420000000', '2025-06-30', '14.2', '75000000', '6.5', '2025-09-01'],
    ['3', 'Baltic Wind Extension', 'BWE-005', 'wind', '400', 'development', 'ready_to_build', 'Extension of existing offshore wind farm', 'Baltic Sea', 'Germany', '2', '600000000', '2026-03-15', '13.7', '95000000', '7.2', '2025-09-01']
  ],
  
  INVESTMENTS: [
    ['1', '1', '45000000', '2024-03-15', '25', 'equity', 'deployed', '12.5', '52000000', 'Initial investment in solar project', '2024-03-15', '2025-09-01'],
    ['2', '2', '84000000', '2024-01-20', '20', 'equity', 'deployed', '14.2', '95000000', 'Strategic investment in offshore wind', '2024-01-20', '2025-09-01'],
    ['3', '3', '120000000', '2024-07-12', '20', 'equity', 'committed', '13.7', '120000000', 'Committed investment in wind extension', '2024-07-12', '2025-09-01']
  ]
};

export default SHEETS_CONFIG;