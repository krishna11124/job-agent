import { JobDiscoveryService } from './src/services/job-discovery.js';
import { database } from './src/db/init.js';

async function debugSearch() {
  console.log("🚀 Starting debug job search...");

  try {
    // Initialize database
    await database.initialize();
    console.log("✅ Database initialized");

    // Get configured feeds
    const feeds = await database.all('SELECT * FROM rss_feeds WHERE enabled = 1');
    console.log(`📡 Found ${feeds.length} enabled RSS feeds`);
    for (const feed of feeds) {
      console.log(`   - ${feed.name}: ${feed.url}`);
    }

    // Get ATS companies
    const atsCompanies = await database.all('SELECT * FROM ats_companies WHERE enabled = 1');
    console.log(`🏢 Found ${atsCompanies.length} enabled ATS companies`);
    for (const company of atsCompanies) {
      console.log(`   - ${company.name} (${company.ats_type}): ${company.company_slug}`);
    }

    // Run discovery
    const jobDiscovery = new JobDiscoveryService();
    const result = await jobDiscovery.discoverJobs({
      location: 'Noida',
      maxJobs: 50,
      sources: ['rss', 'ats']
    });

    console.log(`✅ Discovery complete!`);
    console.log(`   Total found: ${result.stats.totalFound}`);
    console.log(`   New jobs: ${result.stats.totalNew}`);

    // Check final count
    const jobCount = await database.get('SELECT COUNT(*) as count FROM jobs');
    console.log(`   Jobs in database: ${jobCount.count}`);

    // Show jobs
    const jobs = await database.all('SELECT id, title, company FROM jobs LIMIT 10');
    console.log(`   Sample jobs:`);
    for (const job of jobs) {
      console.log(`     - ${job.title} at ${job.company}`);
    }

  } catch (error) {
    console.error("❌ Error:", error);
  } finally {
    await database.close();
  }
}

debugSearch();