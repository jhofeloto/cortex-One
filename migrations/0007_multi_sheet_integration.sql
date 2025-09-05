-- Multi-Sheet Integration - Armonización completa de fuentes de datos
-- Integración de 4 hojas: Projects_Pipeline, Financials_Data, Key_Milestones, Document_Registry

-- Tabla para datos financieros detallados
CREATE TABLE IF NOT EXISTS financials_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL, -- Referencia al Project_ID
  capex_usd DECIMAL(15,2),
  capex_per_mw DECIMAL(10,2), -- $/MW
  risk_adjusted_capex DECIMAL(15,2),
  co2_savings_25y DECIMAL(12,2), -- tCO₂ en 25 años
  capex_per_tco2 DECIMAL(8,2), -- $/tCO₂(25y)
  budget_target DECIMAL(15,2), -- Para bullet chart vs presupuesto
  financing_status TEXT,
  investment_irr DECIMAL(5,2),
  investment_npv DECIMAL(15,2),
  ppa_price DECIMAL(8,2),
  ppa_duration_years INTEGER,
  revenue_projection DECIMAL(15,2),
  opex_annual DECIMAL(12,2),
  debt_financing_pct DECIMAL(5,2),
  equity_required DECIMAL(12,2),
  financial_close_target DATE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Índices para performance
  UNIQUE(project_id)
);

-- Tabla para hitos clave y fechas RTB
CREATE TABLE IF NOT EXISTS key_milestones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL,
  milestone_type TEXT NOT NULL, -- 'RTB', 'Financial_Close', 'COD', 'Permits', etc.
  milestone_name TEXT NOT NULL,
  target_date DATE,
  actual_date DATE,
  status TEXT CHECK (status IN ('pending', 'in_progress', 'completed', 'delayed', 'cancelled')),
  responsible_party TEXT,
  critical_path INTEGER DEFAULT 0, -- 1 si está en ruta crítica
  dependencies TEXT, -- JSON con dependencias
  risk_level TEXT CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  notes TEXT,
  rtb_min_date DATE, -- Ready to Build - fecha mínima
  rtb_max_date DATE, -- Ready to Build - fecha máxima
  rtb_confidence DECIMAL(3,1), -- % confianza en RTB
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Tabla para registro de documentos y data room
CREATE TABLE IF NOT EXISTS document_registry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL,
  document_category TEXT NOT NULL, -- 'term_sheet', 'ppa', 'permits', 'technical', 'financial', 'legal'
  document_name TEXT NOT NULL,
  document_type TEXT, -- 'PDF', 'Excel', 'Word', etc.
  document_status TEXT CHECK (document_status IN ('draft', 'review', 'approved', 'executed', 'expired')),
  version TEXT,
  upload_date DATE,
  expiry_date DATE,
  responsible_party TEXT,
  access_level TEXT CHECK (access_level IN ('public', 'restricted', 'confidential', 'data_room')),
  link_to_document TEXT, -- URL directa al documento (Google Drive, etc.)
  gdrive_id TEXT, -- ID específico de Google Drive
  file_size_mb DECIMAL(8,2),
  description TEXT,
  tags TEXT, -- Separados por comas para filtros
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Tabla extendida para Projects_Pipeline con campos adicionales para análisis
CREATE TABLE IF NOT EXISTS projects_pipeline_extended (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT UNIQUE NOT NULL,
  
  -- Datos básicos (ya en projects pero con campos adicionales)
  project_name TEXT NOT NULL,
  technology TEXT,
  country TEXT,
  mw_capacity DECIMAL(10,2),
  risk_adjusted_mw DECIMAL(10,2), -- MW ajustado por riesgo
  
  -- Status y fases para Deal Funnel
  status_en TEXT, -- 'Pipeline', 'Development', 'RTB', 'Construction', 'Operational'
  status_es TEXT,
  phase_percentage DECIMAL(5,2), -- % de progreso en la fase
  
  -- Análisis de riesgo
  risk_score DECIMAL(3,1), -- 1-10 score
  risk_category TEXT CHECK (risk_category IN ('low', 'medium', 'high', 'critical')),
  risk_factors TEXT, -- JSON con factores de riesgo
  
  -- Escalabilidad y clasificación
  scale_per_project TEXT, -- 'Small', 'Medium', 'Large', 'Utility'
  project_tier TEXT, -- 'Tier 1', 'Tier 2', 'Tier 3'
  
  -- Fechas críticas
  rtb_days_from_today INTEGER, -- Días hasta RTB (calculado)
  rtb_status_color TEXT, -- 'green', 'amber', 'red' basado en días RTB
  
  -- Coordenadas para mapas
  latitude DECIMAL(10,8),
  longitude DECIMAL(11,8),
  
  -- Metadatos
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Índices para optimización de consultas
CREATE INDEX IF NOT EXISTS idx_financials_project ON financials_data(project_id);
CREATE INDEX IF NOT EXISTS idx_milestones_project ON key_milestones(project_id);
CREATE INDEX IF NOT EXISTS idx_milestones_type ON key_milestones(milestone_type);
CREATE INDEX IF NOT EXISTS idx_milestones_date ON key_milestones(target_date);
CREATE INDEX IF NOT EXISTS idx_documents_project ON document_registry(project_id);
CREATE INDEX IF NOT EXISTS idx_documents_category ON document_registry(document_category);
CREATE INDEX IF NOT EXISTS idx_documents_status ON document_registry(document_status);
CREATE INDEX IF NOT EXISTS idx_pipeline_status ON projects_pipeline_extended(status_en);
CREATE INDEX IF NOT EXISTS idx_pipeline_country ON projects_pipeline_extended(country);
CREATE INDEX IF NOT EXISTS idx_pipeline_rtb ON projects_pipeline_extended(rtb_days_from_today);

-- Vista combinada para Executive Dashboard
CREATE VIEW IF NOT EXISTS executive_dashboard_view AS
SELECT 
    p.project_id,
    p.project_name,
    p.technology,
    p.country,
    p.mw_capacity,
    p.risk_adjusted_mw,
    p.status_en,
    p.risk_category,
    p.rtb_days_from_today,
    p.rtb_status_color,
    f.capex_usd,
    f.risk_adjusted_capex,
    f.co2_savings_25y,
    f.capex_per_mw,
    f.capex_per_tco2,
    m.rtb_min_date,
    m.rtb_max_date,
    m.rtb_confidence,
    COUNT(d.id) as document_count
FROM projects_pipeline_extended p
LEFT JOIN financials_data f ON p.project_id = f.project_id
LEFT JOIN key_milestones m ON p.project_id = m.project_id AND m.milestone_type = 'RTB'
LEFT JOIN document_registry d ON p.project_id = d.project_id
GROUP BY p.project_id;

-- Vista para Deal Funnel
CREATE VIEW IF NOT EXISTS deal_funnel_view AS
SELECT 
    status_en,
    COUNT(*) as project_count,
    SUM(mw_capacity) as total_mw,
    SUM(risk_adjusted_mw) as total_risk_adj_mw,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM projects_pipeline_extended), 2) as percentage
FROM projects_pipeline_extended 
GROUP BY status_en
ORDER BY 
    CASE status_en 
        WHEN 'Pipeline' THEN 1 
        WHEN 'Development' THEN 2 
        WHEN 'RTB' THEN 3 
        WHEN 'Construction' THEN 4 
        WHEN 'Operational' THEN 5 
        ELSE 6 
    END;

-- Vista para Top Deals por CO₂
CREATE VIEW IF NOT EXISTS top_deals_co2_view AS
SELECT 
    p.project_id,
    p.project_name,
    p.technology,
    p.country,
    p.mw_capacity,
    f.co2_savings_25y,
    f.capex_usd,
    d.link_to_document as dataroom_link,
    p.status_en
FROM projects_pipeline_extended p
LEFT JOIN financials_data f ON p.project_id = f.project_id
LEFT JOIN (
    SELECT project_id, link_to_document 
    FROM document_registry 
    WHERE document_category = 'data_room' 
    LIMIT 1
) d ON p.project_id = d.project_id
ORDER BY f.co2_savings_25y DESC
LIMIT 10;