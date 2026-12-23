import rssParser from 'rss-parser';
import axios from 'axios';
import https from 'https';
import { createHash } from 'crypto';

class RSSFeedService {
  constructor() {
    this.parser = new rssParser({
      timeout: 10000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; JobApplicationAgent/1.0; +https://github.com/job-application-agent)'
      }
    });
  }

  /**
   * Default job board RSS feeds for Indian market
   * These are reliable feeds that work without authentication
   */
  getDefaultFeeds() {
    return [
      {
        name: 'GitHub Jobs RSS',
        url: 'https://jobs.github.com/positions.rss',
        source: 'github',
        location: 'Remote',
        enabled: true
      },
      {
        name: 'RemoteOK',
        url: 'https://remoteok.io/remote-jobs.rss',
        source: 'remoteok',
        location: 'Remote',
        enabled: true
      },
      {
        name: 'We Work Remotely (Programming)',
        url: 'https://weworkremotely.com/categories/remote-programming-jobs.rss',
        source: 'wework',
        location: 'Remote',
        enabled: true
      },
      {
        name: 'AngelList Jobs',
        url: 'https://angel.co/jobs/rss',
        source: 'angelco',
        location: 'Remote',
        enabled: true
      },
      {
        name: 'Stack Overflow Jobs',
        url: 'https://stackoverflow.com/jobs/feed',
        source: 'stackoverflow',
        location: 'Remote',
        enabled: true
      }
    ];
  }

  /**
   * Add custom RSS feed
   */
  addFeed(feed) {
    const feeds = this.getDefaultFeeds();
    feeds.push({
      name: feed.name,
      url: feed.url,
      source: feed.source || 'custom',
      location: feed.location || 'Unknown',
      enabled: true
    });
    return feeds;
  }

  /**
   * Parse a single RSS feed with retry logic
   */
  async parseFeed(feedConfig, retryCount = 0) {
    const maxRetries = 3;

    try {
      console.log(`📡 [RSS] Parsing RSS feed: ${feedConfig.name} (${feedConfig.url})`);

      const response = await axios.get(feedConfig.url, {
        timeout: 15000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; JobApplicationAgent/1.0)'
        },
        // Handle self-signed certificates (common with some job board RSS feeds)
        httpsAgent: new https.Agent({ rejectUnauthorized: false })
      });

      console.log(`📡 [RSS] Response status: ${response.status}, Content-Type: ${response.headers['content-type']}`);
      console.log(`📡 [RSS] Response data length: ${response.data.length} chars`);

      if (!response.data || response.data.length === 0) {
        console.error(`❌ [RSS] Empty response from ${feedConfig.name}`);
        return [];
      }

      const feed = await this.parser.parseString(response.data);

      console.log(`📡 [RSS] Feed title: ${feed.title}, Items: ${feed.items.length}`);

      const jobs = feed.items.map(item => this._normalizeJobItem(item, feedConfig));

      console.log(`✅ [RSS] Found ${jobs.length} jobs from ${feedConfig.name}`);
      return jobs;
    } catch (error) {
      console.error(`❌ [RSS] Error parsing feed ${feedConfig.name} (attempt ${retryCount + 1}):`, error.message);

      // Retry on certain errors
      if (retryCount < maxRetries && (error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT' ||
          error.response?.status === 403 || error.response?.status >= 500)) {
        console.log(`🔄 [RSS] Retrying ${feedConfig.name} in 2 seconds...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        return this.parseFeed(feedConfig, retryCount + 1);
      }

      console.error(`❌ [RSS] Failed after ${maxRetries} attempts for ${feedConfig.name}`);
      return [];
    }
  }

  /**
   * Normalize RSS item to job object
   */
  _normalizeJobItem(item, feedConfig) {
    // Extract description content
    const description = item.contentSnippet || item.content || item.description || '';

    // Try to extract skills from description
    const skills = this._extractSkills(description);

    // Generate unique ID from link or GUID
    const id = this._generateJobId(item.link || item.guid || item.title, feedConfig.source);

    return {
      id,
      title: item.title || 'Unknown Position',
      company: this._extractCompany(item),
      location: this._extractLocation(item, feedConfig.location),
      description: this._cleanDescription(description),
      skills_required: skills,
      salary_min: this._extractSalaryMin(description),
      salary_max: this._extractSalaryMax(description),
      job_url: item.link || '',
      source: feedConfig.source,
      posted_date: item.pubDate || item.isoDate || new Date().toISOString(),
      discovered_date: new Date().toISOString(),
      match_score: 0,
      status: 'discovered'
    };
  }

  /**
   * Extract company name from RSS item
   */
  _extractCompany(item) {
    // Try various common fields
    if (item['dc:creator']) return item['dc:creator'];
    if (item.author) return item.author;
    if (item.creator) return item.creator;

    // Try to extract from title (e.g., "Job Title at Company Name")
    if (item.title) {
      const atMatch = item.title.match(/\s+at\s+(.+)$/i);
      if (atMatch) return atMatch[1].trim();

      const dashMatch = item.title.match(/\s+[-–|]\s+(.+)$/);
      if (dashMatch) return dashMatch[1].trim();
    }

    return 'Unknown Company';
  }

  /**
   * Extract location from RSS item
   */
  _extractLocation(item, defaultLocation) {
    // Check common location fields
    if (item.location) return item.location;
    if (item['job:location']) return item['job:location'];
    if (item.category && Array.isArray(item.categories)) {
      // Sometimes location is in categories
      const locCat = item.categories.find(c =>
        typeof c === 'string' && (c.includes(',') || c.match(/\b(Remote|Hybrid|Bangalore|Mumbai|Delhi|Noida|Gurgaon|Pune|Hyderabad|Chennai)\b/i))
      );
      if (locCat) return locCat;
    }

    return defaultLocation;
  }

  /**
   * Clean description text
   */
  _cleanDescription(description) {
    if (!description) return '';

    // Remove HTML tags
    let clean = description.replace(/<[^>]*>/g, ' ');

    // Decode HTML entities
    clean = clean
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'");

    // Normalize whitespace
    clean = clean.replace(/\s+/g, ' ').trim();

    // Truncate if too long
    if (clean.length > 5000) {
      clean = clean.substring(0, 5000) + '...';
    }

    return clean;
  }

  /**
   * Extract skills from job description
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
   * Extract salary min from description
   */
  _extractSalaryMin(description) {
    // Look for patterns like "15-25 LPA", "15 LPA", "₹15,00,000", etc.
    const patterns = [
      /(\d+)\s*[-–]\s*\d+\s*lpa/i,
      /(\d+)\s*lpa/i,
      /₹\s*(\d{1,2}(?:,\d{2,3})+)/i,
      /rs\.?\s*(\d{1,2}(?:,\d{2,3})+)/i,
      /salary.*?(\d+)\s*[-–]\s*\d+/i
    ];

    for (const pattern of patterns) {
      const match = description.match(pattern);
      if (match) {
        const val = parseInt(match[1].replace(/,/g, ''));
        // If it looks like LPA, convert to annual INR
        if (pattern.toString().includes('lpa') || val < 1000) {
          return val * 100000; // LPA to INR
        }
        return val;
      }
    }
    return null;
  }

  /**
   * Extract salary max from description
   */
  _extractSalaryMax(description) {
    const patterns = [
      /\d+\s*[-–]\s*(\d+)\s*lpa/i,
      /₹\s*\d{1,2}(?:,\d{2,3})+\s*[-–]\s*₹?\s*(\d{1,2}(?:,\d{2,3})+)/i,
      /salary.*?\d+\s*[-–]\s*(\d+)/i
    ];

    for (const pattern of patterns) {
      const match = description.match(pattern);
      if (match) {
        const val = parseInt(match[1].replace(/,/g, ''));
        if (pattern.toString().includes('lpa') || val < 1000) {
          return val * 100000;
        }
        return val;
      }
    }
    return null;
  }

  /**
   * Generate unique job ID
   */
  _generateJobId(identifier, source) {
    const hash = createHash('md5').update(`${source}:${identifier}`).digest('hex');
    return `${source}_${hash.substring(0, 12)}`;
  }

  /**
   * Parse all enabled feeds
   */
  async parseAllFeeds(customFeeds = []) {
    const defaultFeeds = this.getDefaultFeeds().filter(f => f.enabled);
    const allFeeds = [...defaultFeeds, ...customFeeds].filter(f => f.enabled);
    console.log(`📡 [RSS] parseAllFeeds: ${defaultFeeds.length} default feeds, ${customFeeds.length} custom feeds, ${allFeeds.length} total enabled`);

    const allJobs = [];

    for (const feed of allFeeds) {
      console.log(`📡 [RSS] Processing feed: ${feed.name}`);
      const jobs = await this.parseFeed(feed);
      allJobs.push(...jobs);

      // Small delay between feeds to be respectful
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`📡 [RSS] parseAllFeeds complete: ${allJobs.length} total jobs from ${allFeeds.length} feeds`);
    return allJobs;
  }
}

export { RSSFeedService };
export default new RSSFeedService();