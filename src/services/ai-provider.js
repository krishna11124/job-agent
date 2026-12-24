// AI Provider abstraction - supports Anthropic, OpenAI, and Google Gemini
// Google Gemini has a generous free tier via Google AI Studio (https://aistudio.google.com/)

let GoogleGenerativeAI;
let Anthropic;
let OpenAI;

class AIProvider {
  constructor(config) {
    this.config = config;
    this.provider = config.ai?.provider || 'gemini'; // Default to free Gemini
    this.client = null;
    this.model = null;
    this.maxTokens = 4000;
    this._initialize();
  }

  async _initialize() {
    if (this.provider === 'gemini' && this.config.ai?.gemini?.apiKey) {
      // Google Gemini - FREE tier available
      try {
        if (!GoogleGenerativeAI) {
          const module = await import('@google/generative-ai');
          GoogleGenerativeAI = module.GoogleGenerativeAI;
        }
        this.client = new GoogleGenerativeAI(this.config.ai.gemini.apiKey);
        this.model = this.client.getGenerativeModel({
          model: this.config.ai.gemini.model || 'gemini-1.5-flash',
          generationConfig: {
            maxOutputTokens: this.config.ai.gemini.maxTokens || 4096,
            temperature: 0.7,
          }
        });
        console.log('✅ Google Gemini AI provider initialized (FREE tier)');
      } catch (e) {
        console.warn('⚠️ Google Generative AI SDK not installed. Run: npm install @google/generative-ai');
      }
    } else if (this.provider === 'anthropic' && this.config.ai?.anthropic?.apiKey) {
      // Anthropic (Paid)
      try {
        if (!Anthropic) {
          const module = await import('@anthropic-ai/sdk');
          Anthropic = module.default;
        }
        this.client = new Anthropic({
          apiKey: this.config.ai.anthropic.apiKey,
        });
        this.model = this.config.ai.anthropic.model || 'claude-3-5-sonnet-20241022';
        this.maxTokens = this.config.ai.anthropic.maxTokens || 4000;
        console.log('✅ Anthropic AI provider initialized');
      } catch (e) {
        console.warn('⚠️ Anthropic SDK not installed. Run: npm install @anthropic-ai/sdk');
      }
    } else if (this.provider === 'openai' && this.config.ai?.openai?.apiKey) {
      // OpenAI (Paid)
      try {
        if (!OpenAI) {
          const module = await import('openai');
          OpenAI = module.default;
        }
        this.client = new OpenAI({
          apiKey: this.config.ai.openai.apiKey,
        });
        this.model = this.config.ai.openai.model || 'gpt-4o';
        this.maxTokens = this.config.ai.openai.maxTokens || 4000;
        console.log('✅ OpenAI AI provider initialized');
      } catch (e) {
        console.warn('⚠️ OpenAI SDK not installed. Run: npm install openai');
      }
    } else {
      console.log('ℹ️ No AI provider configured. Using template-based generation.');
    }
  }

  /**
   * Generate tailored resume for a job
   */
  async generateResume(profile, job) {
    if (!this.client) {
      return this._fallbackResume(profile, job);
    }

    const prompt = this._buildResumePrompt(profile, job);

    try {
      if (this.provider === 'gemini') {
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } else if (this.provider === 'anthropic') {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.content[0].text;
      } else if (this.provider === 'openai') {
        const response = await this.client.chat.completions.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.choices[0].message.content;
      }
    } catch (err) {
      console.error('AI resume generation failed:', err.message);
      return this._fallbackResume(profile, job);
    }
  }

  /**
   * Generate tailored cover letter for a job
   */
  async generateCoverLetter(profile, job) {
    if (!this.client) {
      return this._fallbackCoverLetter(profile, job);
    }

    const prompt = this._buildCoverLetterPrompt(profile, job);

    try {
      if (this.provider === 'gemini') {
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } else if (this.provider === 'anthropic') {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.content[0].text;
      } else if (this.provider === 'openai') {
        const response = await this.client.chat.completions.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.choices[0].message.content;
      }
    } catch (err) {
      console.error('AI cover letter generation failed:', err.message);
      return this._fallbackCoverLetter(profile, job);
    }
  }

  /**
   * Calculate job match score using AI
   */
  async calculateMatchScore(profile, job) {
    if (!this.client) {
      return this._fallbackMatchScore(profile, job);
    }

    const prompt = this._buildMatchScorePrompt(profile, job);

    try {
      if (this.provider === 'gemini') {
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return this._parseMatchScore(response.text());
      } else if (this.provider === 'anthropic') {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: 500,
          messages: [{ role: 'user', content: prompt }],
        });
        return this._parseMatchScore(response.content[0].text);
      } else if (this.provider === 'openai') {
        const response = await this.client.chat.completions.create({
          model: this.model,
          max_tokens: 500,
          messages: [{ role: 'user', content: prompt }],
        });
        return this._parseMatchScore(response.choices[0].message.content);
      }
    } catch (err) {
      console.error('AI match scoring failed:', err.message);
      return this._fallbackMatchScore(profile, job);
    }
  }

  /**
   * Generate interview preparation questions
   */
  async generateInterviewQuestions(profile, job) {
    if (!this.client) {
      return this._fallbackInterviewQuestions(profile, job);
    }

    const prompt = this._buildInterviewPrompt(profile, job);

    try {
      if (this.provider === 'gemini') {
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } else if (this.provider === 'anthropic') {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.content[0].text;
      } else if (this.provider === 'openai') {
        const response = await this.client.chat.completions.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.choices[0].message.content;
      }
    } catch (err) {
      console.error('AI interview questions failed:', err.message);
      return this._fallbackInterviewQuestions(profile, job);
    }
  }

  // ========== Prompt Builders ==========

  _buildResumePrompt(profile, job) {
    return `You are an expert resume writer. Create a tailored resume for this job application.

CANDIDATE PROFILE:
- Name: ${profile.name}
- Experience: ${profile.experience_years || profile.experienceYears} years
- Location: ${profile.location}
- Skills: ${(profile.skills || []).join(', ')}
- Projects: ${JSON.stringify(profile.projects || [])}
- Education: ${profile.education}
- Work Experience: ${JSON.stringify(profile.work_experience || profile.workExperience || [])}

JOB DETAILS:
- Title: ${job.title}
- Company: ${job.company}
- Location: ${job.location}
- Description: ${job.description}
- Required Skills: ${(job.skills_required || []).join(', ')}
- Salary Range: ${job.salary_min ? `\u20B9${job.salary_min.toLocaleString()} - \u20B9${job.salary_max?.toLocaleString()}` : 'Not specified'}

REQUIREMENTS:
1. Tailor the professional summary to highlight relevant experience for this specific role
2. Reorder skills to put the most relevant ones first
3. Emphasize projects and experience that match the job requirements
4. Keep it professional, concise, and ATS-friendly
5. Use the candidate's actual information - do not invent experience
6. Format as clean plain text with clear sections

Return ONLY the tailored resume text.`;
  }

  _buildCoverLetterPrompt(profile, job) {
    return `You are an expert cover letter writer. Create a compelling, tailored cover letter for this job application.

CANDIDATE PROFILE:
- Name: ${profile.name}
- Experience: ${profile.experience_years || profile.experienceYears} years
- Location: ${profile.location}
- Notice Period: ${profile.notice_period_days || profile.noticePeriodDays} days
- Expected Salary: ${profile.expected_salary_lpa || profile.expectedSalaryLpa} LPA
- Key Skills: ${(profile.skills || []).slice(0, 8).join(', ')}
- Notable Projects: ${(profile.projects || []).map(p => p.name).join(', ')}

JOB DETAILS:
- Title: ${job.title}
- Company: ${job.company}
- Location: ${job.location}
- Description: ${job.description}
- Required Skills: ${(job.skills_required || []).join(', ')}

REQUIREMENTS:
1. Address the hiring manager professionally
2. Express genuine interest in THIS specific role at THIS company
3. Highlight 2-3 most relevant achievements/experiences that match the job
4. Mention notice period and salary expectations naturally
5. Keep it to 3-4 paragraphs, professional but personable
6. End with a clear call to action
7. Include contact information

Return ONLY the cover letter text.`;
  }

  _buildMatchScorePrompt(profile, job) {
    return `You are an expert technical recruiter. Calculate a match score (0-100) for this candidate-job pair.

CANDIDATE PROFILE:
- Experience: ${profile.experience_years || profile.experienceYears} years
- Skills: ${(profile.skills || []).join(', ')}
- Location Preference: ${profile.location}
- Expected Salary: ${profile.expected_salary_lpa || profile.expectedSalaryLpa} LPA
- Notice Period: ${profile.notice_period_days || profile.noticePeriodDays} days

JOB DETAILS:
- Title: ${job.title}
- Company: ${job.company}
- Location: ${job.location}
- Required Skills: ${(job.skills_required || []).join(', ')}
- Salary Range: ${job.salary_min ? `\u20B9${job.salary_min.toLocaleString()} - \u20B9${job.salary_max?.toLocaleString()}` : 'Not specified'}
- Description: ${job.description}

SCORING CRITERIA:
- Skill Match (40%): How well do candidate skills match required skills?
- Experience Level (20%): Does experience match seniority?
- Location (15%): Is location compatible (same city, remote, willing to relocate)?
- Salary (15%): Does expected salary align with range?
- Notice Period (10%): Is notice period reasonable?

Return ONLY a JSON object with:
{
  "score": <0-100 integer>,
  "breakdown": {
    "skills": <0-40>,
    "experience": <0-20>,
    "location": <0-15>,
    "salary": <0-15>,
    "noticePeriod": <0-10>
  },
  "reasoning": "<2-3 sentences explaining the score>"
}`;
  }

  _buildInterviewPrompt(profile, job) {
    return `You are an expert interview coach. Generate interview preparation materials for this candidate applying to this job.

CANDIDATE PROFILE:
- Name: ${profile.name}
- Experience: ${profile.experience_years || profile.experienceYears} years
- Skills: ${(profile.skills || []).join(', ')}
- Projects: ${JSON.stringify(profile.projects || [])}

JOB DETAILS:
- Title: ${job.title}
- Company: ${job.company}
- Required Skills: ${(job.skills_required || []).join(', ')}
- Description: ${job.description}

Generate:
1. 5-7 Technical questions likely to be asked (specific to the required skills)
2. 3-4 Behavioral questions relevant to the role
3. 2-3 Questions the candidate should ask the interviewer
4. Key talking points highlighting the candidate's relevant experience

Format as clear sections with headers.`;
  }

  // ========== Fallback Methods (Template-based) ==========

  _fallbackResume(profile, job) {
    return `${profile.name}
Consultant Software Developer | React Native & React.js Specialist
${profile.phone} | ${profile.email}

PROFESSIONAL SUMMARY
Consultant Software Developer with ${profile.experience_years || profile.experienceYears}+ years of experience building scalable cross-platform mobile applications using React Native, Android (Java/Kotlin), and TypeScript. Experienced in delivering production applications to the Play Store and App Store, integrating REST APIs, third-party SDKs, and native device features (Bluetooth SDK, Camera2 API, Printer SDK, Smartwatch Integration). Strong expertise in state management (Redux, Context API, Zustand), testing (Jest, JUnit, Espresso), and CI/CD (Jenkins, Bitrise).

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

\u2022 Expedien e-Solution \u2014 ${(profile.experience_years || profile.experienceYears) - 2} years ago
  \u2022 Tax India AI & Genpedien (AI Assistants)
  \u2022 HPU / Luvas / MLSU / RTU Academic Apps (Play Store & App Store)

EDUCATION
${profile.education}`;
  }

  _fallbackCoverLetter(profile, job) {
    return `Dear Hiring Manager,

I'm excited to apply for the ${job.title} position at ${job.company}. With ${profile.experience_years || profile.experienceYears}+ years of hands-on experience building production-grade React Native applications (published on Play Store and App Store), I bring deep expertise in cross-platform mobile development, native module integration, and scalable architecture.

At Expedien e-Solution, I've led the development of multiple React Native applications including Tax India AI and academic management apps live on app stores with thousands of users.

My ${profile.notice_period_days || profile.noticePeriodDays}-day notice period and expected CTC of ${profile.expected_salary_lpa || profile.expectedSalaryLpa} LPA align with your requirements. I'd welcome the opportunity to discuss how my experience can contribute to ${job.company}.

Best regards,
${profile.name}
${profile.phone}
${profile.email}`;
  }

  _fallbackMatchScore(profile, job) {
    const userSkills = (profile.skills || []).map(s => s.toLowerCase());

    // Handle job.skills_required being either an array or JSON string
    let jobSkills = job.skills_required;
    if (typeof jobSkills === 'string') {
      try {
        jobSkills = JSON.parse(jobSkills);
      } catch (e) {
        jobSkills = [];
      }
    }
    jobSkills = (jobSkills || []).map(s => s.toLowerCase());

    if (jobSkills.length === 0) return { score: 50, breakdown: {}, reasoning: 'No required skills specified' };

    const matches = jobSkills.filter(skill => userSkills.includes(skill)).length;
    const skillScore = Math.round((matches / jobSkills.length) * 40);

    const expScore = Math.min(20, (profile.experience_years || profile.experienceYears) * 2);

    const userLocation = (profile.location || '').toLowerCase();
    const jobLocation = (job.location || '').toLowerCase();
    let locationScore = 5;
    if (userLocation && jobLocation && (jobLocation.includes(userLocation) || userLocation.includes(jobLocation) || jobLocation === 'remote')) {
      locationScore = 15;
    }

    // Parse expected salary range (format: '12-15' LPA)
    const expectedSalaryStr = profile.expected_salary_lpa || profile.expectedSalaryLpa || '0-0';
    let salaryMatch = expectedSalaryStr.toString().match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);

    // Handle "Negotiable" expected salary - set match to reasonable defaults
    if (!salaryMatch) {
      // Expected salary is not a range (e.g., "Negotiable", empty, or other text)
      salaryMatch = null;
    }
    let salaryScore = 10;
    if (job.salary_min && job.salary_max) {
      const jobMinLpa = job.salary_min / 100000;
      const jobMaxLpa = job.salary_max / 100000;
      const expectedMinLpa = salaryMatch ? parseFloat(salaryMatch[1]) : 0;
      const expectedMaxLpa = salaryMatch ? parseFloat(salaryMatch[2]) : 0;

      // Check if expected salary range overlaps with job salary range
      // Salary aligns if there's at least 20% overlap
      if (expectedMinLpa <= jobMaxLpa && expectedMaxLpa >= jobMinLpa) {
        // Good overlap - give higher score based on how well it matches
        const overlapRatio = Math.min(expectedMaxLpa, jobMaxLpa) - Math.max(expectedMinLpa, jobMinLpa);
        const rangeRatio = jobMaxLpa - jobMinLpa;
        salaryScore = Math.round(10 + (5 * overlapRatio / rangeRatio)); // 10-15
      } else if (expectedMinLpa > jobMaxLpa * 1.5 || expectedMaxLpa < jobMinLpa * 0.8) {
        // Large mismatch - lower score
        salaryScore = 5;
      } else if (salaryMatch === null) {
        // Expected salary is "Negotiable" or non-numeric - moderate score
        // This means the candidate is flexible, so give a mid-range score
        salaryScore = 8;
      }
    }

    const noticeScore = (profile.notice_period_days || profile.noticePeriodDays || 30) <= 30 ? 10 : 5;

    const totalScore = skillScore + expScore + locationScore + salaryScore + noticeScore;

    return {
      score: Math.min(100, totalScore),
      breakdown: { skills: skillScore, experience: expScore, location: locationScore, salary: salaryScore, noticePeriod: noticeScore },
      reasoning: `Skill match: ${matches}/${jobSkills.length} required skills. ${locationScore === 15 ? 'Location matches.' : 'Location may require relocation.'} Salary ${salaryScore === 15 ? 'aligns' : 'may need negotiation'}.`
    };
  }

  _fallbackInterviewQuestions(profile, job) {
    return `INTERVIEW PREPARATION FOR ${job.title} at ${job.company}

=== TECHNICAL QUESTIONS ===
1. Explain the React Native bridge and how it communicates with native modules
2. How do you handle performance optimization in React Native (FlatList, useMemo, etc.)?
3. Describe your experience with TypeScript in large-scale React Native projects
4. How do you handle state management? Compare Redux vs Context API vs Zustand
5. What's your approach to testing React Native apps (Jest, Detox, React Testing Library)?
6. Explain the difference between React Native CLI and Expo - when would you choose each?
7. How do you integrate native Android/iOS modules in React Native?

=== BEHAVIORAL QUESTIONS ===
1. Tell me about a challenging bug you fixed in a production React Native app
2. Describe a time you had to optimize app performance significantly
3. How do you handle disagreements with designers or PMs on technical implementation?
4. Walk me through your process for releasing to App Store and Play Store

=== QUESTIONS TO ASK THEM ===
1. What's the current tech stack and architecture for the mobile team?
2. How does the team handle code reviews and CI/CD for mobile?
3. What are the biggest technical challenges the mobile team is facing?

=== YOUR TALKING POINTS ===
- ${profile.experience_years || profile.experienceYears}+ years React Native experience with Play Store & App Store releases
- Native module integration (Bluetooth, Camera2, Printer SDKs)
- State management expertise: Redux, Context API, Zustand
- Testing: Jest, JUnit, Espresso, CI/CD with Jenkins/Bitrise
- Led multiple production apps at Expedien e-Solution`;
  }

  _parseMatchScore(text) {
    try {
      // Try to extract JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        // Ensure score is returned as a number for backward compatibility
        if (typeof parsed.score !== 'number') {
          parsed.score = parseInt(parsed.score) || 50;
        }
        return parsed;
      }
    } catch (e) {
      // Ignore parse errors
    }
    // Return a safe default when parsing fails
    return {
      score: 50,
      breakdown: { skills: 20, experience: 10, location: 5, salary: 10, noticePeriod: 5 },
      reasoning: 'Could not parse AI response, using default score'
    };
  }

  /**
   * Generate a recruiter message for LinkedIn or email outreach
   */
  async generateRecruiterMessage(profile, job, type = 'linkedin') {
    if (!this.client) {
      return this._fallbackRecruiterMessage(profile, job, type);
    }

    const prompt = this._buildRecruiterMessagePrompt(profile, job, type);

    try {
      if (this.provider === 'gemini') {
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } else if (this.provider === 'anthropic') {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.content[0].text;
      } else if (this.provider === 'openai') {
        const response = await this.client.chat.completions.create({
          model: this.model,
          max_tokens: this.maxTokens,
          messages: [{ role: 'user', content: prompt }],
        });
        return response.choices[0].message.content;
      }
    } catch (err) {
      console.error('AI recruiter message generation failed:', err.message);
      return this._fallbackRecruiterMessage(profile, job, type);
    }
  }

  _buildRecruiterMessagePrompt(profile, job, type) {
    const isLinkedIn = type === 'linkedin';
    return `You are an expert recruiter outreach specialist. Write a ${isLinkedIn ? 'LinkedIn InMail/Connection message' : 'professional email'} to recruiters or hiring managers.

CANDIDATE PROFILE:
- Name: ${profile.name}
- Experience: ${profile.experience_years || profile.experienceYears} years
- Key Skills: ${(profile.skills || []).join(', ').slice(0, 10)}
- Notable Projects: ${(profile.projects || []).map(p => p.name).join(', ')}

JOB DETAILS:
- Title: ${job.title}
- Company: ${job.company}
- Location: ${job.location}
- Description: ${job.description}

REQUIREMENTS:
${isLinkedIn ? '1. Keep it concise for LinkedIn InMail (200-300 words max)\n' : '1. Write a professional outreach email (200-300 words max)\n'}2. Show genuine interest in joining ${job.company} as a ${job.title}
3. Briefly highlight 2-3 relevant skills/experiences matching the job
4. Include a clear call to action (request a conversation, send portfolio, etc.)
5. Keep tone professional but personable
6. End with contact information

Return ONLY the message text.`;
  }

  _fallbackRecruiterMessage(profile, job, type) {
    const isLinkedIn = type === 'linkedin';
    return `${isLinkedIn ? 'Hi ' : 'Dear Hiring Manager,\n\n' }I'm reaching out regarding the ${job.title} opportunity at ${job.company}.\n\nWith ${profile.experience_years || profile.experienceYears}+ years of experience in React Native and cross-platform mobile development (including apps on Play Store and App Store), I believe I'd be a strong fit for this role.\n\nKey highlights:\n• Expertise in ${ (profile.skills || []).slice(0, 3).join(', ') }\n• Experience with production mobile apps at Expedien e-Solution and Valuecoder\n• Available to discuss opportunities\n\n${isLinkedIn ? '' : 'Please find my resume and cover letter attached for your review.\n'}I'd welcome the opportunity to discuss how my experience can contribute to ${job.company}.\n\nBest regards,\n${profile.name}\n${profile.email} | ${profile.phone}`;
  }
}

export { AIProvider };
export default AIProvider;