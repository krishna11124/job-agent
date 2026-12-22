// Environment configuration
// Load dotenv if available
try {
  require('dotenv').config();
} catch (e) {
  // dotenv not installed, use process.env directly
}

module.exports = {
  // Server
  port: process.env.PORT || 8080,
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  dbPath: process.env.DB_PATH || './data/jobs.db',

  // AI Provider (choose one)
  ai: {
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
  },

  // Gmail OAuth2
  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    redirectUri: process.env.GMAIL_REDIRECT_URI || 'http://localhost:8080/auth/gmail/callback',
    scopes: [
      'https://www.googleapis.com/auth/gmail.compose',
      'https://www.googleapis.com/auth/gmail.modify',
      'https://www.googleapis.com/auth/gmail.send',
    ],
  },

  // Job APIs (optional)
  jobApis: {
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
  },

  // RSS Feeds for job boards
  rssFeeds: {
    enabled: process.env.RSS_ENABLED !== 'false',
    feeds: [
      // Add RSS feed URLs here
      // { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs/search/?...&rss=true' },
      // { name: 'Indeed RSS', url: 'https://rss.indeed.com/...' },
    ],
  },

  // Job Search Settings
  jobSearch: {
    defaultLocation: process.env.JOB_LOCATION || 'Noida',
    defaultRadius: parseInt(process.env.JOB_RADIUS) || 50, // km
    minMatchScore: parseInt(process.env.MIN_MATCH_SCORE) || 60,
    maxJobsPerSearch: parseInt(process.env.MAX_JOBS_PER_SEARCH) || 50,
    schedule: process.env.CRON_SCHEDULE || '0 9 * * *', // Daily at 9 AM
    timezone: process.env.TIMEZONE || 'Asia/Kolkata',
  },

  // User Profile (defaults, can be overridden in DB)
  defaultProfile: {
    name: 'Krishna Kant Sharma',
    experienceYears: 7,
    expectedSalaryLpa: 12,
    noticePeriodDays: 15,
    location: 'Noida',
    skills: [
      'React Native', 'Android', 'TypeScript', 'JavaScript',
      'Redux', 'Jest', 'Bluetooth', 'Camera2'
    ],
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
        years: 7,
        projects: ['Tax India AI', 'Genpedien', 'HPU / Luvas / MLSU / RTU Academic Apps']
      }
    ]
  },
};