-- Migración para estructura unificada basada en Projects_Pipeline
-- Esta migración reemplaza las tablas separadas con una estructura integrada

-- ===== PROJECTS - Tabla principal unificada =====
-- Reemplaza: projects, companies (como developer), investments (integrado)
DROP TABLE IF EXISTS projects_unified;
CREATE TABLE projects_unified (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    
    -- Identificación del proyecto (desde Projects_Pipeline)
    project_code TEXT UNIQUE NOT NULL,           -- P-001, P-002, etc.
    project_name TEXT NOT NULL,                  -- Nombre del proyecto
    
    -- Ubicación
    country TEXT NOT NULL,                       -- Colombia, Panamá, etc.
    municipality TEXT,                           -- El Dovio, Obando, etc.
    area_ha REAL,                               -- Área en hectáreas
    
    -- Tecnología y capacidad
    technology TEXT NOT NULL DEFAULT 'solar',    -- solar, wind, hydro, etc.
    capacity_mw_ac REAL,                        -- Capacidad AC en MW
    capacity_mw_dc REAL,                        -- Capacidad DC en MWp
    energy_mwh_yr REAL,                         -- Energía generada anual MWh
    
    -- Estado y etapa del proyecto
    project_stage TEXT,                         -- Origen, Permitting, etc.
    status TEXT,                               -- Fase 0, Fase 1, RTB, etc.
    status_en TEXT,                            -- Estado en inglés
    priority TEXT,                             -- Sep2025, Pendiente, etc.
    
    -- Información financiera (integrada desde investments)
    estimated_capex_usd REAL,                 -- CAPEX estimado
    estimated_opex_usd_yr REAL,               -- OPEX anual estimado
    expected_irr REAL,                        -- IRR esperado (%)
    financials_estimated TEXT,                -- SI/NO si financieros son estimados
    
    -- Timeline del proyecto
    rtb_min_months INTEGER,                   -- Mínimo meses para RTB
    rtb_max_months INTEGER,                   -- Máximo meses para RTB
    
    -- Impacto ambiental
    co2_reduced_tons_yr REAL,                 -- CO2 reducido anual (toneladas)
    co2_reduced_tons_25yr REAL,               -- CO2 reducido en 25 años
    
    -- Escalabilidad
    scale_per_project TEXT,                   -- M, L, XL (0.1-1 MW, etc.)
    project_count INTEGER DEFAULT 1,         -- Cantidad de proyectos similares
    mw_per_project REAL,                     -- MW por proyecto individual
    
    -- Documentación y seguimiento
    document_link TEXT,                       -- Enlaces a documentos
    last_updated DATE,                        -- Última actualización
    
    -- Metadatos del sistema
    source_sheet TEXT DEFAULT 'Projects_Pipeline',
    source_row_id INTEGER,
    last_synced DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ===== COMPANIES - Simplificada, solo para desarrolladores únicos =====
-- Extraída automáticamente de los proyectos por país/región
DROP TABLE IF EXISTS companies_unified;
CREATE TABLE companies_unified (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,                       -- Nombre de la empresa/desarrollador
    type TEXT DEFAULT 'developer',            -- developer, utility, contractor
    country TEXT,                            -- País principal de operación
    description TEXT,                        -- Descripción
    contact_email TEXT,
    contact_phone TEXT,
    website TEXT,
    
    -- Estadísticas calculadas
    total_projects INTEGER DEFAULT 0,
    total_capacity_mw REAL DEFAULT 0,
    total_investment_usd REAL DEFAULT 0,
    
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ===== INVESTMENTS - Simplificada para tracking financiero =====
-- Una inversión por proyecto (puede expandirse después)
DROP TABLE IF EXISTS investments_unified;
CREATE TABLE investments_unified (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_code TEXT NOT NULL,               -- Referencia al proyecto
    
    -- Información de la inversión
    investment_amount_usd REAL NOT NULL,      -- Monto de inversión USD
    investment_date DATE,                     -- Fecha de inversión
    investment_type TEXT DEFAULT 'equity',    -- equity, debt, mezzanine
    ownership_percentage REAL,                -- Porcentaje de propiedad
    
    -- Performance
    expected_irr REAL,                        -- IRR esperado
    current_valuation_usd REAL,              -- Valuación actual
    status TEXT DEFAULT 'committed',          -- committed, deployed, exited
    
    -- Seguimiento
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (project_code) REFERENCES projects_unified(project_code)
);

-- ===== FINANCIAL_METRICS - Métricas por proyecto =====
-- Métricas financieras y operacionales por proyecto
DROP TABLE IF EXISTS financial_metrics_unified;
CREATE TABLE financial_metrics_unified (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_code TEXT NOT NULL,               -- Referencia al proyecto
    metric_date DATE NOT NULL,                -- Fecha de la métrica
    
    -- Métricas financieras
    revenue_ltm_usd REAL,                     -- Revenue últimos 12 meses
    ebitda_ltm_usd REAL,                      -- EBITDA últimos 12 meses
    capex_spent_usd REAL,                     -- CAPEX gastado hasta la fecha
    opex_ytd_usd REAL,                        -- OPEX año hasta la fecha
    
    -- Métricas operacionales
    generation_mwh REAL,                      -- Generación en MWh
    capacity_factor_percent REAL,            -- Factor de capacidad %
    availability_percent REAL,               -- Disponibilidad %
    ppa_price_usd_mwh REAL,                   -- Precio PPA USD/MWh
    
    -- Seguimiento
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (project_code) REFERENCES projects_unified(project_code)
);

-- ===== PORTFOLIO_PERFORMANCE - Performance agregado =====
-- Performance del portfolio completo por período
DROP TABLE IF EXISTS portfolio_performance_unified;
CREATE TABLE portfolio_performance_unified (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_date DATE NOT NULL,                -- Fecha del reporte
    period_type TEXT DEFAULT 'monthly',       -- monthly, quarterly, annual
    
    -- Métricas del portfolio
    total_projects INTEGER,                   -- Total proyectos
    total_capacity_mw REAL,                   -- Capacidad total MW
    total_committed_usd REAL,                 -- Total comprometido USD
    total_deployed_usd REAL,                  -- Total desplegado USD
    portfolio_value_usd REAL,                -- Valor del portfolio USD
    
    -- Performance financiero
    total_irr_percent REAL,                   -- IRR total del portfolio
    total_moic REAL,                          -- MOIC (Multiple of Invested Capital)
    realized_returns_usd REAL,               -- Retornos realizados
    unrealized_returns_usd REAL,             -- Retornos no realizados
    
    -- Breakdown por etapa
    projects_early_stage INTEGER DEFAULT 0,
    projects_development INTEGER DEFAULT 0,
    projects_construction INTEGER DEFAULT 0,
    projects_operational INTEGER DEFAULT 0,
    
    -- Breakdown por tecnología
    capacity_solar_mw REAL DEFAULT 0,
    capacity_wind_mw REAL DEFAULT 0,
    capacity_other_mw REAL DEFAULT 0,
    
    -- Breakdown por país
    projects_colombia INTEGER DEFAULT 0,
    projects_panama INTEGER DEFAULT 0,
    projects_other INTEGER DEFAULT 0,
    
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ===== ÍNDICES PARA PERFORMANCE =====
CREATE INDEX IF NOT EXISTS idx_projects_unified_code ON projects_unified(project_code);
CREATE INDEX IF NOT EXISTS idx_projects_unified_country ON projects_unified(country);
CREATE INDEX IF NOT EXISTS idx_projects_unified_technology ON projects_unified(technology);
CREATE INDEX IF NOT EXISTS idx_projects_unified_stage ON projects_unified(project_stage);
CREATE INDEX IF NOT EXISTS idx_projects_unified_status ON projects_unified(status);

CREATE INDEX IF NOT EXISTS idx_investments_unified_project ON investments_unified(project_code);
CREATE INDEX IF NOT EXISTS idx_financial_metrics_project ON financial_metrics_unified(project_code);
CREATE INDEX IF NOT EXISTS idx_financial_metrics_date ON financial_metrics_unified(metric_date);

CREATE INDEX IF NOT EXISTS idx_portfolio_performance_date ON portfolio_performance_unified(report_date);

-- ===== VISTAS PARA COMPATIBILIDAD =====
-- Mantener compatibilidad con código existente

-- Vista: projects (mapea a projects_unified)
CREATE VIEW IF NOT EXISTS projects AS
SELECT 
    id,
    project_code as project_code,
    project_name as name,
    technology,
    capacity_mw_ac as capacity_mw,
    project_stage as stage,
    status,
    country,
    municipality as location,
    estimated_capex_usd as target_investment,
    expected_irr as investment_irr,
    last_updated as expected_cod,
    created_at,
    updated_at
FROM projects_unified;

-- Vista: companies (mapea a companies_unified)  
CREATE VIEW IF NOT EXISTS companies AS
SELECT 
    id,
    name,
    type,
    country,
    description,
    contact_email,
    contact_phone,
    website,
    created_at,
    updated_at
FROM companies_unified;

-- Vista: investments (mapea a investments_unified)
CREATE VIEW IF NOT EXISTS investments AS
SELECT 
    id,
    (SELECT id FROM projects_unified WHERE project_code = investments_unified.project_code) as project_id,
    investment_amount_usd as investment_amount,
    investment_date,
    ownership_percentage,
    investment_type,
    status,
    expected_irr as expected_return,
    current_valuation_usd,
    notes,
    created_at,
    updated_at
FROM investments_unified;