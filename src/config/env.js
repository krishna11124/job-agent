// Environment configuration
// Load dotenv if available
import 'dotenv/config';

// Server
const port = process.env.PORT || 8080;
const nodeEnv = process.env.NODE_ENV || 'development';

// Database
const dbPath = process.env.DB_PATH || './data/jobs.db';

// AI Provider (choose one)
const ai = {
  provider: process.env.AI_PROVIDER || 'gemini', // 'gemini', 'anthropic', or 'openai'
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
    maxTokens: parseInt(process.env.GEMINI_MAX_TOKENS) || 4096,
  },
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-20241022',
    maxTokens: parseInt(process.env.ANTHROPIC_MAX_TOKENS) || 4000,
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS) || 4000,
  },
};

// Gmail OAuth2
const gmail = {
  clientId: process.env.GMAIL_CLIENT_ID,
  clientSecret: process.env.GMAIL_CLIENT_SECRET,
  redirectUri: process.env.GMAIL_REDIRECT_URI || 'http://localhost:8080/auth/gmail/callback',
  scopes: [
    'https://www.googleapis.com/auth/gmail.compose',
    'https://www.googleapis.com/auth/gmail.modify',
    'https://www.googleapis.com/auth/gmail.send',
  ],
};

// Job APIs (optional)
const jobApis = {
  linkedin: {
    clientId: process.env.LINKEDIN_CLIENT_ID,
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
  },
  indeed: {
    publisherId: process.env.INDEED_PUBLISHER_ID,
  },
  naukri: {
    apiKey: process.env.NAUKRI_API_KEY,
  },
  serpapi: {
    apiKey: process.env.SERPAPI_API_KEY,
  },
};

// RSS Feeds for job boards
const rssFeeds = {
  enabled: process.env.RSS_ENABLED !== 'false',
  feeds: [
    // Add RSS feed URLs here
    // { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/search/?...&rss=true' },
    // { name: 'Indeed RSS', url: 'https://rss.indeed.com/...' },
  ],
};

// Job Search Settings
const jobSearch = {
  defaultLocation: process.env.JOB_LOCATION || 'Noida',
  defaultRadius: parseInt(process.env.JOB_RADIUS) || 50, // km
  minMatchScore: parseInt(process.env.MIN_MATCH_SCORE) || 60,
  maxJobsPerSearch: parseInt(process.env.MAX_JOBS_PER_SEARCH) || 50,
  schedule: process.env.CRON_SCHEDULE || '0 9 * * *', // Daily at 9 AM
  timezone: process.env.TIMEZONE || 'Asia/Kolkata',
};

// User Profile (defaults, can be overridden in DB)
const defaultProfile = {
  name: 'Krishna Sharma',
  experienceYears: 6.12,
  relevantExperienceYears: 6.12,
  currentCtcLpa: 8.40,
  expectedSalaryLpa: 'Negotiable',
  noticePeriodDays: 15,
  location: 'Noida, India',
  skills: [
    'React Native', 'React.js', 'JavaScript', 'TypeScript',
    'Java', 'Android', 'iOS', 'REST APIs',
    'Redux', 'Zustand', 'Context API'
  ],
  preferredRoles: [
    'React Native Developer',
    'React Native Lead Developer',
    'Android Developer',
    'iOS Developer',
    'Mobile Application Developer'
  ],
  employmentPreferences: ['Full-time', 'Freelance'],
  excludeEmploymentTypes: ['Contract-to-Hire (C2H)'],
  projects: [
    { name: 'Tax India AI', tech: ['React.js', 'TypeScript'] },
    { name: 'Genpedien', tech: ['React.js', 'Zustand'] },
    { name: 'HPU App', tech: ['React Native', 'TypeScript'] }
  ],
  email: 'krishnaSharmabca@gmail.com',
  phone: '+91-7464831696',
  education: 'Bachelor of Computer Applications (BCA) — D.B.R.A.U University, Agra — 2014',
  workExperience: [
    {
      company: 'Expedien e-Solution',
      role: 'Senior Developer',
      years: 6.12,
      projects: ['Tax India AI', 'Genpedien', 'HPU / Luvas / MLSU / RTU Academic Apps']
    }
  ],
};

export const config = {
  port,
  nodeEnv,
  dbPath,
  ai,
  gmail,
  jobApis,
  rssFeeds,
  jobSearch,
  defaultProfile,
};

export default config;