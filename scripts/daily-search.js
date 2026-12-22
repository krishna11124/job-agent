const axios = require('axios');

async function triggerSearch() {
  console.log("🚀 Starting Daily Job Search...");
  try {
    // This calls your server to start the search
    await axios.get('http://localhost:8080/run-daily');
    console.log("✅ Search Triggered Successfully!");
    console.log("📂 Check your 'docs' folder for new resumes.");
  } catch (error) {
    console.error("❌ Error: Make sure your server is running!");
    console.error("Run 'npm run server' in another terminal tab first.");
  }
}

triggerSearch();
