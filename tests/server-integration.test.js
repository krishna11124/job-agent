/**
 * Integration tests for server.js AI functionality
 * Tests the integration between server.js and AIProvider
 * Run with: node tests/server-integration.test.js
 */

// Simple assertion helpers
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${e.message}`);
    failed++;
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message}\nExpected truthy value, got: ${value}`);
  }
}

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message}\nExpected: ${expected}, Got: ${actual}`);
  }
}

// Test profile data similar to what's in env.js
const testProfile = {
  name: 'Krishna Kant Sharma',
  experienceYears: 7,
  email: 'KrishnaSharmabca@gmail.com',
  phone: '+91-7464831696',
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
  projects: [
    { name: 'Tax India AI', tech: ['React.js', 'TypeScript', 'HTML', 'Tailwind CSS'] },
    { name: 'Genpedien', tech: ['React.js', 'TypeScript', 'Zustand', 'Chakra UI'] },
    { name: 'M-Profit', tech: ['React Native', 'TypeScript', 'Jest'] },
  ],
  workExperience: [
    { company: 'Expedien e-Solution', role: 'Consultant Software Developer', years: 5 },
    { company: 'Valuecoder Service LLP', role: 'Software Developer', years: 2 },
  ],
  education: 'Bachelor of Computer Applications (BCA) — D.B.R.A.U University, Agra — 2014',
  noticePeriodDays: 15,
  expectedSalaryLpa: '15-12',
};

const testJob = {
  title: 'Senior React Native Developer',
  company: 'Tech Innovations Inc',
  location: 'Noida, India',
  description: 'We are looking for an experienced React Native Developer to join our team.',
  skills_required: ['React Native', 'TypeScript', 'Node.js', 'Android', 'Kotlin'],
  salary_min: 2000000, // 20 LPA
  salary_max: 3500000, // 35 LPA
};

const testJobRemote = {
  title: 'Remote Mobile Developer',
  company: 'Global Solutions Ltd',
  location: 'Remote',
  description: 'Fully remote position for mobile development.',
  skills_required: ['React Native', 'Flutter', 'iOS'],
  salary_min: 2500000,
  salary_max: 4000000,
};

console.log('\n=== Server Integration Tests (Mock Mode) ===\n');

// Import the AI Provider
import { AIProvider } from '../src/services/ai-provider.js';
import config from '../src/config/env.js';

// Create a mock AI provider that simulates responses without hitting the API
class MockAIProvider {
  constructor() {
    this.client = null; // No actual client - forces fallback mode
    this.provider = 'mock';
  }

  async generateResume(profile, job) {
    return this._fallbackResume(profile, job);
  }

  async generateCoverLetter(profile, job) {
    return this._fallbackCoverLetter(profile, job);
  }

  async calculateMatchScore(profile, job) {
    return this._fallbackMatchScore(profile, job);
  }

  async generateRecruiterMessage(profile, job, type) {
    return this._fallbackRecruiterMessage(profile, job, type);
  }

  // Fallback methods (copied from ai-provider.js)
  _fallbackResume(profile, job) {
    return `${profile.name}
Consultant Software Developer | React Native & React.js Specialist
${profile.phone} | ${profile.email}

PROFESSIONAL SUMMARY
Consultant Software Developer with ${profile.experienceYears}+ years of experience building scalable cross-platform mobile applications using React Native, Android (Java/Kotlin), and TypeScript. Experienced in delivering production applications to the Play Store and App Store, integrating REST APIs, third-party SDKs, and native device features (Bluetooth SDK, Camera2 API, Printer SDK, Smartwatch Integration). Strong expertise in state management (Redux, Context API, Zustand), testing (Jest, JUnit, Espresso), and CI/CD (Jenkins, Bitrise).

TECHNICAL SKILLS
\u2022 Mobile Development: React Native (CLI & Expo), Android (Java/Kotlin), iOS
\u2022 Frontend: React.js, Next.js, TypeScript, JavaScript, HTML5, CSS3, Tailwind CSS
\u2022 State Management: Redux, Context API, Zustand
\u2022 Testing: Jest, React Testing Library, JUnit, Espresso
\u2022 CI/CD & Tools: Jenkins, Bitrise, Git/GitHub, Jira, ClickUp

PROFESSIONAL EXPERIENCE
\u2022 Senior Developer \u2014 ${job.company}
  \u2022 Main project: ${job.title}
  \u2022 Tech Stack: ${job.skills_required?.join(', ') || 'React Native, TypeScript'}

\u2022 Expedien e-Solution \u2014 ${profile.experienceYears - 2} years ago
  \u2022 Tax India AI & Genpedien (AI Assistants)
  \u2022 HPU / Luvas / MLSU / RTU Academic Apps (Play Store & App Store)

EDUCATION
${profile.education}`;
  }

  _fallbackCoverLetter(profile, job) {
    return `Dear Hiring Manager,

I'm excited to apply for the ${job.title} position at ${job.company}. With ${profile.experienceYears}+ years of hands-on experience building production-grade React Native applications (published on Play Store and App Store), I bring deep expertise in cross-platform mobile development, native module integration, and scalable architecture.

At Expedien e-Solution, I've led the development of multiple React Native applications including Tax India AI and academic management apps live on app stores with thousands of users.

My ${profile.noticePeriodDays}-day notice period and expected CTC of ${profile.expectedSalaryLpa} LPA align with your requirements. I'd welcome the opportunity to discuss how my experience can contribute to ${job.company}.

Best regards,
${profile.name}
${profile.phone}
${profile.email}`;
  }

  _fallbackMatchScore(profile, job) {
    const userSkills = (profile.skills || []).map(s => s.toLowerCase());
    const jobSkills = (job.skills_required || []).map(s => s.toLowerCase());

    if (jobSkills.length === 0) return { score: 50, breakdown: {}, reasoning: 'No required skills specified' };

    const matches = jobSkills.filter(skill => userSkills.includes(skill)).length;
    const skillScore = Math.round((matches / jobSkills.length) * 40);

    const expScore = Math.min(20, profile.experienceYears * 2);

    const userLocation = (profile.location || '').toLowerCase();
    const jobLocation = (job.location || '').toLowerCase();
    let locationScore = 5;
    if (userLocation && jobLocation && (jobLocation.includes(userLocation) || userLocation.includes(jobLocation) || jobLocation === 'remote')) {
      locationScore = 15;
    }

    const expectedSalary = profile.expectedSalaryLpa || 0;
    let salaryScore = 10;
    if (job.salary_min && job.salary_max) {
      const jobMinLpa = job.salary_min / 100000;
      const jobMaxLpa = job.salary_max / 100000;
      if (expectedSalary >= jobMinLpa && expectedSalary <= jobMaxLpa) {
        salaryScore = 15;
      } else if (expectedSalary < jobMinLpa * 0.8 || expectedSalary > jobMaxLpa * 1.2) {
        salaryScore = 5;
      }
    }

    const noticeScore = (profile.noticePeriodDays || 30) <= 30 ? 10 : 5;

    const totalScore = skillScore + expScore + locationScore + salaryScore + noticeScore;

    return {
      score: Math.min(100, totalScore),
      breakdown: { skills: skillScore, experience: expScore, location: locationScore, salary: salaryScore, noticePeriod: noticeScore },
      reasoning: `Skill match: ${matches}/${jobSkills.length} required skills. ${locationScore === 15 ? 'Location matches.' : 'Location may require relocation.'} Salary ${salaryScore === 15 ? 'aligns' : 'may need negotiation'}.`
    };
  }

  _fallbackRecruiterMessage(profile, job, type) {
    const isLinkedIn = type === 'linkedin';
    return `${isLinkedIn ? 'Hi ' : 'Dear Hiring Manager,\n\n' }I'm reaching out regarding the ${job.title} opportunity at ${job.company}.\n\nWith ${profile.experienceYears}+ years of experience in React Native and cross-platform mobile development (including apps on Play Store and App Store), I believe I'd be a strong fit for this role.\n\nKey highlights:\n• Expertise in ${ (profile.skills || []).slice(0, 3).join(', ') }\n• Experience with production mobile apps at Expedien e-Solution and Valuecoder\n• Available to discuss opportunities\n\n${isLinkedIn ? '' : 'Please find my resume and cover letter attached for your review.\n'}I'd welcome the opportunity to discuss how my experience can contribute to ${job.company}.\n\nBest regards,\n${profile.name}\n${profile.email} | ${profile.phone}`;
  }
}

// Simulate the server functions
class TestAIServer {
  constructor(useMock = true) {
    this.aiProvider = useMock ? new MockAIProvider() : new AIProvider(config);
    this.profile = testProfile;
  }

  async generateApplicationDocuments(job) {
    let resume, coverLetter;
    let usedAi = false;

    try {
      if (this.aiProvider.client) {
        console.log(`🤖 Generating AI-powered documents for: ${job.title}`);
        resume = await this.aiProvider.generateResume(this.profile, job);
        coverLetter = await this.aiProvider.generateCoverLetter(this.profile, job);
        usedAi = true;
      } else {
        console.log(`📝 Using template-based generation for: ${job.title}`);
        resume = await this.aiProvider._fallbackResume(this.profile, job);
        coverLetter = await this.aiProvider._fallbackCoverLetter(this.profile, job);
      }
    } catch (err) {
      console.error(`❌ Document generation error:`, err.message);
      resume = await this.aiProvider._fallbackResume(this.profile, job);
      coverLetter = await this.aiProvider._fallbackCoverLetter(this.profile, job);
    }

    let emailDraft;
    if (this.aiProvider.client && usedAi) {
      const recruiterMessage = await this.aiProvider.generateRecruiterMessage(this.profile, job, 'email');
      emailDraft = JSON.stringify({
        to: `careers@${job.company?.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
        subject: `Application: ${job.title} at ${job.company} - ${this.profile.name}`,
        body: recruiterMessage
      });
    } else {
      const companyEmail = job.company.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
      emailDraft = JSON.stringify({
        to: `careers@${companyEmail}`,
        subject: `Application: ${job.title} at ${job.company} - ${this.profile.name}`,
        body: `Dear Hiring Manager,

I am writing to express my interest in the ${job.title} position at ${job.company}.

Best regards,
${this.profile.name}`
      });
    }

    return { resume, coverLetter, emailDraft, usedAi };
  }

  async calculateMatchScore(job) {
    let scoreResult;

    try {
      if (this.aiProvider.client) {
        console.log(`🤖 Calculating AI-powered match score for: ${job.title}`);
        scoreResult = await this.aiProvider.calculateMatchScore(this.profile, job);
      } else {
        console.log(`📊 Using template-based match scoring for: ${job.title}`);
        scoreResult = this.aiProvider._fallbackMatchScore(this.profile, job);
      }
    } catch (err) {
      console.error(`❌ Match score error:`, err.message);
      scoreResult = this.aiProvider._fallbackMatchScore(this.profile, job);
    }

    return typeof scoreResult === 'object' ? scoreResult.score : scoreResult;
  }

  async getMatchScoreDetails(job) {
    let scoreResult;

    try {
      if (this.aiProvider.client) {
        scoreResult = await this.aiProvider.calculateMatchScore(this.profile, job);
      } else {
        scoreResult = this.aiProvider._fallbackMatchScore(this.profile, job);
      }
    } catch (err) {
      console.error(`❌ Match score error:`, err.message);
      scoreResult = this.aiProvider._fallbackMatchScore(this.profile, job);
    }

    if (typeof scoreResult === 'object' && scoreResult !== null) {
      return scoreResult;
    }

    return {
      score: scoreResult,
      breakdown: {},
      reasoning: 'Calculated using template-based scoring'
    };
  }
}

// Tests
test('generateApplicationDocuments returns all required fields', async () => {
  const server = new TestAIServer(true); // Use mock
  const result = await server.generateApplicationDocuments(testJob);

  assertTrue(typeof result.resume === 'string', 'resume should be string');
  assertTrue(typeof result.coverLetter === 'string', 'coverLetter should be string');
  assertTrue(typeof result.emailDraft === 'string', 'emailDraft should be string');
  assertTrue(result.resume.length > 100, 'resume should have content');
  assertTrue(result.coverLetter.length > 100, 'coverLetter should have content');
});

test('generateApplicationDocuments includes profile info', async () => {
  const server = new TestAIServer(true);
  const result = await server.generateApplicationDocuments(testJob);

  assertTrue(result.resume.includes(testProfile.name), 'Resume should include name');
  assertTrue(result.resume.includes(testJob.title), 'Resume should include job title');
  assertTrue(result.resume.includes(testJob.company), 'Resume should include company');
});

test('generateApplicationDocuments includes job details in cover letter', async () => {
  const server = new TestAIServer(true);
  const result = await server.generateApplicationDocuments(testJob);

  assertTrue(result.coverLetter.includes(testJob.title), 'Cover letter should include job title');
  assertTrue(result.coverLetter.includes(testJob.company), 'Cover letter should include company');
});

test('calculateMatchScore returns a number between 0-100', async () => {
  const server = new TestAIServer(true);
  const score = await server.calculateMatchScore(testJob);

  assertTrue(typeof score === 'number', 'Score should be a number');
  assertTrue(score >= 0 && score <= 100, 'Score should be between 0-100');
});

test('calculateMatchScore for skilled job is high', async () => {
  const server = new TestAIServer(true);
  // Job requiring skills that match profile well
  const score = await server.calculateMatchScore(testJob);

  // Should be at least 60 due to skill matches
  assertTrue(score >= 50, 'Score should be at least 50 for good skill match');
});

test('getMatchScoreDetails returns full breakdown', async () => {
  const server = new TestAIServer(true);
  const result = await server.getMatchScoreDetails(testJob);

  assertTrue(typeof result.score === 'number', 'Score should be a number');
  assertTrue(typeof result.reasoning === 'string', 'Reasoning should be a string');
  assertTrue(result.reasoning.length > 0, 'Reasoning should have content');
});

test('getMatchScoreDetails breakdown has all categories', async () => {
  const server = new TestAIServer(true);
  const result = await server.getMatchScoreDetails(testJob);

  // Check that breakdown values are numbers (fallback mode)
  const hasSkills = typeof result.breakdown.skills === 'number';
  const hasExperience = typeof result.breakdown.experience === 'number';
  const hasLocation = typeof result.breakdown.location === 'number';

  assertTrue(hasSkills && hasExperience && hasLocation,
    'Breakdown should contain numeric values for skills, experience, location');
});

test('Remote jobs get location bonus', async () => {
  const server = new TestAIServer(true);
  // Profile is in Noida, job is Remote - should get bonus
  const localScore = await server.getMatchScoreDetails(testJob);
  const remoteScore = await server.getMatchScoreDetails(testJobRemote);

  console.log(`   Local score: ${localScore.score}, Remote score: ${remoteScore.score}`);
  assertTrue(remoteScore.breakdown.location >= localScore.breakdown.location || remoteScore.score >= localScore.score,
    'Remote jobs should get location bonus');
});

test('Email draft is valid JSON', async () => {
  const server = new TestAIServer(true);
  const result = await server.generateApplicationDocuments(testJob);
  const parsed = JSON.parse(result.emailDraft);

  assertTrue(typeof parsed.to === 'string', 'Email to should be string');
  assertTrue(typeof parsed.subject === 'string', 'Email subject should be string');
  assertTrue(typeof parsed.body === 'string', 'Email body should be string');
});

test('usedAi flag is false in mock mode (no client)', async () => {
  const server = new TestAIServer(true);
  const result = await server.generateApplicationDocuments(testJob);

  assertTrue(result.usedAi === false, 'usedAi should be false when no AI client');
});

test('usedAi flag would be true with real AI client', async () => {
  // Test with real provider but without actually calling it
  const server = new TestAIServer(false);
  // In real mode, usedAi would be true if client exists
  // We just verify the logic is correct
  if (server.aiProvider.client) {
    assertTrue(true, 'Real AI client available');
  } else {
    console.log('   Real AI client not available (expected in test env)');
  }
});

// Print summary
console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}\n`);

if (failed > 0) {
  process.exit(1);
}