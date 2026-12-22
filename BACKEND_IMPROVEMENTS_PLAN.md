# Job Application Agent - Backend Improvements Plan

## Current State Analysis

The project is a Node.js/Express application with:
- **In-memory SQLite database** (`:memory:`) - data lost on restart
- **Hardcoded jobs** - 3 static job entries in `runDailySearch()`
- **Template-based resume/cover letter/email generation** - no AI matching
- **No Gmail integration** - email drafts only stored locally
- **No approval workflow** - applications generated automatically
- **Frontend dashboard** - EJS/HTML-based dashboard at `/dashboard.html`

## Improvement Tasks

### 1. ✅ Replace In-Memory SQLite with Persistent Storage - COMPLETED

**Changes Made:**
- Created persistent SQLite database file at `./data/jobs.db`
- Added database migration/schema initialization in `db/schema.sql`
- Created database initialization module in `db/init.js`
- Added environment configuration in `config/env.js`
- Added `.env.example` for configuration
- Data now persists across server restarts ✓

**Files Created/Modified:**
- `db/schema.sql` - Database schema with jobs, applications, user_profile, search_history tables
- `db/init.js` - Database class with connection pooling, transactions, and helper methods
- `config/env.js` - Environment configuration loader
- `.env.example` - Example environment variables
- `server.js` - Updated to use persistent database and new schema

---

### 2. Remove Hardcoded Jobs & Implement Real Job Discovery - IN PROGRESS

**Current:** Hardcoded array in `runDailySearch()` function

**Required Changes:**
- Integrate real job APIs (LinkedIn, Indeed, Naukri, etc.)
- Implement RSS feed parsing for job boards
- Add job filtering by location, skills, experience
- Store discovered jobs in database
- Add deduplication logic

**Files to Create:**
- `services/job-discovery.js` - Job fetching from multiple sources
- `services/rss-feeds.js` - RSS feed parsing for job boards
- `services/api-clients.js` - API clients for job platforms

**Files to Modify:**
- `server.js` - Replace `runDailySearch()` with real implementation
- `scripts/daily-search.js` - Update to use new job discovery

---

### 3. Build Actual Job Matching Against Resume

**Current:** Static match_score of 85, template-based generation

**Required Changes:**
- Parse resume for skills, experience, keywords
- Implement job-resume matching algorithm
- Calculate relevance scores based on:
  - Skill overlap
  - Experience level match
  - Location preference
  - Salary expectations
- Generate tailored resumes/cover letters per job

**Files to Create:**
- `services/resume-parser.js` - Extract skills, experience from resume
- `services/job-matcher.js` - Matching algorithm
- `services/document-generator.js` - AI-enhanced document generation

---

### 4. Integrate an AI Model

**Current:** No AI integration

**Required Changes:**
- Add AI provider (OpenAI, Anthropic, or local model)
- Use AI for:
  - Resume tailoring per job description
  - Cover letter personalization
  - Job fit analysis and scoring
  - Interview question preparation
- Add prompt engineering for consistent outputs

**Files to Create:**
- `services/ai-provider.js` - AI model abstraction
- `services/prompts.js` - Prompt templates
- `config/ai-config.js` - AI configuration

**Dependencies to Add:**
- `@anthropic-ai/sdk` or `openai` package
- `dotenv` for API keys (already installed)

---

### 5. Add Gmail Drafts & Application Approval

**Current:** Email drafts stored in database only

**Required Changes:**
- Implement Gmail API integration (OAuth2)
- Create drafts in Gmail instead of/in addition to local storage
- Add approval workflow:
  - Pending → Approved → Sent
  - Dashboard UI for review/approve/reject
- Track application status (draft, sent, replied, interview)

**Files to Create:**
- `services/gmail.js` - Gmail API wrapper
- `services/auth.js` - OAuth2 authentication flow
- `routes/approvals.js` - Approval API endpoints

**Files to Modify:**
- `server.js` - Add approval routes
- `dashboard.html` - Add approval UI
- Database schema - Add status fields (already added in Task 1)

---

## Database Schema (Implemented)

```sql
-- Jobs table (discovered jobs)
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  title TEXT,
  company TEXT,
  location TEXT,
  description TEXT,
  skills_required TEXT, -- JSON array
  salary_min INTEGER,
  salary_max INTEGER,
  salary_currency TEXT DEFAULT 'INR',
  job_url TEXT,
  source TEXT, -- linkedin, indeed, naukri, rss, etc.
  posted_date TEXT,
  discovered_date TEXT,
  match_score INTEGER,
  status TEXT DEFAULT 'discovered'
);

-- Applications table (enhanced)
CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES jobs(id),
  resume TEXT,
  cover_letter TEXT,
  email_draft TEXT,
  gmail_draft_id TEXT,
  status TEXT DEFAULT 'draft',
  created_date TEXT,
  updated_date TEXT,
  approved_by TEXT,
  approved_date TEXT,
  sent_date TEXT
);

-- User profile table
CREATE TABLE user_profile (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_date TEXT
);

-- Job search history/log
CREATE TABLE search_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  search_query TEXT,
  source TEXT,
  jobs_found INTEGER,
  jobs_new INTEGER,
  executed_date TEXT,
  status TEXT DEFAULT 'completed',
  error_message TEXT
);
```

---

## Implementation Priority

| Priority | Task | Effort | Dependencies | Status |
|----------|------|--------|--------------|--------|
| 1 | Persistent SQLite | Low | None | ✅ Done |
| 2 | Real Job Discovery | High | Persistent DB | 🔄 In Progress |
| 3 | Job Matching | High | Persistent DB, Job Discovery | ⏳ Pending |
| 4 | AI Integration | Medium | Job Matching | ⏳ Pending |
| 5 | Gmail & Approval | High | AI Integration, Job Matching | ⏳ Pending |

---

## Environment Variables Needed

```env
# Database
DB_PATH=./data/jobs.db

# AI Provider (choose one)
ANTHROPIC_API_KEY=sk-ant-...
# OR
OPENAI_API_KEY=sk-...

# Gmail OAuth2
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REDIRECT_URI=http://localhost:8080/auth/gmail/callback

# Job APIs (optional)
LINKEDIN_CLIENT_ID=...
LINKEDIN_CLIENT_SECRET=...
INDEED_PUBLISHER_ID=...
NAUKRI_API_KEY=...
```

---

## Next Steps

1. **Task 2: Real Job Discovery** - Implement job fetching from RSS feeds and job APIs
2. Start with RSS feed parsing (simpler, no API keys needed)
3. Add support for major Indian job boards (Naukri, LinkedIn, Indeed RSS feeds)
4. Implement deduplication and filtering