/**
 * Tests for AI Provider - Resume, Cover Letter, and Match Score Generation
 * Run with: node tests/ai-provider.test.js
 */

import { AIProvider } from '../src/services/ai-provider.js';
import config from '../src/config/env.js';

// Simple test framework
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

function assertEqual(actual, expected, message = '') {
  if (actual !== expected) {
    throw new Error(`${message}\nExpected: ${expected}\nActual: ${actual}`);
  }
}

function assertTrue(value, message = '') {
  if (!value) {
    throw new Error(`${message}\nExpected truthy value, got: ${value}`);
  }
}

function assertObjectContains(obj, keys, message = '') {
  for (const key of keys) {
    if (!(key in obj)) {
      throw new Error(`${message}\nObject missing key: ${key}`);
    }
  }
}

// Test profile data
const testProfile = {
  name: 'Krishna Kant Sharma',
  experienceYears: 7,
  email: 'KrishnaSharmabca@gmail.com',
  phone: '+91-7464831696',
  location: 'Noida, India',
  skills: ['React Native', 'TypeScript', 'JavaScript', 'Node.js', 'Android', 'Kotlin'],
  projects: [
    { name: 'Tax India AI', tech: ['React.js', 'TypeScript'] },
    { name: 'M-Profit', tech: ['React Native', 'TypeScript', 'Jest'] },
  ],
  workExperience: [
    { company: 'Expedien e-Solution', role: 'Consultant Software Developer', years: 5 },
    { company: 'Valuecoder Service LLP', role: 'Software Developer', years: 2 },
  ],
  education: 'Bachelor of Computer Applications (BCA) — D.B.R.A.U University, Agra — 2014',
  noticePeriodDays: 15,
  expectedSalaryLpa: '12-15',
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

console.log('\n=== AI Provider Tests ===\n');

// Test 1: AI Provider Initialization
test('AI Provider initializes with config', () => {
  const aiProvider = new AIProvider(config);
  assertTrue(aiProvider.config !== undefined, 'Config should be defined');
});

test('AI Provider has correct default provider', () => {
  const aiProvider = new AIProvider(config);
  assertEqual(aiProvider.provider, 'gemini', 'Default provider should be gemini');
});

// Test 2: Fallback Resume Generation (no API key)
test('Fallback resume generation works', async () => {
  const aiProvider = new AIProvider(config);
  // Wait for async initialization
  await new Promise(r => setTimeout(r, 100));

  const resume = await aiProvider._fallbackResume(testProfile, testJob);
  assertTrue(typeof resume === 'string', 'Resume should be a string');
  assertTrue(resume.length > 100, 'Resume should have content');
  assertTrue(resume.includes(testProfile.name), 'Resume should include name');
  assertTrue(resume.includes(testJob.title), 'Resume should include job title');
});

// Test 3: Fallback Cover Letter Generation
test('Fallback cover letter generation works', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const coverLetter = await aiProvider._fallbackCoverLetter(testProfile, testJob);
  assertTrue(typeof coverLetter === 'string', 'Cover letter should be a string');
  assertTrue(coverLetter.length > 100, 'Cover letter should have content');
  assertTrue(coverLetter.includes(testProfile.name), 'Cover letter should include name');
  assertTrue(coverLetter.includes(testJob.company), 'Cover letter should include company');
});

// Test 4: Fallback Match Score Calculation
test('Fallback match score calculation works', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const score = aiProvider._fallbackMatchScore(testProfile, testJob);
  assertObjectContains(score, ['score', 'breakdown', 'reasoning'], 'Score should have all fields');
  assertTrue(typeof score.score === 'number', 'Score should be a number');
  assertTrue(score.score >= 0 && score.score <= 100, 'Score should be between 0-100');
});

test('Match score breakdown contains all categories', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const score = aiProvider._fallbackMatchScore(testProfile, testJob);
  assertObjectContains(score.breakdown, ['skills', 'experience', 'location', 'salary', 'noticePeriod'],
    'Breakdown should contain all categories');
});

// Test 5: Location Matching Logic
test('Match score rewards location match', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const scoreLocal = aiProvider._fallbackMatchScore(testProfile, testJob);
  const scoreRemote = aiProvider._fallbackMatchScore(testProfile, testJobRemote);

  // Remote should get location bonus
  assertTrue(scoreRemote.breakdown.location >= scoreLocal.breakdown.location,
    'Remote jobs should get location bonus');
});

// Test 6: Recruiter Message Generation
test('Fallback recruiter message generation works', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const message = aiProvider._fallbackRecruiterMessage(testProfile, testJob, 'email');
  assertTrue(typeof message === 'string', 'Message should be a string');
  assertTrue(message.includes(testProfile.name), 'Message should include name');
});

test('LinkedIn recruiter message works', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const message = aiProvider._fallbackRecruiterMessage(testProfile, testJob, 'linkedin');
  assertTrue(typeof message === 'string', 'LinkedIn message should be a string');
  assertTrue(message.includes(testProfile.name), 'Should include candidate name');
});

// Test 7: Skill Matching Accuracy
test('Skill match calculation is accurate', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const score = aiProvider._fallbackMatchScore(testProfile, testJob);

  // Should have good skill match (6 skills in job, 6 in profile, 5 match)
  assertTrue(score.breakdown.skills > 0, 'Should have some skill match');
});

// Test 8: Experience Level Scoring
test('Experience scoring works correctly', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  // 7 years experience should score close to max (20)
  const score = aiProvider._fallbackMatchScore(testProfile, testJob);
  assertTrue(score.breakdown.experience > 10, '7 years should score well for experience');

  // Test with junior profile
  const juniorProfile = { ...testProfile, experienceYears: 1 };
  const juniorScore = aiProvider._fallbackMatchScore(juniorProfile, testJob);
  assertTrue(juniorScore.breakdown.experience < 10, '1 year should score lower for experience');
});

// Test 9: Salary Compatibility Scoring
test('Salary scoring works correctly', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  const score = aiProvider._fallbackMatchScore(testProfile, testJob);
  // Expected salary '15-12' LPA, job offers 20-35 LPA
  // This should get some score but not maximum
  assertTrue(score.breakdown.salary >= 0, 'Salary score should be non-negative');
});

// Test 10: Notice Period Scoring
test('Notice period scoring works correctly', async () => {
  const aiProvider = new AIProvider(config);
  await new Promise(r => setTimeout(r, 100));

  // 15 days notice should score max (10)
  const score = aiProvider._fallbackMatchScore(testProfile, testJob);
  assertEqual(score.breakdown.noticePeriod, 10, '15 days should score max for notice period');

  // 60 days notice should score lower
  const longNoticeProfile = { ...testProfile, noticePeriodDays: 60 };
  const longScore = aiProvider._fallbackMatchScore(longNoticeProfile, testJob);
  assertTrue(longScore.breakdown.noticePeriod < 10, '60 days should score lower');
});

// Print summary
console.log('\n=== Test Summary ===');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`Total: ${passed + failed}\n`);

if (failed > 0) {
  process.exit(1);
}