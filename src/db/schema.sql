-- Job Application Agent Database Schema
-- This file is executed by db/init.js for each statement

-- Jobs table (discovered jobs from various sources)
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT,
  description TEXT,
  skills_required TEXT,
  salary_min INTEGER,
  salary_max INTEGER,
  salary_currency TEXT DEFAULT 'INR',
  job_url TEXT,
  source TEXT,
  posted_date TEXT,
  discovered_date TEXT DEFAULT (datetime('now')),
  match_score INTEGER DEFAULT 0,
  status TEXT DEFAULT 'discovered'
);

-- Applications table (generated applications for jobs)
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES jobs(id) ON DELETE CASCADE,
  resume TEXT,
  cover_letter TEXT,
  email_draft TEXT,
  gmail_draft_id TEXT,
  status TEXT DEFAULT 'draft',
  created_date TEXT DEFAULT (datetime('now')),
  updated_date TEXT DEFAULT (datetime('now')),
  approved_by TEXT,
  approved_date TEXT,
  sent_date TEXT
);

-- User profile table
CREATE TABLE IF NOT EXISTS user_profile (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_date TEXT DEFAULT (datetime('now'))
);

-- Job search history/log
CREATE TABLE IF NOT EXISTS search_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  search_query TEXT,
  source TEXT,
  jobs_found INTEGER,
  jobs_new INTEGER,
  executed_date TEXT DEFAULT (datetime('now')),
  status TEXT DEFAULT 'completed',
  error_message TEXT
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_source ON jobs(source);
CREATE INDEX IF NOT EXISTS idx_jobs_discovered_date ON jobs(discovered_date);
CREATE INDEX IF NOT EXISTS idx_jobs_match_score ON jobs(match_score);
CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
CREATE INDEX IF NOT EXISTS idx_applications_created_date ON applications(created_date);
CREATE INDEX IF NOT EXISTS idx_search_history_date ON search_history(executed_date);

-- Triggers
CREATE TRIGGER IF NOT EXISTS update_applications_timestamp
AFTER UPDATE ON applications
BEGIN
  UPDATE applications SET updated_date = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_user_profile_timestamp
AFTER UPDATE ON user_profile
BEGIN
  UPDATE user_profile SET updated_date = datetime('now') WHERE key = NEW.key;
END;