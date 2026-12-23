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
  // Personal Information
  personalInfo: {
    name: 'Krishna Kant Sharma',
    professionalTitle: 'Consultant Software Developer | React Native & React.js Specialist',
    email: 'KrishnaSharmabca@gmail.com',
    phone: '+91-7464831696',
    location: 'Noida, India',
    linkedin: 'https://www.linkedin.com/in/krishna-sharna-27338b95/',
    portfolio: 'https://krishnasharmaportfolio.netlify.app/'
  },

  // Professional Summary
  professionalSummary: 'Consultant Software Developer with 7 years of experience building scalable web and cross-platform mobile applications using React Native, React.js, TypeScript, and Android (Java/Kotlin). Experienced in delivering production applications to the Play Store and App Store, integrating REST APIs, third-party SDKs, and native device features. Experienced in GitHub, state management, Android development, device integration, security, testing, and basic CI/CD workflows.',

  // Experience & Compensation
  experience: {
    totalYears: 7,
    relevantYears: 7,
    displayYears: 7
  },
  compensation: {
    currentCtcLpa: 8,
    expectedCtcLpa: '15-12',
    noticePeriodDays: 15,
    noticePeriodText: '15 days/Immediately'
  },

  // Job Preferences
  jobPreferences: {
    preferredRoles: [
      'React Native Developer',
      'React Native Lead Developer',
      'React.js Developer',
      'Mobile Application Developer',
      'Android Developer',
      'iOS Developer',
      'Consultant Software Developer'
    ],
    preferredLocations: ['Noida', 'Delhi NCR', 'Remote', 'Hybrid'],
    employmentPreferences: ['Full-time', 'Freelance'],
    excludeEmploymentTypes: ['Contract-to-Hire (C2H)'],
    currentCompany: 'Expedien e-Solution',
    currentDesignation: 'Consultant Software Developer',
    currentEmployment: 'January 2024 – Present'
  },

  // Technical Skills
  skills: {
    languagesAndFrameworks: [
      'React Native', 'Expo', 'React.js', 'Next.js', 'TypeScript', 'JavaScript',
      'Node.js', 'Java', 'Kotlin', 'Android', 'Angular', 'HTML', 'CSS'
    ],
    stateManagement: ['Redux', 'Context API', 'Zustand'],
    apisAndIntegration: ['REST APIs', 'Axios', 'Fetch', 'Third-Party SDKs', 'Native Modules'],
    deviceIntegration: ['Bluetooth SDK', 'Camera2 API', 'Printer SDK', 'Smartwatch Integration'],
    security: ['OAuth', 'JWT', 'RBAC'],
    testing: ['Jest', 'React Testing Library', 'JUnit', 'Espresso'],
    ciCdAndTools: ['Jenkins', 'Bitrise', 'Git', 'GitHub', 'Bitbucket', 'Jira', 'Trello', 'ClickUp', 'SVN'],
    ides: ['VS Code', 'Sublime Text', 'IntelliJ IDEA', 'Android Studio'],
    methodology: ['Agile', 'Scrum']
  },

  // Work Experience
  workExperience: [
    {
      company: 'Expedien e-Solution',
      location: 'Noida',
      designation: 'Consultant Software Developer',
      duration: 'January 2024 – Present',
      description: 'Building scalable web and cross-platform mobile applications using React Native, React.js, TypeScript. Delivering production applications to Play Store and App Store. Integrating REST APIs, third-party SDKs, and native device features.',
      projects: ['Tax India AI', 'Genpedien', 'HPU Employee/Student', 'Luvas Employee/Student', 'MLSU Employee/Student', 'RTU Employee/Student'],
      technologies: ['React Native', 'React.js', 'TypeScript', 'Zustand', 'Chakra UI', 'Tailwind CSS']
    },
    {
      company: 'Valuecoder Service LLP',
      location: 'Noida',
      designation: 'Software Developer – L2',
      duration: 'January 2022 – December 2023',
      description: 'Developed React Native applications for various clients. Worked on portfolio tracking, streaming, therapy communication, and gaming companion applications.',
      projects: ['M-Profit', 'Live Stage (Web/Mobile)', 'TheraChat (Client, Counsellor)', 'Cosmic Byte'],
      technologies: ['React Native', 'TypeScript', 'JavaScript', 'Jest', 'RTMP', 'HLS']
    },
    {
      company: 'Uxdlab Software',
      location: 'Noida',
      designation: 'Android & React-Native Developer',
      duration: 'January 2020 – December 2021',
      description: 'Built Android and React Native applications including dating and social media apps with chat, voice, and video calling features.',
      projects: ['Filipina Luv', 'Flap Chat'],
      technologies: ['React Native', 'TypeScript', 'Android', 'XML', 'Java']
    }
  ],

  // Projects (all 13 projects)
  projects: [
    // Expedien e-Solution
    {
      name: 'Tax India AI',
      company: 'Expedien e-Solution',
      description: 'AI-powered GST notice reply system.',
      technologies: ['React.js', 'TypeScript', 'HTML', 'Tailwind CSS'],
      url: null
    },
    {
      name: 'Genpedien',
      company: 'Expedien e-Solution',
      description: 'Enterprise-grade on-premise AI assistant.',
      technologies: ['React.js', 'TypeScript', 'Zustand', 'Chakra UI'],
      url: null
    },
    {
      name: 'HPU Employee/Student',
      company: 'Expedien e-Solution',
      description: 'Academic management application.',
      technologies: ['React Native', 'TypeScript'],
      url: null
    },
    {
      name: 'Luvas Employee/Student',
      company: 'Expedien e-Solution',
      description: 'Academic management application.',
      technologies: ['React Native', 'TypeScript'],
      url: null
    },
    {
      name: 'MLSU Employee/Student',
      company: 'Expedien e-Solution',
      description: 'Academic management application.',
      technologies: ['React Native', 'TypeScript'],
      url: null
    },
    {
      name: 'RTU Employee/Student',
      company: 'Expedien e-Solution',
      description: 'Academic management application.',
      technologies: ['React Native', 'TypeScript'],
      url: null
    },
    // Valuecoder Service LLP
    {
      name: 'M-Profit',
      company: 'Valuecoder Service LLP',
      description: 'Portfolio tracking application for stocks, mutual funds, bonds, NPS, PPF, and more.',
      technologies: ['React Native', 'TypeScript', 'Jest'],
      url: null
    },
    {
      name: 'Live Stage (Web/Mobile)',
      company: 'Valuecoder Service LLP',
      description: 'Streaming application supporting RTMP and HLS.',
      technologies: ['React Native', 'JavaScript'],
      url: null
    },
    {
      name: 'TheraChat (Client, Counsellor)',
      company: 'Valuecoder Service LLP',
      description: 'Therapy-based communication application.',
      technologies: ['React Native', 'JavaScript', 'Jest'],
      url: null
    },
    {
      name: 'Cosmic Byte',
      company: 'Valuecoder Service LLP',
      description: 'Gaming headphone companion application.',
      technologies: ['React Native', 'JavaScript'],
      url: null
    },
    // Uxdlab Software
    {
      name: 'Filipina Luv',
      company: 'Uxdlab Software',
      description: 'International dating application.',
      technologies: ['React Native', 'TypeScript'],
      url: null
    },
    {
      name: 'Flap Chat',
      company: 'Uxdlab Software',
      description: 'Social media application supporting chat, voice, and video calling.',
      technologies: ['Android', 'XML'],
      url: null
    },
    // Personal Project
    {
      name: 'Corekit',
      company: 'Personal Project',
      description: 'Local service professional discovery and booking application.',
      technologies: ['React Native', 'JavaScript', 'Socket.io'],
      url: null
    }
  ],

  // Education
  education: [
    {
      degree: 'Bachelor of Computer Applications (BCA)',
      institution: 'D.B.R.A.U University, Agra',
      year: 'December 2014',
      details: ''
    }
  ],

  // Social Links
  socialLinks: {
    linkedin: 'https://www.linkedin.com/in/krishna-sharna-27338b95/',
    portfolio: 'https://krishnasharmaportfolio.netlify.app/'
  },

  // Backward compatibility fields (for existing code)
  name: 'Krishna Kant Sharma',
  experienceYears: 7,
  relevantExperienceYears: 7,
  currentCtcLpa: 8,
  expectedSalaryLpa: '15-12',
  noticePeriodDays: 15,
  location: 'Noida, India',
  skills: [
    'React Native', 'Expo', 'React.js', 'Next.js', 'TypeScript', 'JavaScript',
    'Node.js', 'Java', 'Kotlin', 'Android', 'Angular', 'HTML', 'CSS',
    'Redux', 'Context API', 'Zustand',
    'REST APIs', 'Axios', 'Fetch', 'Third-Party SDKs', 'Native Modules',
    'Bluetooth SDK', 'Camera2 API', 'Printer SDK', 'Smartwatch Integration',
    'OAuth', 'JWT', 'RBAC',
    'Jest', 'React Testing Library', 'JUnit', 'Espresso',
    'Jenkins', 'Bitrise', 'Git', 'GitHub', 'Bitbucket', 'Jira', 'Trello', 'ClickUp', 'SVN',
    'VS Code', 'Sublime Text', 'IntelliJ IDEA', 'Android Studio',
    'Agile', 'Scrum'
  ],
  preferredRoles: [
    'React Native Developer',
    'React Native Lead Developer',
    'React.js Developer',
    'Mobile Application Developer',
    'Android Developer',
    'iOS Developer',
    'Consultant Software Developer'
  ],
  employmentPreferences: ['Full-time', 'Freelance'],
  excludeEmploymentTypes: ['Contract-to-Hire (C2H)'],
  projects: [
    { name: 'Tax India AI', tech: ['React.js', 'TypeScript', 'HTML', 'Tailwind CSS'] },
    { name: 'Genpedien', tech: ['React.js', 'TypeScript', 'Zustand', 'Chakra UI'] },
    { name: 'HPU Employee/Student', tech: ['React Native', 'TypeScript'] },
    { name: 'Luvas Employee/Student', tech: ['React Native', 'TypeScript'] },
    { name: 'MLSU Employee/Student', tech: ['React Native', 'TypeScript'] },
    { name: 'RTU Employee/Student', tech: ['React Native', 'TypeScript'] },
    { name: 'M-Profit', tech: ['React Native', 'TypeScript', 'Jest'] },
    { name: 'Live Stage (Web/Mobile)', tech: ['React Native', 'JavaScript'] },
    { name: 'TheraChat (Client, Counsellor)', tech: ['React Native', 'JavaScript', 'Jest'] },
    { name: 'Cosmic Byte', tech: ['React Native', 'JavaScript'] },
    { name: 'Filipina Luv', tech: ['React Native', 'TypeScript'] },
    { name: 'Flap Chat', tech: ['Android', 'XML'] },
    { name: 'Corekit', tech: ['React Native', 'JavaScript', 'Socket.io'] }
  ],
  email: 'KrishnaSharmabca@gmail.com',
  phone: '+91-7464831696',
  education: 'Bachelor of Computer Applications (BCA) — D.B.R.A.U University, Agra — 2014',
  workExperience: [
    {
      company: 'Expedien e-Solution',
      role: 'Consultant Software Developer',
      years: 7,
      projects: ['Tax India AI', 'Genpedien', 'HPU Employee/Student', 'Luvas Employee/Student', 'MLSU Employee/Student', 'RTU Employee/Student']
    },
    {
      company: 'Valuecoder Service LLP',
      role: 'Software Developer – L2',
      years: 2,
      projects: ['M-Profit', 'Live Stage (Web/Mobile)', 'TheraChat (Client, Counsellor)', 'Cosmic Byte']
    },
    {
      company: 'Uxdlab Software',
      role: 'Android & React-Native Developer',
      years: 2,
      projects: ['Filipina Luv', 'Flap Chat']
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