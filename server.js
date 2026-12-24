import express from 'express';
import cron from 'node-cron';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment configuration
import config from './src/config/env.js';
import { database } from './src/db/init.js';
import { JobDiscoveryService } from './src/services/job-discovery.js';
import { AIProvider } from './src/services/ai-provider.js';
import { gmailService } from './src/services/gmail.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = config.port;

// Initialize services
const jobDiscovery = new JobDiscoveryService();
const aiProvider = new AIProvider(config);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Initialize database on startup
async function initializeApp() {
  try {
    await database.initialize();
    await database.initializeUserProfile(config.defaultProfile);
    console.log('✅ Application initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize application:', error);
    process.exit(1);
  }
}

// User Profile (loaded from DB with defaults)
let PROFILE = { ...config.defaultProfile };

async function loadProfile() {
  PROFILE = await database.getFullProfile();
  // Ensure arrays are parsed
  if (typeof PROFILE.skills === 'string') PROFILE.skills = JSON.parse(PROFILE.skills);
  if (typeof PROFILE.projects === 'string') PROFILE.projects = JSON.parse(PROFILE.projects);
  if (typeof PROFILE.work_experience === 'string') PROFILE.work_experience = JSON.parse(PROFILE.work_experience);
  if (typeof PROFILE.preferred_roles === 'string') PROFILE.preferred_roles = JSON.parse(PROFILE.preferred_roles);
  if (typeof PROFILE.employment_preferences === 'string') PROFILE.employment_preferences = JSON.parse(PROFILE.employment_preferences);
  if (typeof PROFILE.exclude_employment_types === 'string') PROFILE.exclude_employment_types = JSON.parse(PROFILE.exclude_employment_types);
}

// Generate application documents (AI-enhanced with fallback)
async function generateApplicationDocuments(job) {
  let resume, coverLetter;
  let usedAi = false;

  try {
    // Try AI generation first if client is available
    if (aiProvider.client) {
      console.log(`🤖 Generating AI-powered documents for: ${job.title} at ${job.company}`);
      resume = await aiProvider.generateResume(PROFILE, job);
      coverLetter = await aiProvider.generateCoverLetter(PROFILE, job);
      usedAi = true;
    } else {
      console.log(`📝 Using template-based generation for: ${job.title} at ${job.company}`);
      resume = await aiProvider._fallbackResume(PROFILE, job);
      coverLetter = await aiProvider._fallbackCoverLetter(PROFILE, job);
    }
  } catch (err) {
    console.error(`❌ Document generation error for ${job.title}:`, err.message);
    // Always fall back to templates on error, but don't silently hide AI failures
    resume = await aiProvider._fallbackResume(PROFILE, job);
    coverLetter = await aiProvider._fallbackCoverLetter(PROFILE, job);
  }

  // Generate email draft based on job info
  let emailDraft;
  if (aiProvider.client && usedAi) {
    const recruiterMessage = await aiProvider.generateRecruiterMessage(PROFILE, job, 'email');
    emailDraft = JSON.stringify({
      to: `careers@${job.company?.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      subject: `Application: ${job.title} at ${job.company} - ${PROFILE.name}`,
      body: recruiterMessage
    });
  } else {
    const companyEmail = job.company.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
    emailDraft = JSON.stringify({
      to: `careers@${companyEmail}`,
      subject: `Application: ${job.title} at ${job.company} - ${PROFILE.name} (${PROFILE.experienceYears} yrs exp)`,
      body: `Dear Hiring Manager,

I am writing to express my interest in the ${job.title} position at ${job.company}. With ${PROFILE.experienceYears}+ years of experience in React Native and Android development, I believe I would be a strong addition to your team.

Please find my resume and cover letter attached.

Best regards,
${PROFILE.name}
${PROFILE.email} | ${PROFILE.phone}`
    });
  }

  return { resume, coverLetter, emailDraft, usedAi };
}

// Calculate match score (AI-enhanced with fallback)
async function calculateMatchScore(job) {
  let scoreResult;

  try {
    // Try AI generation first if client is available
    if (aiProvider.client) {
      console.log(`🤖 Calculating AI-powered match score for: ${job.title}`);
      scoreResult = await aiProvider.calculateMatchScore(PROFILE, job);
    } else {
      console.log(`📊 Using template-based match scoring for: ${job.title}`);
      scoreResult = aiProvider._fallbackMatchScore(PROFILE, job);
    }
  } catch (err) {
    console.error(`❌ Match score calculation error for ${job.title}:`, err.message);
    scoreResult = aiProvider._fallbackMatchScore(PROFILE, job);
  }

  // Return score as number for backward compatibility
  return typeof scoreResult === 'object' ? scoreResult.score : scoreResult;
}

// Get detailed match score breakdown (for API responses)
async function getMatchScoreDetails(job) {
  let scoreResult;

  try {
    if (aiProvider.client) {
      scoreResult = await aiProvider.calculateMatchScore(PROFILE, job);
    } else {
      scoreResult = aiProvider._fallbackMatchScore(PROFILE, job);
    }
  } catch (err) {
    console.error(`❌ Match score error:`, err.message);
    scoreResult = aiProvider._fallbackMatchScore(PROFILE, job);
  }

  // Ensure we return the full object with all breakdown fields
  if (typeof scoreResult === 'object' && scoreResult !== null) {
    return scoreResult;
  }

  return {
    score: scoreResult,
    breakdown: {},
    reasoning: 'Calculated using template-based scoring'
  };
}

// Routes
app.get('/', (req, res) => {
  res.send('<h1>Job Application Agent Running</h1><p><a href="/dashboard.html">Open Dashboard</a> | <a href="/run-daily">Run Daily Search</a></p>');
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Stats endpoint for dashboard
app.get('/api/stats', async (req, res) => {
  try {
    const stats = {};

    // Total jobs discovered
    const jobsResult = await database.get('SELECT COUNT(*) as count FROM jobs');
    stats.totalJobsDiscovered = jobsResult.count;

    // Saved applications (jobs with applications)
    const applicationsResult = await database.get('SELECT COUNT(*) as count FROM applications');
    stats.savedApplications = applicationsResult.count;

    // Pending approval applications
    const pendingResult = await database.get(`
      SELECT COUNT(*) as count FROM applications
      WHERE status IN ('draft', 'pending_approval')
    `);
    stats.pendingApproval = pendingResult.count;

    // Approved applications
    const approvedResult = await database.get(`
      SELECT COUNT(*) as count FROM applications
      WHERE status = 'approved'
    `);
    stats.approved = approvedResult.count;

    // Strong matches (match_score >= 70)
    const strongMatchesResult = await database.get(`
      SELECT COUNT(*) as count FROM jobs
      WHERE match_score >= 70
    `);
    stats.strongMatches = strongMatchesResult.count;

    // Shortlisted jobs (match_score >= 50)
    const shortlistedResult = await database.get(`
      SELECT COUNT(*) as count FROM jobs
      WHERE match_score >= 50
    `);
    stats.shortlisted = shortlistedResult.count;

    // Recently discovered jobs (last 7 days)
    const recentJobsResult = await database.get(`
      SELECT COUNT(*) as count FROM jobs
      WHERE discovered_date >= datetime('now', '-7 days')
    `);
    stats.recentJobs = recentJobsResult.count;

    // Recent activity (recent searches + job discoveries)
    const recentSearches = await database.all(`
      SELECT * FROM search_history
      ORDER BY executed_date DESC
      LIMIT 5
    `);
    stats.recentSearchHistory = recentSearches;

    // RSS feeds count
    const feedsResult = await database.get('SELECT COUNT(*) as count FROM rss_feeds WHERE enabled = 1');
    stats.activeRssFeeds = feedsResult.count;

    // ATS companies count
    const atsResult = await database.get('SELECT COUNT(*) as count FROM ats_companies WHERE enabled = 1');
    stats.activeAtss = atsResult.count;

    res.json({
      success: true,
      stats,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Endpoint to recalculate match scores for all jobs (especially those with match_score = 0)
app.post('/api/jobs/rescore', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;

    // Get jobs that need rescoring (match_score = 0 or null)
    const jobs = await database.all(`
      SELECT * FROM jobs
      WHERE match_score = 0 OR match_score IS NULL
      ORDER BY discovered_date DESC
      LIMIT ?
    `, [limit]);

    if (jobs.length === 0) {
      return res.json({ success: true, message: 'All jobs already have match scores', counted: 0, scored: 0 });
    }

    // Load profile
    await loadProfile();

    let scored = 0;
    for (const job of jobs) {
      try {
        const matchScore = await calculateMatchScore(job);
        await database.run('UPDATE jobs SET match_score = ? WHERE id = ?', [matchScore, job.id]);
        scored++;
      } catch (err) {
        console.error(`Failed to score job ${job.id}:`, err.message);
      }
    }

    res.json({
      success: true,
      message: `Recalculated match scores for ${scored} jobs`,
      counted: jobs.length,
      scored: scored
    });
  } catch (err) {
    console.error('Rescore error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get all jobs with applications
app.get('/api/jobs', async (req, res) => {
  try {
    const jobs = await database.all(`
      SELECT
        j.*,
        a.id as application_id,
        a.resume,
        a.cover_letter,
        a.email_draft,
        a.status as application_status,
        a.created_date as application_created_date
      FROM jobs j
      LEFT JOIN applications a ON j.id = a.job_id
      ORDER BY j.discovered_date DESC
    `);

    // Parse JSON fields
    const formattedJobs = jobs.map(job => ({
      ...job,
      skills_required: job.skills_required ? JSON.parse(job.skills_required) : [],
      title: job.title || job.company,
      company: job.company,
      match_score: job.match_score || 0,
      resume_content: job.resume,
      cover_letter_content: job.cover_letter,
      email_draft_content: job.email_draft,
      application_status: job.application_status,
    }));

    res.json(formattedJobs);
  } catch (err) {
    console.error('Error fetching jobs:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get discovered jobs (jobs without applications)
app.get('/api/jobs/discovered', async (req, res) => {
  try {
    // If calculateScores=true, calculate match scores for jobs without them
    const calculateScores = req.query.calculateScores === 'true';

    const jobs = await database.all(`
      SELECT j.*
      FROM jobs j
      LEFT JOIN applications a ON j.id = a.job_id
      WHERE a.job_id IS NULL
      ORDER BY j.discovered_date DESC
    `);

    let scoredCount = 0;

    // Parse JSON fields and optionally calculate match scores
    const formattedJobs = await Promise.all(jobs.map(async job => {
      let matchScore = job.match_score || 0;

      // Calculate score if requested and missing
      if (calculateScores && matchScore === 0) {
        try {
          await loadProfile();
          matchScore = await calculateMatchScore(job);
          await database.run('UPDATE jobs SET match_score = ? WHERE id = ?', [matchScore, job.id]);
          scoredCount++;
        } catch (err) {
          console.error(`Failed to calculate score for job ${job.id}:`, err.message);
        }
      }

      return {
        ...job,
        skills_required: job.skills_required ? JSON.parse(job.skills_required) : [],
        title: job.title || job.company,
        company: job.company,
        match_score: matchScore,
      };
    }));

    res.json({
      jobs: formattedJobs,
      calculated: scoredCount
    });
  } catch (err) {
    console.error('Error fetching discovered jobs:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get single job with application
app.get('/api/jobs/:id', async (req, res) => {
  try {
    const job = await database.get(`
      SELECT
        j.*,
        a.id as application_id,
        a.resume,
        a.cover_letter,
        a.email_draft,
        a.status as application_status,
        a.created_date as application_created_date
      FROM jobs j
      LEFT JOIN applications a ON j.id = a.job_id
      WHERE j.id = ?
    `, [req.params.id]);

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    job.skills_required = job.skills_required ? JSON.parse(job.skills_required) : [];
    job.resume_content = job.resume;
    job.cover_letter_content = job.cover_letter;
    job.email_draft_content = job.email_draft;
    job.application_status = job.application_status;

    res.json(job);
  } catch (err) {
    console.error('Error fetching job:', err);
    res.status(500).json({ error: err.message });
  }
});

// Run daily job search (legacy endpoint for backward compatibility)
app.get('/run-daily', async (req, res) => {
  try {
    await runDailySearch();
    res.send('<h1>Job Search Complete!</h1><p><a href="/dashboard.html">View Dashboard</a></p>');
  } catch (e) {
    console.error('Daily search error:', e);
    res.status(500).send('Error: ' + e.message);
  }
});

// API endpoint for running search (for frontend)
app.post('/api/search', async (req, res) => {
  try {
    const result = await runDailySearch();
    res.json({ success: true, message: 'Job search completed', ...result });
  } catch (e) {
    console.error('Daily search error:', e);
    res.status(500).json({ success: false, error: e.message });
  }
});

// Get user profile
app.get('/api/profile', async (req, res) => {
  try {
    await loadProfile();
    res.json(PROFILE);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update user profile
app.put('/api/profile', async (req, res) => {
  try {
    const updates = req.body;
    for (const [key, value] of Object.entries(updates)) {
      const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      await database.setProfile(dbKey, typeof value === 'object' ? JSON.stringify(value) : value);
    }
    await loadProfile();
    res.json({ success: true, profile: PROFILE });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API endpoint to create application from a discovered job
app.post('/api/applications', async (req, res) => {
  try {
    const { jobId } = req.body;

    if (!jobId) {
      return res.status(400).json({ error: 'Job ID is required' });
    }

    // Check if job exists
    const job = await database.get('SELECT * FROM jobs WHERE id = ?', [jobId]);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    // Check if application already exists
    const existing = await database.get(
      'SELECT * FROM applications WHERE job_id = ?',
      [jobId]
    );

    if (existing) {
      return res.status(409).json({ error: 'Application already exists for this job' });
    }

    // Calculate match score
    await loadProfile();
    const matchScore = await calculateMatchScore(job);

    // Update job with match score
    await database.run('UPDATE jobs SET match_score = ? WHERE id = ?', [matchScore, jobId]);

    // Generate application documents
    const { resume, coverLetter, emailDraft } = await generateApplicationDocuments(job);

    // Insert application
    const appId = `app_${jobId}_${Date.now()}`;
    await database.run(
      `INSERT INTO applications (id, job_id, resume, cover_letter, email_draft, status, created_date)
       VALUES (?, ?, ?, ?, ?, 'draft', datetime('now'))`,
      [appId, jobId, resume, coverLetter, emailDraft]
    );

    res.json({
      success: true,
      applicationId: appId,
      matchScore,
      message: 'Application created successfully'
    });
  } catch (err) {
    console.error('Create application error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Update application status (approval workflow)
app.put('/api/applications/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['draft', 'pending_approval', 'approved', 'sent', 'replied', 'interview', 'rejected'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updates = { status, updated_date: new Date().toISOString() };

    if (status === 'approved') {
      updates.approved_date = new Date().toISOString();
      updates.approved_by = 'user';
    } else if (status === 'sent') {
      updates.sent_date = new Date().toISOString();
    }

    await database.run(
      `UPDATE applications SET status = ?, updated_date = ?, approved_date = COALESCE(?, approved_date), approved_by = COALESCE(?, approved_by), sent_date = COALESCE(?, sent_date) WHERE id = ?`,
      [updates.status, updates.updated_date, updates.approved_date, updates.approved_by, updates.sent_date, req.params.id]
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get search history
app.get('/api/search-history', async (req, res) => {
  try {
    const history = await database.all(
      'SELECT * FROM search_history ORDER BY executed_date DESC LIMIT 50'
    );
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// RSS Feed management endpoints
app.get('/api/rss-feeds', async (req, res) => {
  try {
    const feeds = await jobDiscovery.getCustomFeeds();
    res.json(feeds);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/rss-feeds', async (req, res) => {
  try {
    const feed = await jobDiscovery.addCustomFeed(req.body);
    res.json({ success: true, feed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/rss-feeds/:id', async (req, res) => {
  try {
    const { enabled } = req.body;
    await jobDiscovery.toggleFeed(req.params.id, enabled);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/rss-feeds/:id', async (req, res) => {
  try {
    await jobDiscovery.deleteFeed(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ATS Company management endpoints (FREE job discovery from Lever/Greenhouse/Ashby/Workable/Breeze)
app.get('/api/ats-companies', async (req, res) => {
  try {
    const companies = await jobDiscovery.getATSCompanies();
    res.json(companies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ats-companies', async (req, res) => {
  try {
    const company = await jobDiscovery.addATSCompany(req.body);
    res.json({ success: true, company });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/ats-companies/:id', async (req, res) => {
  try {
    const { enabled } = req.body;
    await jobDiscovery.toggleATSCompany(req.params.id, enabled);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/ats-companies/:id', async (req, res) => {
  try {
    await jobDiscovery.deleteATSCompany(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gmail OAuth2 endpoints
app.get('/api/gmail/auth-url', async (req, res) => {
  try {
    const initialized = await gmailService.initialize();
    if (!initialized) {
      return res.status(500).json({ error: 'Gmail not configured - missing OAuth2 credentials' });
    }

    const authUrl = gmailService.getAuthUrl();
    res.json({ authUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/gmail/callback', async (req, res) => {
  try {
    const { code } = req.query;
    if (!code) {
      return res.status(400).send('Authorization code missing');
    }

    const initialized = await gmailService.initialize();
    if (!initialized) {
      return res.status(500).send('Gmail not configured');
    }

    await gmailService.getTokensFromCode(code);
    res.send('<h1>✅ Gmail Connected Successfully!</h1><p>You can close this window and return to the dashboard.</p><script>window.close();</script>');
  } catch (err) {
    console.error('Gmail callback error:', err);
    res.status(500).send('Error: ' + err.message);
  }
});

app.get('/api/gmail/status', async (req, res) => {
  try {
    const initialized = await gmailService.initialize();
    if (!initialized) {
      return res.json({ configured: false, authenticated: false });
    }

    const authenticated = gmailService.isAuthenticated();
    let email = null;
    if (authenticated) {
      try {
        email = await gmailService.getUserEmail();
      } catch (e) {
        console.error('Failed to get user email:', e.message);
      }
    }

    res.json({ configured: true, authenticated, email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gmail/create-draft', async (req, res) => {
  try {
    const { applicationId } = req.body;

    const initialized = await gmailService.initialize();
    if (!initialized) {
      return res.status(500).json({ error: 'Gmail not configured' });
    }

    if (!gmailService.isAuthenticated()) {
      return res.status(401).json({ error: 'Gmail not authenticated. Please connect Gmail first.' });
    }

    // Get application and job details
    const application = await database.get(`
      SELECT a.*, j.*
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      WHERE a.id = ?
    `, [applicationId]);

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const result = await gmailService.createDraft(application, { profile: PROFILE });

    // Update application status
    await database.run(
      `UPDATE applications SET status = 'pending_approval', gmail_draft_id = ?, updated_date = ? WHERE id = ?`,
      [result.draftId, new Date().toISOString(), applicationId]
    );

    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gmail/send-draft', async (req, res) => {
  try {
    const { applicationId } = req.body;

    const initialized = await gmailService.initialize();
    if (!initialized) {
      return res.status(500).json({ error: 'Gmail not configured' });
    }

    if (!gmailService.isAuthenticated()) {
      return res.status(401).json({ error: 'Gmail not authenticated' });
    }

    // Get application
    const application = await database.get('SELECT * FROM applications WHERE id = ?', [applicationId]);
    if (!application || !application.gmail_draft_id) {
      return res.status(404).json({ error: 'Draft not found' });
    }

    const result = await gmailService.sendDraft(application.gmail_draft_id);

    // Update application status
    await database.run(
      `UPDATE applications SET status = 'sent', sent_date = ?, updated_date = ? WHERE id = ?`,
      [new Date().toISOString(), new Date().toISOString(), applicationId]
    );

    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gmail Drafts endpoint - load all email drafts
app.get('/api/gmail/drafts', async (req, res) => {
  try {
    // Fetch applications that have email drafts
    const applications = await database.all(`
      SELECT a.*, j.title, j.company, j.id as job_id
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      WHERE a.email_draft IS NOT NULL AND a.email_draft != ''
      ORDER BY a.created_date DESC
    `);

    // Format as email drafts
    const drafts = applications.map(app => ({
      id: app.id,
      applicationId: app.id,
      subject: `Application: ${app.job.title} at ${app.job.company}`,
      to: `careers@${app.job.company.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
      body: app.email_draft || '',
      status: app.status || 'draft',
      created_at: app.created_date
    }));

    res.json(drafts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Main daily job search function using new JobDiscoveryService
async function runDailySearch() {
  console.log("🚀 Starting daily job search with JobDiscoveryService...");

  const searchStartTime = new Date();

  // Ensure profile is loaded before calculating match scores
  await loadProfile();

  try {
    // Use the new job discovery service
    // Uses FREE sources: RSS feeds + ATS feeds (Lever, Greenhouse, Ashby, Workable, Breeze)
    // Optional: SerpApi (100 free searches/month) if configured
    const sources = ['rss', 'ats'];
    if (config.jobApis.serpapi?.apiKey) {
      sources.push('serpapi');
    }

    const result = await jobDiscovery.discoverJobs({
      location: config.jobSearch.defaultLocation,
      maxJobs: config.jobSearch.maxJobsPerSearch,
      sources: sources
    });

    // For each new job, calculate match score and generate application documents
    for (const item of result.jobs) {
      if (item.isNew) {
        const job = item.job;

        // Calculate match score
        const matchScore = await calculateMatchScore(job);

        // Update job with match score
        await database.run('UPDATE jobs SET match_score = ? WHERE id = ?', [matchScore, job.id]);

        // Only generate applications for jobs above minimum match score
        if (matchScore >= config.jobSearch.minMatchScore) {
          // Generate application documents
          const { resume, coverLetter, emailDraft } = await generateApplicationDocuments(job);

          // Insert application
          await database.run(
            `INSERT INTO applications (id, job_id, resume, cover_letter, email_draft, status, created_date)
             VALUES (?, ?, ?, ?, ?, 'draft', datetime('now'))`,
            [`app_${job.id}_${Date.now()}`, job.id, resume, coverLetter, emailDraft]
          );

          console.log(`✅ Generated application for: ${job.title} at ${job.company} (Match: ${matchScore}%)`);
        } else {
          console.log(`⏭️  Skipped low match: ${job.title} at ${job.company} (Match: ${matchScore}%)`);
        }
      }
    }

    console.log(`✅ Job discovery complete! Found: ${result.stats.totalFound}, New: ${result.stats.totalNew}, Applications generated: ${result.jobs.filter(j => j.isNew).length}`);

    return result;

  } catch (error) {
    console.error('❌ Daily search error:', error);

    // Log failed search
    await database.run(
      `INSERT INTO search_history (search_query, source, jobs_found, jobs_new, executed_date, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['daily search', 'mixed', 0, 0, searchStartTime.toISOString(), 'failed', error.message]
    );

    throw error;
  }
}

// Schedule daily search
cron.schedule(config.jobSearch.schedule, () => {
  console.log('⏰ Running scheduled daily job search...');
  runDailySearch().catch(console.error);
}, { timezone: config.jobSearch.timezone });

// Initialize and start server
initializeApp().then(() => {
  // Load profile after DB init
  loadProfile().catch(console.error);

  app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`📊 Dashboard: http://localhost:${PORT}/dashboard.html`);
    console.log(`🔍 API: http://localhost:${PORT}/api/jobs`);
    console.log(`📡 RSS Feeds API: http://localhost:${PORT}/api/rss-feeds`);
  });
}).catch(console.error);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await database.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await database.close();
  process.exit(0);
});