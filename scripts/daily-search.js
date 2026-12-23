import axios from 'axios';

async function triggerSearch() {
  console.log("🚀 Starting Daily Job Search...");
  console.log("⏳ Calling server to run job discovery...");
  try {
    // Call the server to start the search - use the API endpoint that returns JSON
    const response = await axios.post('http://localhost:8080/api/search', {}, {
      timeout: 300000 // 5 minute timeout for job search
    });

    console.log("📡 Server Response:", JSON.stringify(response.data, null, 2));

    if (response.data.success) {
      console.log("✅ Search Completed Successfully!");
      console.log(`📊 Jobs Found: ${response.data.stats?.totalFound || 0}`);
      console.log(`🆕 New Jobs Added: ${response.data.stats?.totalNew || 0}`);
      console.log(`🔗 Sources Used: ${response.data.stats?.sourcesUsed?.join(', ') || 'unknown'}`);
      console.log("📂 Check your 'docs' folder for new resumes.");

      // Verify jobs are actually in the database
      const jobsResponse = await axios.get('http://localhost:8080/api/jobs');
      console.log(`🔍 Verification: ${jobsResponse.data.length} jobs currently in database`);

      if (jobsResponse.data.length === 0) {
        console.log("⚠️ WARNING: No jobs found in database after search!");
      }
    } else {
      console.error("❌ Search failed:", response.data.error);
    }
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.error("❌ Error: Cannot connect to server. Make sure your server is running!");
      console.error("Run 'npm run server' in another terminal tab first.");
    } else if (error.response) {
      console.error("❌ Server error:", error.response.status, error.response.data);
    } else {
      console.error("❌ Error:", error.message);
    }
  }
}

triggerSearch();
