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

// Templates (fallback when AI not available)
const resumeTemplate = (job) => `${PROFILE.name}
Consultant Software Developer | React Native & React.js Specialist
${PROFILE.phone} | ${PROFILE.email}

PROFESSIONAL SUMMARY
Consultant Software Developer with ${PROFILE.experience_years || PROFILE.experienceYears}+ years of experience building scalable cross-platform mobile applications using React Native, Android (Java/Kotlin), and TypeScript. Experienced in delivering production applications to the Play Store and App Store, integrating REST APIs, third-party SDKs, and native device features (Bluetooth SDK, Camera2 API, Printer SDK, Smartwatch Integration). Strong expertise in state management (Redux, Context API, Zustand), testing (Jest, JUnit, Espresso), and CI/CD (Jenkins, Bitrise).

TECHNICAL SKILLS
• Mobile Development: React Native (CLI & Expo), Android (Java/Kotlin), iOS
• Frontend: React.js, Next.js, TypeScript, JavaScript, HTML5, CSS3, Tailwind CSS
• State Management: Redux, Context API, Zustand
• Testing: Jest, React Testing Library, JUnit, Espresso
• CI/CD & Tools: Jenkins, Bitrise, Git/GitHub, Jira, ClickUp

PROFESSIONAL EXPERIENCE
• Senior Developer — ${job.company}
  • Main project: ${job.title}
  • Tech Stack: ${job.skills_required?.join(', ') || 'React Native, TypeScript'}

• Expedien e-Solution — ${(PROFILE.experience_years || PROFILE.experienceYears) - 2} years ago
  • Tax India AI & Genpedien (AI Assistants)
  • HPU / Luvas / MLSU / RTU Academic Apps (Play Store & App Store)

EDUCATION
${PROFILE.education}
`;

const coverLetterTemplate = (job) => `Dear Hiring Manager,

I'm excited to apply for the ${job.title} position at ${job.company}. With ${PROFILE.experience_years || PROFILE.experienceYears}+ years of hands-on experience building production-grade React Native applications (published on Play Store and App Store), I bring deep expertise in cross-platform mobile development, native module integration, and scalable architecture.

At Expedien e-Solution, I've led the development of multiple React Native applications including Tax India AI and academic management apps live on app stores with thousands of users.

My ${PROFILE.notice_period_days || PROFILE.noticePeriodDays}-day notice period and expected CTC of ${PROFILE.expected_salary_lpa || PROFILE.expectedSalaryLpa} LPA align with your requirements. I'd welcome the opportunity to discuss how my experience can contribute to ${job.company}.

Best regards,
${PROFILE.name}
${PROFILE.phone}
${PROFILE.email}
`;

const emailDraftTemplate = (job) => {
  const companyEmail = job.company.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
  return {
    to: `careers@${companyEmail}`,
    subject: `Application: ${job.title} at ${job.company} - ${PROFILE.name} (${PROFILE.experience_years || PROFILE.experienceYears} yrs exp)`,
    body: `Dear Hiring Manager,\n\nI am writing to express my interest in the ${job.title} position at ${job.company}. With ${PROFILE.experience_years || PROFILE.experienceYears}+ years of experience in React Native and Android development, I believe I would be a strong addition to your team.\n\nPlease find my resume and cover letter attached.\n\nBest regards,\n${PROFILE.name}\n${PROFILE.email} | ${PROFILE.phone}`
  };
};

// Generate application documents (AI-enhanced with fallback)
async function generateApplicationDocuments(job) {
  // Try AI first, fallback to templates
  let resume, coverLetter;

  try {
    // For now, use templates - AI can be enabled with API keys
    resume = resumeTemplate(job);
    coverLetter = coverLetterTemplate(job);

    // TODO: Uncomment when AI is configured
    // if (aiProvider.client) {
    //   resume = await aiProvider.generateResume(PROFILE, job);
    //   coverLetter = await aiProvider.generateCoverLetter(PROFILE, job);
    // }
  } catch (err) {
    console.error('Document generation error, using templates:', err.message);
    resume = resumeTemplate(job);
    coverLetter = coverLetterTemplate(job);
  }

  const emailDraft = JSON.stringify(emailDraftTemplate(job));

  return { resume, coverLetter, emailDraft };
}

// Calculate match score (AI-enhanced with fallback)
async function calculateMatchScore(job) {
  // For now, use simple algorithm - AI can be enabled with API keys
  const userSkills = (PROFILE.skills || []).map(s => s.toLowerCase());
  const jobSkills = (job.skills_required || []).map(s => s.toLowerCase());

  if (jobSkills.length === 0) return 50;

  const matches = jobSkills.filter(skill => userSkills.includes(skill)).length;
  let score = Math.round((matches / jobSkills.length) * 100);

  // Bonus for location match
  const userLocation = (PROFILE.location || '').toLowerCase();
  const jobLocation = (job.location || '').toLowerCase();
  if (userLocation && jobLocation && (jobLocation.includes(userLocation) || userLocation.includes(jobLocation) || jobLocation === 'remote')) {
    score = Math.min(100, score + 10);
  }

  // TODO: Uncomment when AI is configured
  // if (aiProvider.client) {
  //   const aiScore = await aiProvider.calculateMatchScore(PROFILE, job);
  //   score = aiScore.score;
  // }

  return score;
}

// Routes
app.get('/', (req, res) => {
  res.send('<h1>Job Application Agent Running</h1><p><a href="/dashboard.html">Open Dashboard</a> | <a href="/run-daily">Run Daily Search</a></p>');
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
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