-- Projects Pipeline table to store data from Google Sheets
-- This table will store the raw data from Projects_Pipeline sheet
CREATE TABLE IF NOT EXISTS projects_pipeline (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_row_id INTEGER NOT NULL,
  source_sheet TEXT NOT NULL DEFAULT 'Projects_Pipeline',
  raw_data TEXT, -- JSON string of the raw row data from Google Sheets
  parsed_data TEXT, -- JSON string of the parsed/normalized data
  last_synced DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(source_row_id, source_sheet)
);

-- Index for efficient querying
CREATE INDEX IF NOT EXISTS idx_projects_pipeline_source ON projects_pipeline(source_sheet, source_row_id);
CREATE INDEX IF NOT EXISTS idx_projects_pipeline_synced ON projects_pipeline(last_synced);

-- Configuration table for Google Sheets integration
CREATE TABLE IF NOT EXISTS sheets_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sheet_id TEXT NOT NULL,
  api_key TEXT NOT NULL,
  sheet_name TEXT NOT NULL DEFAULT 'Projects_Pipeline',
  sync_enabled BOOLEAN DEFAULT 1,
  sync_interval_minutes INTEGER DEFAULT 15,
  last_sync DATETIME,
  last_sync_status TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);