import { RSSFeedService } from './rss-feeds.js';
import { database } from '../db/init.js';
import config from '../config/env.js';
import axios from 'axios';
import https from 'https';

class JobDiscoveryService {
  constructor() {
    this.rssService = new RSSFeedService();
    // Free ATS (Applicant Tracking System) feeds - no API keys needed!
    // Companies using Lever, Greenhouse, Ashby, etc. expose public JSON feeds
    this.atsConfigs = {
      lever: (company) => `https://api.lever.co/v0/postings/${company}?mode=json`,
      greenhouse: (company) => `https://boards-api.greenhouse.io/v1/boards/${company}/jobs`,
      ashby: (company) => `https://jobs.ashbyhq.com/api/non-user-graphql?op=JobBoard&company=${company}`,
      workable: (company) => `https://apply.workable.com/api/v3/accounts/${company}/jobs`,
      breeze: (company) => `https://${company}.breezy.hr/positions.json`,
    };
  }

  /**
   * Extract skills from job description (shared with RSS service)
   */
  _extractSkills(description) {
    const commonSkills = [
      'react native', 'react', 'typescript', 'javascript', 'android', 'kotlin', 'java',
      'swift', 'ios', 'flutter', 'dart', 'redux', 'context api', 'zustand', 'mobx',
      'jest', 'testing library', 'espresso', 'junit', 'ci/cd', 'jenkins', 'bitrise',
      'git', 'github', 'gitlab', 'rest api', 'graphql', 'firebase', 'aws', 'gcp',
      'bluetooth', 'camera2', 'printer sdk', 'smartwatch', 'wear os',
      'node.js', 'express', 'next.js', 'tailwind', 'html', 'css', 'sql', 'mongodb',
      'postgresql', 'mysql', 'redis', 'docker', 'kubernetes', 'microservices'
    ];

    const lowerDesc = description.toLowerCase();
    const foundSkills = commonSkills.filter(skill => lowerDesc.includes(skill.toLowerCase()));

    // Capitalize properly
    return foundSkills.map(skill => {
      // Handle special cases
      if (skill.toLowerCase() === 'ci/cd') return 'CI/CD';
      if (skill.toLowerCase() === 'rest api') return 'REST API';
      if (skill.toLowerCase() === 'node.js') return 'Node.js';
      if (skill.toLowerCase() === 'aws') return 'AWS';
      if (skill.toLowerCase() === 'gcp') return 'GCP';
      if (skill.toLowerCase() === 'ios') return 'iOS';
      if (skill.toLowerCase() === 'sql') return 'SQL';
      if (skill.toLowerCase() === 'html') return 'HTML';
      if (skill.toLowerCase() === 'css') return 'CSS';

      // Capitalize each word
      return skill.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    });
  }

  /**
   * Discover jobs from all configured sources
   */
  async discoverJobs(options = {}) {
    const {
      location = config.jobSearch.defaultLocation,
      maxJobs = config.jobSearch.maxJobsPerSearch,
      sources = ['rss', 'ats'] // 'rss', 'ats', 'linkedin', 'indeed', 'naukri', 'serpapi'
    } = options;

    console.log(`🔍 [DISCOVERY] Starting job discovery for location: ${location}`);
    console.log(`🔍 [DISCOVERY] Sources enabled: ${sources.join(', ')}`);
    console.log(`🔍 [DISCOVERY] Max jobs per search: ${maxJobs}`);
    const allJobs = [];
    let totalFound = 0;
    let totalNew = 0;

    // 1. RSS Feeds (always available, no API keys needed)
    if (sources.includes('rss')) {
      console.log(`🔍 [DISCOVERY] === RSS FEED SOURCE ===`);
      const rssJobs = await this._discoverFromRSS(location);
      console.log(`🔍 [DISCOVERY] RSS jobs after location filter: ${rssJobs.length}`);
      allJobs.push(...rssJobs);
      totalFound += rssJobs.length;
    }

    // 2. ATS Feeds (FREE - Company career pages using Lever, Greenhouse, etc.)
    if (sources.includes('ats')) {
      console.log(`🔍 [DISCOVERY] === ATS FEED SOURCE ===`);
      const atsJobs = await this._discoverFromATS(location);
      console.log(`🔍 [DISCOVERY] ATS jobs after location filter: ${atsJobs.length}`);
      allJobs.push(...atsJobs);
      totalFound += atsJobs.length;
    }

    // 3. LinkedIn API (requires OAuth - Paid/Enterprise)
    if (sources.includes('linkedin') && config.jobApis.linkedin.clientId) {
      console.log(`🔍 [DISCOVERY] === LINKEDIN SOURCE ===`);
      const linkedinJobs = await this._discoverFromLinkedIn(location);
      console.log(`🔍 [DISCOVERY] LinkedIn jobs: ${linkedinJobs.length}`);
      allJobs.push(...linkedinJobs);
      totalFound += linkedinJobs.length;
    } else if (sources.includes('linkedin')) {
      console.log(`🔍 [DISCOVERY] === LINKEDIN SOURCE ===`);
      console.log(`⚠️ [DISCOVERY] LinkedIn API not configured - skipping`);
    }

    // 4. Indeed API (requires publisher ID - Paid)
    if (sources.includes('indeed') && config.jobApis.indeed.publisherId) {
      console.log(`🔍 [DISCOVERY] === INDEED SOURCE ===`);
      const indeedJobs = await this._discoverFromIndeed(location);
      console.log(`🔍 [DISCOVERY] Indeed jobs: ${indeedJobs.length}`);
      allJobs.push(...indeedJobs);
      totalFound += indeedJobs.length;
    } else if (sources.includes('indeed')) {
      console.log(`🔍 [DISCOVERY] === INDEED SOURCE ===`);
      console.log(`⚠️ [DISCOVERY] Indeed API not configured - skipping`);
    }

    // 5. Naukri API (requires API key - Paid)
    if (sources.includes('naukri') && config.jobApis.naukri.apiKey) {
      console.log(`🔍 [DISCOVERY] === NAUKRI SOURCE ===`);
      const naukriJobs = await this._discoverFromNaukri(location);
      console.log(`🔍 [DISCOVERY] Naukri jobs: ${naukriJobs.length}`);
      allJobs.push(...naukriJobs);
      totalFound += naukriJobs.length;
    } else if (sources.includes('naukri')) {
      console.log(`🔍 [DISCOVERY] === NAUKRI SOURCE ===`);
      console.log(`⚠️ [DISCOVERY] Naukri API not configured - skipping`);
    }

    // 6. SerpApi (Google Jobs) - 100 free searches/month
    if (sources.includes('serpapi') && config.jobApis.serpapi?.apiKey) {
      console.log(`🔍 [DISCOVERY] === SERPAPI SOURCE ===`);
      const serpJobs = await this._discoverFromSerpApi(location);
      console.log(`🔍 [DISCOVERY] SerpApi jobs: ${serpJobs.length}`);
      allJobs.push(...serpJobs);
      totalFound += serpJobs.length;
    } else if (sources.includes('serpapi')) {
      console.log(`🔍 [DISCOVERY] === SERPAPI SOURCE ===`);
      console.log(`⚠️ [DISCOVERY] SerpApi key not configured - skipping (Get free key at serpapi.com)`);
    }

    // 7. Custom job boards / company career pages
    if (sources.includes('custom')) {
      console.log(`🔍 [DISCOVERY] === CUSTOM SOURCE ===`);
      const customJobs = await this._discoverFromCustomSources(location);
      console.log(`🔍 [DISCOVERY] Custom jobs: ${customJobs.length}`);
      allJobs.push(...customJobs);
      totalFound += customJobs.length;
    }

    // Deduplicate jobs
    console.log(`🔍 [DISCOVERY] Before deduplication: ${allJobs.length} jobs`);
    const uniqueJobs = this._deduplicateJobs(allJobs);
    console.log(`📊 [DISCOVERY] Total jobs found: ${totalFound}, After deduplication: ${uniqueJobs.length}`);

    // Store new jobs in database
    console.log(`🔍 [DISCOVERY] Storing ${uniqueJobs.length} unique jobs to database...`);
    const storedJobs = await this._storeJobs(uniqueJobs, location);
    totalNew = storedJobs.filter(j => j.isNew).length;
    console.log(`🔍 [DISCOVERY] Database insert results: ${storedJobs.length} processed, ${totalNew} new, ${storedJobs.length - totalNew} duplicates`);

    // Log search history
    await this._logSearchHistory('job_discovery', 'mixed', totalFound, totalNew);

    // Final verification - count jobs in database
    const finalCount = await database.get('SELECT COUNT(*) as count FROM jobs');
    console.log(`🔍 [DISCOVERY] Final job count in database: ${finalCount?.count || 0}`);

    return {
      jobs: storedJobs.map(j => j.job),
      stats: {
        totalFound,
        totalNew,
        sourcesUsed: sources
      }
    };
  }

  /**
   * Discover jobs from RSS feeds
   */
  async _discoverFromRSS(location) {
    console.log(`🔍 [RSS] Fetching custom RSS feeds from database...`);
    // Get user-configured RSS feeds from database or config
    const customFeeds = await this._getCustomFeeds();
    console.log(`🔍 [RSS] Found ${customFeeds.length} enabled custom feeds in database`);

    if (customFeeds.length === 0) {
      console.log(`⚠️ [RSS] No custom feeds configured in database. Adding default feeds...`);
    }

    const defaultFeeds = this.rssService.getDefaultFeeds().filter(f => f.enabled);
    console.log(`🔍 [RSS] Default feeds enabled: ${defaultFeeds.length}`);

    const allFeeds = [...customFeeds, ...defaultFeeds].filter(f => f.enabled);
    console.log(`🔍 [RSS] Total feeds to parse: ${allFeeds.length}`);

    if (allFeeds.length === 0) {
      console.log(`⚠️ [RSS] No enabled feeds found! Please add feeds via dashboard or enable default feeds.`);
      return [];
    }

    console.log(`🔍 [RSS] Starting to parse all ${allFeeds.length} feeds...`);
    const jobs = await this.rssService.parseAllFeeds(customFeeds);
    console.log(`🔍 [RSS] Total jobs parsed from all feeds: ${jobs.length}`);

    // Log each job found from RSS
    for (const job of jobs) {
      console.log(`🔍 [RSS] Found job: "${job.title}" at ${job.company} [${job.location}] Source: ${job.source}`);
    }

    // Filter by location if specified
    if (location && location !== 'All') {
      const beforeFilter = jobs.length;
      const filtered = jobs.filter(job =>
        job.location.toLowerCase().includes(location.toLowerCase()) ||
        job.location.toLowerCase() === 'remote'
      );
      console.log(`🔍 [RSS] Location filter "${location}": ${beforeFilter} -> ${filtered.length} jobs`);
      return filtered;
    }

    return jobs;
  }

  /**
   * Discover jobs from ATS feeds (FREE!)
   * Companies using Lever, Greenhouse, Ashby, Workable, Breeze expose public job feeds
   * Add company names to the atsCompanies config or database
   */
  async _discoverFromATS(location) {
    console.log(`🔍 [ATS] Fetching ATS companies from database...`);
    // Get ATS company configs from database
    const atsCompanies = await this._getATSCompanies();
    console.log(`🔍 [ATS] Found ${atsCompanies.length} enabled ATS companies`);

    if (atsCompanies.length === 0) {
      console.log(`ℹ️ [ATS] No ATS companies configured. Add companies via dashboard to enable free job discovery from Lever/Greenhouse/Ashby.`);
      return [];
    }

    const allJobs = [];

    for (const company of atsCompanies) {
      if (!company.enabled) {
        console.log(`🔍 [ATS] Skipping disabled company: ${company.name}`);
        continue;
      }

      // Validate required fields
      if (!company.ats_type) {
        console.warn(`⚠️ [ATS] Skipping company ${company.name || company.id}: missing ats_type`);
        continue;
      }
      if (!company.company_slug) {
        console.warn(`⚠️ [ATS] Skipping company ${company.name || company.id}: missing company_slug`);
        continue;
      }
      if (!company.name) {
        console.warn(`⚠️ [ATS] Skipping company ${company.id}: missing name`);
        continue;
      }

      try {
        console.log(`🔍 [ATS] Fetching jobs from ${company.ats_type} for ${company.name} (slug: ${company.company_slug})...`);
        const jobs = await this._fetchATSJobs(company);
        console.log(`🔍 [ATS] Raw jobs fetched from ${company.name}: ${jobs.length}`);

        // Filter by location
        const filteredJobs = location && location !== 'All'
          ? jobs.filter(job =>
              job.location.toLowerCase().includes(location.toLowerCase()) ||
              job.location.toLowerCase() === 'remote'
            )
          : jobs;

        console.log(`🔍 [ATS] After location filter "${location}": ${jobs.length} -> ${filteredJobs.length} jobs`);
        for (const job of filteredJobs) {
          console.log(`🔍 [ATS] Found job: "${job.title}" at ${job.company} [${job.location}]`);
        }

        allJobs.push(...filteredJobs);
        console.log(`✅ [ATS] Found ${filteredJobs.length} jobs from ${company.name} (${company.ats_type})`);

        // Be respectful - small delay
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (err) {
        console.error(`❌ [ATS] Error fetching from ${company.name} (${company.ats_type}):`, err.message);
      }
    }

    return allJobs;
  }

  /**
   * Fetch jobs from a specific ATS
   */
  async _fetchATSJobs(companyConfig) {
    const { ats_type, company_slug, name } = companyConfig;

    // Validate required fields
    if (!ats_type) {
      throw new Error(`Missing ats_type for company: ${name}`);
    }
    if (!company_slug) {
      throw new Error(`Missing company_slug for company: ${name} (${ats_type})`);
    }

    const urlBuilder = this.atsConfigs[ats_type];

    if (!urlBuilder) {
      throw new Error(`Unknown ATS type: ${ats_type}`);
    }

    const url = urlBuilder(company_slug);
    console.log(`🔍 [ATS-HTTP] Fetching from URL: ${url}`);
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; JobApplicationAgent/1.0)'
      },
      httpsAgent: new https.Agent({ rejectUnauthorized: false })
    });

    const jobs = this._normalizeATSJobs(response.data, ats_type, name);
    return jobs;
  }

  /**
   * Normalize ATS job data to our standard format
   */
  _normalizeATSJobs(data, atsType, companyName) {
    let jobs = [];

    switch (atsType) {
      case 'lever':
        // Lever returns array of postings directly
        jobs = data.map(posting => ({
          id: `lever_${posting.id}`,
          title: posting.text || posting.title,
          company: companyName,
          location: posting.categories?.location || posting.location || 'Remote',
          description: posting.descriptionPlain || posting.description || '',
          skills_required: this._extractSkills(posting.descriptionPlain || posting.description || ''),
          salary_min: null,
          salary_max: null,
          salary_currency: 'INR',
          job_url: posting.hostedUrl || posting.applyUrl || `https://jobs.lever.co/${companyName}/${posting.id}`,
          source: 'lever',
          posted_date: posting.createdAt ? new Date(posting.createdAt).toISOString() : new Date().toISOString(),
          discovered_date: new Date().toISOString(),
          match_score: 0,
          status: 'discovered'
        }));
        break;

      case 'greenhouse':
        // Greenhouse returns { jobs: [...] }
        jobs = (data.jobs || []).map(job => ({
          id: `greenhouse_${job.id}`,
          title: job.title,
          company: companyName,
          location: job.location?.name || 'Remote',
          description: job.content || job.description || '',
          skills_required: this._extractSkills(job.content || job.description || ''),
          salary_min: null,
          salary_max: null,
          salary_currency: 'INR',
          job_url: job.absolute_url || `https://boards.greenhouse.io/${companyName}/jobs/${job.id}`,
          source: 'greenhouse',
          posted_date: job.updated_at || job.created_at || new Date().toISOString(),
          discovered_date: new Date().toISOString(),
          match_score: 0,
          status: 'discovered'
        }));
        break;

      case 'ashby':
        // Ashby GraphQL response
        const ashbyJobs = data.data?.jobBoard?.jobs || [];
        jobs = ashbyJobs.map(job => ({
          id: `ashby_${job.id}`,
          title: job.title,
          company: companyName,
          location: job.locationName || 'Remote',
          description: job.descriptionHtml || job.description || '',
          skills_required: this._extractSkills(job.descriptionHtml || job.description || ''),
          salary_min: job.compensationTier?.min || null,
          salary_max: job.compensationTier?.max || null,
          salary_currency: 'USD',
          job_url: job.jobUrl || `https://jobs.ashbyhq.com/${companyName}/${job.id}`,
          source: 'ashby',
          posted_date: job.publishedAt || new Date().toISOString(),
          discovered_date: new Date().toISOString(),
          match_score: 0,
          status: 'discovered'
        }));
        break;

      case 'workable':
        // Workable returns { jobs: [...] }
        jobs = (data.jobs || []).map(job => ({
          id: `workable_${job.id}`,
          title: job.title,
          company: companyName,
          location: job.location || 'Remote',
          description: job.description || '',
          skills_required: this._extractSkills(job.description || ''),
          salary_min: null,
          salary_max: null,
          salary_currency: 'INR',
          job_url: job.url || `https://apply.workable.com/${companyName}/j/${job.shortcode}`,
          source: 'workable',
          posted_date: job.published_at || new Date().toISOString(),
          discovered_date: new Date().toISOString(),
          match_score: 0,
          status: 'discovered'
        }));
        break;

      case 'breeze':
        // Breeze returns array of positions
        jobs = data.map(pos => ({
          id: `breeze_${pos.id}`,
          title: pos.name,
          company: companyName,
          location: pos.location?.name || 'Remote',
          description: pos.description || '',
          skills_required: this._extractSkills(pos.description || ''),
          salary_min: null,
          salary_max: null,
          salary_currency: 'INR',
          job_url: pos.url || `https://${companyName}.breezy.hr/${pos.id}`,
          source: 'breeze',
          posted_date: pos.created_at || new Date().toISOString(),
          discovered_date: new Date().toISOString(),
          match_score: 0,
          status: 'discovered'
        }));
        break;
    }

    return jobs;
  }

  /**
   * Get ATS company configurations from database
   */
  async _getATSCompanies() {
    try {
      // Create table if not exists
      await database.run(`
        CREATE TABLE IF NOT EXISTS ats_companies (
          id TEXT PRIMARY KEY,
          name TEXT,
          ats_type TEXT,
          company_slug TEXT,
          enabled INTEGER DEFAULT 1,
          created_date TEXT DEFAULT (datetime('now'))
        )
      `);

      const companies = await database.all('SELECT * FROM ats_companies WHERE enabled = 1');
      return companies;
    } catch (err) {
      console.error('Error fetching ATS companies:', err.message);
      return [];
    }
  }

  /**
   * Add an ATS company configuration
   */
  async addATSCompany(companyData) {
    const { name, ats_type, company_slug } = companyData;
    const id = `ats_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    await database.run(`
      CREATE TABLE IF NOT EXISTS ats_companies (
        id TEXT PRIMARY KEY,
        name TEXT,
        ats_type TEXT,
        company_slug TEXT,
        enabled INTEGER DEFAULT 1,
        created_date TEXT DEFAULT (datetime('now'))
      )
    `);

    await database.run(
      `INSERT INTO ats_companies (id, name, ats_type, company_slug, enabled)
       VALUES (?, ?, ?, ?, 1)`,
      [id, name, ats_type, company_slug]
    );

    return { id, name, ats_type, company_slug };
  }

  /**
   * Get all ATS companies
   */
  async getATSCompanies() {
    try {
      return await database.all('SELECT * FROM ats_companies ORDER BY created_date DESC');
    } catch (err) {
      return [];
    }
  }

  /**
   * Toggle ATS company enabled status
   */
  async toggleATSCompany(companyId, enabled) {
    await database.run(
      'UPDATE ats_companies SET enabled = ? WHERE id = ?',
      [enabled ? 1 : 0, companyId]
    );
  }

  /**
   * Delete an ATS company
   */
  async deleteATSCompany(companyId) {
    await database.run('DELETE FROM ats_companies WHERE id = ?', [companyId]);
  }

  /**
   * Discover jobs from LinkedIn API
   */
  async _discoverFromLinkedIn(location) {
    // Placeholder for LinkedIn API integration
    // Requires LinkedIn Marketing Developer Platform access
    console.log('⚠️ LinkedIn API not configured - skipping');
    return [];
  }

  /**
   * Discover jobs from Indeed API
   */
  async _discoverFromIndeed(location) {
    // Placeholder for Indeed Publisher API
    console.log('⚠️ Indeed API not configured - skipping');
    return [];
  }

  /**
   * Discover jobs from Naukri API
   */
  async _discoverFromNaukri(location) {
    // Placeholder for Naukri API
    console.log('⚠️ Naukri API not configured - skipping');
    return [];
  }

  /**
   * Discover jobs from SerpApi (Google Jobs) - 100 free searches/month
   */
  async _discoverFromSerpApi(location) {
    const apiKey = config.jobApis.serpapi?.apiKey;
    if (!apiKey) {
      console.log('⚠️ SerpApi key not configured - skipping (Get free key at serpapi.com)');
      return [];
    }

    try {
      const query = `react native developer jobs in ${location}`;
      const url = `https://serpapi.com/search.json?engine=google_jobs&q=${encodeURIComponent(query)}&api_key=${apiKey}`;

      const response = await axios.get(url, { timeout: 15000 });
      const jobsData = response.data.jobs_results || [];

      return jobsData.map(job => ({
        id: `serpapi_${job.job_id || Math.random().toString(36).substr(2, 9)}`,
        title: job.title,
        company: job.company_name,
        location: job.location,
        description: job.description || '',
        skills_required: this._extractSkills(job.description || ''),
        salary_min: job.salary?.min_salary || null,
        salary_max: job.salary?.max_salary || null,
        salary_currency: 'INR',
        job_url: job.job_link || job.apply_link || '',
        source: 'serpapi',
        posted_date: job.detected_extensions?.posted_at || new Date().toISOString(),
        discovered_date: new Date().toISOString(),
        match_score: 0,
        status: 'discovered'
      }));
    } catch (err) {
      console.error('SerpApi error:', err.message);
      return [];
    }
  }

  /**
   * Discover jobs from custom sources (company career pages, etc.)
   */
  async _discoverFromCustomSources(location) {
    // This could scrape company career pages
    // For now, return empty array
    console.log('ℹ️ Custom sources not configured');
    return [];
  }

  /**
   * Get custom RSS feeds from database
   */
  async _getCustomFeeds() {
    try {
      const feeds = await database.all(
        'SELECT * FROM rss_feeds WHERE enabled = 1'
      );
      return feeds.map(f => ({
        name: f.name,
        url: f.url,
        source: f.source,
        location: f.location,
        enabled: true
      }));
    } catch (err) {
      // Table might not exist yet
      return [];
    }
  }

  /**
   * Deduplicate jobs based on title, company, and location
   */
  _deduplicateJobs(jobs) {
    console.log(`🔍 [DEDUP] Starting deduplication of ${jobs.length} jobs...`);
    const seen = new Map();
    const unique = [];
    let skippedCount = 0;

    for (const job of jobs) {
      // Skip jobs with missing required fields
      if (!job.title || !job.company || !job.location) {
        console.warn(`⚠️ [DEDUP] Skipping job with missing required fields:`, {
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location
        });
        skippedCount++;
        continue;
      }

      // Create a fingerprint for deduplication
      const fingerprint = `${job.title.toLowerCase().trim()}|${job.company.toLowerCase().trim()}|${job.location.toLowerCase().trim()}`;

      if (!seen.has(fingerprint)) {
        seen.set(fingerprint, job);
        unique.push(job);
      } else {
        // Keep the one with more complete data
        const existing = seen.get(fingerprint);
        if ((job.description?.length || 0) > (existing.description?.length || 0)) {
          console.log(`🔍 [DEDUP] Replacing duplicate ${existing.id} with more complete version`);
          seen.set(fingerprint, job);
          // Replace in unique array
          const idx = unique.findIndex(j => j === existing);
          if (idx !== -1) unique[idx] = job;
        } else {
          console.log(`🔍 [DEDUP] Duplicate found (keeping existing): "${job.title}" at ${job.company}`);
        }
      }
    }

    console.log(`🔍 [DEDUP] Complete: ${unique.length} unique, ${jobs.length - unique.length} duplicates/skipped`);
    return unique;
  }

  /**
   * Store jobs in database
   */
  async _storeJobs(jobs, searchLocation) {
    console.log(`🔍 [STORE] Starting to store ${jobs.length} jobs to database...`);
    const results = [];

    for (const job of jobs) {
      try {
        console.log(`🔍 [STORE] Processing job: "${job.title}" at ${job.company} [ID: ${job.id}]`);

        // Check if job already exists
        const existing = await database.get('SELECT id FROM jobs WHERE id = ?', [job.id]);

        if (existing) {
          console.log(`🔍 [STORE] Job already exists (duplicate): ${job.id}`);
          results.push({ job: { ...job, id: existing.id }, isNew: false });
          continue;
        }

        // Insert new job
        console.log(`🔍 [STORE] Inserting new job: ${job.id}`);
        await database.run(
          `INSERT INTO jobs (id, title, company, location, description, skills_required,
                            salary_min, salary_max, salary_currency, job_url, source,
                            posted_date, discovered_date, match_score, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 0, 'discovered')`,
          [
            job.id,
            job.title,
            job.company,
            job.location,
            job.description,
            JSON.stringify(job.skills_required || []),
            job.salary_min,
            job.salary_max,
            job.salary_currency || 'INR',
            job.job_url,
            job.source,
            job.posted_date
          ]
        );

        console.log(`✅ [STORE] Successfully inserted job: ${job.id}`);
        results.push({ job, isNew: true });
      } catch (err) {
        console.error(`❌ [STORE] Error storing job ${job.id}:`, err.message);
        results.push({ job, isNew: false, error: err.message });
      }
    }

    console.log(`🔍 [STORE] Completed. New: ${results.filter(r => r.isNew).length}, Duplicates/Errors: ${results.filter(r => !r.isNew).length}`);
    return results;
  }

  /**
   * Log search history
   */
  async _logSearchHistory(query, source, jobsFound, jobsNew, error = null) {
    try {
      await database.run(
        `INSERT INTO search_history (search_query, source, jobs_found, jobs_new, executed_date, status, error_message)
         VALUES (?, ?, ?, ?, datetime('now'), ?, ?)`,
        [query, source, jobsFound, jobsNew, error ? 'failed' : 'completed', error]
      );
    } catch (err) {
      console.error('Error logging search history:', err.message);
    }
  }

  /**
   * Add a custom RSS feed
   */
  async addCustomFeed(feedData) {
    const { name, url, source, location } = feedData;
    const id = `feed_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Create rss_feeds table if not exists
    await database.run(`
      CREATE TABLE IF NOT EXISTS rss_feeds (
        id TEXT PRIMARY KEY,
        name TEXT,
        url TEXT,
        source TEXT,
        location TEXT,
        enabled INTEGER DEFAULT 1,
        created_date TEXT DEFAULT (datetime('now'))
      )
    `);

    await database.run(
      `INSERT INTO rss_feeds (id, name, url, source, location, enabled)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [id, name, url, source || 'custom', location || 'Unknown']
    );

    return { id, name, url, source: source || 'custom', location: location || 'Unknown' };
  }

  /**
   * Get all custom feeds
   */
  async getCustomFeeds() {
    try {
      return await database.all('SELECT * FROM rss_feeds ORDER BY created_date DESC');
    } catch (err) {
      return [];
    }
  }

  /**
   * Toggle feed enabled status
   */
  async toggleFeed(feedId, enabled) {
    await database.run(
      'UPDATE rss_feeds SET enabled = ? WHERE id = ?',
      [enabled ? 1 : 0, feedId]
    );
  }

  /**
   * Delete a custom feed
   */
  async deleteFeed(feedId) {
    await database.run('DELETE FROM rss_feeds WHERE id = ?', [feedId]);
  }
}

export { JobDiscoveryService };
export default new JobDiscoveryService();