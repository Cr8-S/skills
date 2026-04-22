-- Field Ops Database Schema

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  number VARCHAR(100),
  location VARCHAR(255),
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'on_hold')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN ('field_worker', 'foreman', 'superintendent', 'pm', 'admin')),
  project_id INTEGER REFERENCES projects(id),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS documents (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('drawing', 'spec', 'rfi', 'submittal')),
  number VARCHAR(100),
  title VARCHAR(255) NOT NULL,
  revision VARCHAR(20) DEFAULT 'A',
  status VARCHAR(30) DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'void', 'open', 'closed', 'pending')),
  description TEXT,
  file_url VARCHAR(500),
  uploaded_by INTEGER REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_reports (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  report_type VARCHAR(5) NOT NULL CHECK (report_type IN ('sod', 'eod')),
  report_date DATE NOT NULL,
  weather VARCHAR(100),
  temperature INTEGER,
  crew_count INTEGER DEFAULT 0,
  work_summary TEXT,
  issues TEXT,
  next_day_plan TEXT,
  voice_transcript TEXT,
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewed', 'approved')),
  submitted_by INTEGER REFERENCES users(id),
  reviewed_by INTEGER REFERENCES users(id),
  submitted_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS report_media (
  id SERIAL PRIMARY KEY,
  report_id INTEGER REFERENCES daily_reports(id) ON DELETE CASCADE,
  file_url VARCHAR(500) NOT NULL,
  file_type VARCHAR(20) CHECK (file_type IN ('photo', 'video')),
  caption TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS time_cards (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  worker_id INTEGER REFERENCES users(id),
  work_date DATE NOT NULL,
  regular_hours DECIMAL(4,2) DEFAULT 0 CHECK (regular_hours >= 0),
  overtime_hours DECIMAL(4,2) DEFAULT 0 CHECK (overtime_hours >= 0),
  doubletime_hours DECIMAL(4,2) DEFAULT 0 CHECK (doubletime_hours >= 0),
  cost_code VARCHAR(100),
  work_description TEXT,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'approved', 'rejected')),
  approved_by INTEGER REFERENCES users(id),
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS toolbox_talks (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  talk_date DATE NOT NULL,
  topic VARCHAR(255) NOT NULL,
  presenter_id INTEGER REFERENCES users(id),
  content TEXT,
  attendee_count INTEGER DEFAULT 0,
  sign_in_sheet_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS safety_reports (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  report_date DATE NOT NULL,
  report_type VARCHAR(20) NOT NULL CHECK (report_type IN ('observation', 'near_miss', 'incident', 'inspection')),
  severity VARCHAR(20) DEFAULT 'low' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  location VARCHAR(255),
  description TEXT NOT NULL,
  corrective_action TEXT,
  osha_recordable BOOLEAN DEFAULT FALSE,
  status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  reported_by INTEGER REFERENCES users(id),
  closed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS resource_requests (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
  request_type VARCHAR(20) NOT NULL CHECK (request_type IN ('labor', 'equipment', 'material')),
  description TEXT NOT NULL,
  quantity DECIMAL(10,2),
  unit VARCHAR(50),
  needed_by DATE,
  cost_code VARCHAR(100),
  priority VARCHAR(20) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'critical')),
  notes TEXT,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'fulfilled')),
  requested_by INTEGER REFERENCES users(id),
  approved_by INTEGER REFERENCES users(id),
  approved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Private file storage columns (added after initial create for existing DBs)
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_path VARCHAR(500);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS original_filename VARCHAR(255);

-- Audit log: every document download is recorded
CREATE TABLE IF NOT EXISTS document_access_log (
  id BIGSERIAL PRIMARY KEY,
  document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(20) NOT NULL CHECK (action IN ('download', 'upload', 'view')),
  ip_address VARCHAR(45),
  accessed_at TIMESTAMP DEFAULT NOW()
);

-- Seed data
INSERT INTO projects (name, number, location) VALUES
  ('Riverside Office Complex', 'PRJ-2026-001', '1200 River Rd, Austin TX'),
  ('Northgate Warehouse', 'PRJ-2026-002', '4500 Industrial Blvd, Dallas TX')
ON CONFLICT DO NOTHING;
