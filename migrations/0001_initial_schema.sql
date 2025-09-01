-- Cortex Energy Investment Management Database Schema

-- Companies table - Energy companies and developers
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('developer', 'utility', 'contractor', 'investor', 'other')),
  description TEXT,
  website TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  address TEXT,
  country TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Projects table - Energy investment projects
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  project_code TEXT UNIQUE,
  technology TEXT NOT NULL CHECK (technology IN ('solar', 'wind', 'hydro', 'battery', 'geothermal', 'biomass', 'hydrogen', 'nuclear', 'transmission', 'other')),
  capacity_mw DECIMAL(10,2),
  status TEXT NOT NULL CHECK (status IN ('pipeline', 'development', 'construction', 'operational', 'decommissioned', 'cancelled')),
  stage TEXT NOT NULL CHECK (stage IN ('early_stage', 'development', 'ready_to_build', 'under_construction', 'operational', 'exit')),
  description TEXT,
  location TEXT,
  country TEXT,
  developer_id INTEGER,
  target_investment DECIMAL(15,2),
  investment_currency TEXT DEFAULT 'USD',
  expected_cod DATE, -- Commercial Operation Date
  actual_cod DATE,
  investment_irr DECIMAL(5,2), -- Internal Rate of Return %
  investment_npr DECIMAL(15,2), -- Net Present Value
  payback_period DECIMAL(5,2), -- Years
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (developer_id) REFERENCES companies(id)
);

-- Investments table - Cortex fund investments in projects
CREATE TABLE IF NOT EXISTS investments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  investment_amount DECIMAL(15,2) NOT NULL,
  investment_currency TEXT DEFAULT 'USD',
  investment_date DATE NOT NULL,
  ownership_percentage DECIMAL(5,2),
  investment_type TEXT CHECK (investment_type IN ('equity', 'debt', 'mezzanine', 'convertible')),
  status TEXT NOT NULL CHECK (status IN ('committed', 'deployed', 'exited', 'written_off')),
  expected_return DECIMAL(5,2),
  current_valuation DECIMAL(15,2),
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

-- Financial metrics table - Key financial data and updates
CREATE TABLE IF NOT EXISTS financial_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  metric_date DATE NOT NULL,
  revenue_ltm DECIMAL(15,2), -- Last Twelve Months Revenue
  ebitda_ltm DECIMAL(15,2), -- Last Twelve Months EBITDA
  debt_amount DECIMAL(15,2),
  equity_value DECIMAL(15,2),
  enterprise_value DECIMAL(15,2),
  generation_mwh DECIMAL(12,2), -- Energy generation in MWh
  capacity_factor DECIMAL(5,2), -- Capacity factor %
  availability DECIMAL(5,2), -- Availability %
  ppa_price DECIMAL(8,2), -- Power Purchase Agreement price
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

-- Due diligence items table - Track DD progress
CREATE TABLE IF NOT EXISTS due_diligence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('technical', 'commercial', 'legal', 'financial', 'environmental', 'regulatory')),
  item_name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'not_applicable')),
  priority TEXT CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  assigned_to TEXT,
  due_date DATE,
  completed_date DATE,
  findings TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

-- Documents table - Store references to project documents
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  document_name TEXT NOT NULL,
  document_type TEXT NOT NULL CHECK (document_type IN ('financial_model', 'ppa', 'epc_contract', 'permits', 'environmental_study', 'technical_report', 'legal_agreement', 'other')),
  file_path TEXT,
  upload_date DATE DEFAULT (date('now')),
  version TEXT DEFAULT '1.0',
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id)
);

-- Portfolio performance table - Track overall fund performance
CREATE TABLE IF NOT EXISTS portfolio_performance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date DATE NOT NULL,
  total_deployed DECIMAL(15,2),
  total_committed DECIMAL(15,2),
  portfolio_value DECIMAL(15,2),
  total_irr DECIMAL(5,2),
  total_moic DECIMAL(5,2), -- Multiple on Invested Capital
  realized_returns DECIMAL(15,2),
  unrealized_returns DECIMAL(15,2),
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Users table - Platform users
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'investment_manager', 'analyst', 'viewer')),
  department TEXT,
  active INTEGER DEFAULT 1,
  last_login DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_technology ON projects(technology);
CREATE INDEX IF NOT EXISTS idx_projects_stage ON projects(stage);
CREATE INDEX IF NOT EXISTS idx_projects_developer ON projects(developer_id);
CREATE INDEX IF NOT EXISTS idx_investments_project ON investments(project_id);
CREATE INDEX IF NOT EXISTS idx_investments_date ON investments(investment_date);
CREATE INDEX IF NOT EXISTS idx_financial_metrics_project_date ON financial_metrics(project_id, metric_date);
CREATE INDEX IF NOT EXISTS idx_due_diligence_project ON due_diligence(project_id);
CREATE INDEX IF NOT EXISTS idx_due_diligence_status ON due_diligence(status);
CREATE INDEX IF NOT EXISTS idx_documents_project ON documents(project_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);