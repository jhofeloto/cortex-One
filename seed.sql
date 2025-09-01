-- Seed data for Cortex Energy Investment Management

-- Insert sample companies
INSERT OR IGNORE INTO companies (name, type, description, website, contact_email, country) VALUES 
  ('SolarTech Development', 'developer', 'Leading solar project developer in North America', 'https://solartech.example', 'info@solartech.example', 'USA'),
  ('WindPower Solutions', 'developer', 'Offshore and onshore wind development', 'https://windpower.example', 'contact@windpower.example', 'UK'),
  ('Green Energy Utilities', 'utility', 'Regional utility company focused on renewables', 'https://greenenergy.example', 'info@greenenergy.example', 'Germany'),
  ('Battery Storage Corp', 'developer', 'Energy storage solutions provider', 'https://batterystorage.example', 'contact@batterystorage.example', 'Australia'),
  ('Hydro Construction Ltd', 'contractor', 'Hydroelectric construction specialist', 'https://hydroconstruction.example', 'info@hydroconstruction.example', 'Canada');

-- Insert sample projects
INSERT OR IGNORE INTO projects (name, project_code, technology, capacity_mw, status, stage, description, location, country, developer_id, target_investment, expected_cod, investment_irr, investment_npr, payback_period) VALUES 
  ('Desert Sun Solar Farm', 'DSS-001', 'solar', 150.5, 'development', 'development', 'Large-scale solar PV facility in Arizona desert', 'Phoenix, AZ', 'USA', 1, 180000000, '2025-12-15', 12.5, 45000000, 7.8),
  ('Atlantic Wind Park', 'AWP-002', 'wind', 300.0, 'construction', 'under_construction', 'Offshore wind farm with 50 turbines', 'North Sea', 'UK', 2, 420000000, '2025-06-30', 14.2, 75000000, 6.5),
  ('Mountain Hydro Project', 'MHP-003', 'hydro', 85.0, 'operational', 'operational', 'Run-of-river hydroelectric facility', 'British Columbia', 'Canada', 5, 125000000, '2023-03-20', 11.8, 28000000, 8.2),
  ('Grid Storage Hub', 'GSH-004', 'battery', 200.0, 'pipeline', 'early_stage', 'Utility-scale battery storage system', 'California', 'USA', 4, 150000000, '2026-09-01', 15.1, 38000000, 6.8),
  ('Baltic Wind Extension', 'BWE-005', 'wind', 400.0, 'development', 'ready_to_build', 'Extension of existing offshore wind farm', 'Baltic Sea', 'Germany', 2, 600000000, '2026-03-15', 13.7, 95000000, 7.2);

-- Insert sample investments
INSERT OR IGNORE INTO investments (project_id, investment_amount, investment_date, ownership_percentage, investment_type, status, expected_return, current_valuation) VALUES 
  (1, 45000000, '2024-03-15', 25.0, 'equity', 'deployed', 12.5, 52000000),
  (2, 84000000, '2024-01-20', 20.0, 'equity', 'deployed', 14.2, 95000000),
  (3, 31000000, '2023-01-10', 25.0, 'equity', 'deployed', 11.8, 38000000),
  (4, 37500000, '2024-08-05', 25.0, 'equity', 'committed', 15.1, 37500000),
  (5, 120000000, '2024-07-12', 20.0, 'equity', 'committed', 13.7, 120000000);

-- Insert sample financial metrics
INSERT OR IGNORE INTO financial_metrics (project_id, metric_date, revenue_ltm, ebitda_ltm, debt_amount, equity_value, enterprise_value, generation_mwh, capacity_factor, availability, ppa_price) VALUES 
  (1, '2024-12-31', 18500000, 15200000, 108000000, 72000000, 180000000, 285600, 21.7, 97.5, 65.50),
  (2, '2024-12-31', 52400000, 45800000, 252000000, 168000000, 420000000, 875200, 33.2, 96.8, 59.80),
  (3, '2024-12-31', 14200000, 11800000, 75000000, 50000000, 125000000, 425000, 57.1, 98.2, 33.40),
  (4, '2024-12-31', 0, 0, 90000000, 60000000, 150000000, 0, 0, 0, 85.20),
  (5, '2024-12-31', 0, 0, 360000000, 240000000, 600000000, 0, 0, 0, 62.10);

-- Insert sample due diligence items
INSERT OR IGNORE INTO due_diligence (project_id, category, item_name, description, status, priority, assigned_to, due_date) VALUES 
  (1, 'technical', 'Equipment Inspection', 'Review of solar panel specifications and warranties', 'completed', 'high', 'Technical Team', '2024-02-15'),
  (1, 'financial', 'Financial Model Review', 'Validation of project financial projections', 'completed', 'critical', 'Finance Team', '2024-02-28'),
  (2, 'environmental', 'Environmental Impact Assessment', 'Review of EIA and mitigation measures', 'completed', 'high', 'ESG Team', '2023-12-20'),
  (2, 'legal', 'Contract Review', 'Analysis of EPC and O&M agreements', 'completed', 'critical', 'Legal Team', '2024-01-10'),
  (4, 'technical', 'Battery Technology Assessment', 'Evaluation of battery technology and degradation', 'in_progress', 'high', 'Technical Team', '2024-10-15'),
  (4, 'commercial', 'Market Analysis', 'Analysis of energy storage market opportunities', 'pending', 'medium', 'Commercial Team', '2024-11-01'),
  (5, 'regulatory', 'Permit Status Review', 'Verification of all required permits and approvals', 'in_progress', 'critical', 'Legal Team', '2024-09-30');

-- Insert sample documents
INSERT OR IGNORE INTO documents (project_id, document_name, document_type, description, version) VALUES 
  (1, 'DSS-001_Financial_Model_v2.xlsx', 'financial_model', 'Updated financial model with latest assumptions', '2.1'),
  (1, 'DSS-001_PPA_Agreement.pdf', 'ppa', 'Power Purchase Agreement with utility', '1.0'),
  (2, 'AWP-002_EPC_Contract.pdf', 'epc_contract', 'Engineering, Procurement and Construction contract', '1.0'),
  (2, 'AWP-002_Environmental_Study.pdf', 'environmental_study', 'Comprehensive environmental impact study', '1.2'),
  (3, 'MHP-003_Technical_Report.pdf', 'technical_report', 'Independent technical assessment report', '1.0'),
  (4, 'GSH-004_Feasibility_Study.pdf', 'technical_report', 'Battery storage feasibility study', '1.1'),
  (5, 'BWE-005_Permits_Package.pdf', 'permits', 'All regulatory permits and approvals', '1.0');

-- Insert sample portfolio performance
INSERT OR IGNORE INTO portfolio_performance (date, total_deployed, total_committed, portfolio_value, total_irr, total_moic, realized_returns, unrealized_returns) VALUES 
  ('2024-03-31', 160000000, 317500000, 185000000, 13.2, 1.16, 5000000, 20000000),
  ('2024-06-30', 160000000, 317500000, 195000000, 13.8, 1.22, 8000000, 27000000),
  ('2024-09-30', 160000000, 317500000, 208000000, 14.1, 1.30, 12000000, 36000000),
  ('2024-12-31', 160000000, 317500000, 220000000, 14.5, 1.38, 15000000, 45000000);

-- Insert sample users
INSERT OR IGNORE INTO users (email, name, role, department, active) VALUES 
  ('admin@cortexcapital.com', 'System Administrator', 'admin', 'IT', 1),
  ('john.smith@cortexcapital.com', 'John Smith', 'investment_manager', 'Investments', 1),
  ('maria.garcia@cortexcapital.com', 'Maria Garcia', 'analyst', 'Research', 1),
  ('david.chen@cortexcapital.com', 'David Chen', 'analyst', 'Financial Analysis', 1),
  ('sarah.wilson@cortexcapital.com', 'Sarah Wilson', 'viewer', 'Legal', 1);