import { google } from 'googleapis';
import { database } from '../db/init.js';
import config from '../config/env.js';

class GmailService {
  constructor() {
    this.oauth2Client = null;
    this.gmail = null;
    this.initialized = false;
  }

  /**
   * Initialize Gmail API client
   */
  async initialize() {
    if (this.initialized) return true;

    const { clientId, clientSecret, redirectUri, scopes } = config.gmail;

    if (!clientId || !clientSecret) {
      console.log('⚠️ Gmail OAuth2 credentials not configured. Email features disabled.');
      return false;
    }

    this.oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    this.gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
    this.initialized = true;

    // Load saved tokens from database
    const loaded = await this.loadTokens();
    if (loaded) {
      console.log('✅ Gmail service initialized with existing tokens');
    } else {
      console.log('ℹ️ Gmail service initialized - no tokens found. User needs to connect.');
    }

    return true;
  }

  /**
   * Load saved tokens from database
   */
  async loadTokens() {
    try {
      const row = await database.get('SELECT value FROM user_profile WHERE key = ?', ['gmail_tokens']);
      if (row && row.value) {
        const parsed = JSON.parse(row.value);
        this.oauth2Client.setCredentials(parsed);
        console.log('✅ Gmail tokens loaded from database');
        return true;
      }
      console.log('ℹ️ No saved Gmail tokens found in database');
      return false;
    } catch (err) {
      console.log('ℹ️ No saved Gmail tokens found:', err.message);
      return false;
    }
  }

  /**
   * Save tokens to database
   */
  async saveTokens(tokens) {
    try {
      await database.run(
        `INSERT OR REPLACE INTO user_profile (key, value) VALUES (?, ?)`,
        ['gmail_tokens', JSON.stringify(tokens)]
      );
      console.log('✅ Gmail tokens saved to database');
    } catch (err) {
      console.error('❌ Failed to save Gmail tokens:', err.message);
    }
  }

  /**
   * Get OAuth2 authorization URL
   */
  getAuthUrl() {
    if (!this.oauth2Client) {
      throw new Error('Gmail not initialized - missing credentials');
    }

    const { scopes } = config.gmail;
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent',
    });
  }

  async getTokensFromCode(code) {
    if (!this.oauth2Client) {
      throw new Error('Gmail not initialized - missing credentials');
    }

    if (!code) {
      throw new Error('Authorization code is missing');
    }

    try {
      const { tokens } = await this.oauth2Client.getToken(code);

      // Preserve existing refresh token if Google doesn't return a new one
      const existingTokens = this.oauth2Client.credentials || {};

      const updatedTokens = {
        ...existingTokens,
        ...tokens,
        refresh_token:
          tokens.refresh_token || existingTokens.refresh_token,
      };

      this.oauth2Client.setCredentials(updatedTokens);

      await this.saveTokens(updatedTokens);

      console.log('✅ Gmail OAuth authentication successful');

      return updatedTokens;
    } catch (err) {
      console.error('❌ Gmail token exchange failed:', err.message);
      throw new Error('Failed to authenticate Gmail account');
    }
  }


  /**
   * Check if Gmail is authenticated
   */
  isAuthenticated() {
    if (!this.oauth2Client) return false;
    const credentials = this.oauth2Client.credentials;
    return !!(credentials.access_token || credentials.refresh_token);
  }

  /**
   * Refresh access token using refresh token
   * This ensures tokens survive server restarts without requiring re-auth
   */
  async refreshTokenIfNeeded() {
    if (!this.oauth2Client || !this.oauth2Client.credentials) {
      return false;
    }

    const { access_token, expiry_date, refresh_token } = this.oauth2Client.credentials;

    // If no refresh token, we need full re-auth
    if (!refresh_token) {
      return false;
    }

    // Check if token is expired or about to expire (within 5 minutes)
    const now = Date.now();
    const isExpired = access_token && (!expiry_date || now >= expiry_date - 300000);

    if (!isExpired) {
      return true; // Token still valid
    }

    console.log('🔄 Access token expired, refreshing...');

    try {
      if (!this.oauth2Client.credentials) {
        this.oauth2Client.credentials = {};
      }

      const newTokens = await this.oauth2Client.refreshAccessToken();
      const credentials = newTokens.credentials;

      // Update credentials and save
      this.oauth2Client.setCredentials(credentials);
      await this.saveTokens(credentials);

      console.log('✅ Access token refreshed successfully');
      return true;
    } catch (err) {
      console.error('❌ Token refresh failed:', err.message);
      // Clear credentials so we know we need to re-auth
      this.oauth2Client.credentials = {};
      return false;
    }
  }

  /**
   * Ensure we have valid credentials before any API call
   * Handles automatic token refresh
   */
  async ensureValidCredentials() {
    if (!this.initialized) {
      await this.initialize();
    }

    // First try to refresh if needed
    const refreshed = await this.refreshTokenIfNeeded();

    // If we don't have any credentials, we're not authenticated
    if (!this.isAuthenticated() && !refreshed) {
      throw new Error('Gmail not authenticated. Please connect your Gmail account first.');
    }

    return true;
  }

  /**
   * Create a draft email
   */
  async createDraft(job, application) {
    // Ensure we have valid credentials (auto-refresh if needed)
    await this.ensureValidCredentials();

    // Build email content
    const emailContent = this.buildEmailContent(job, application);

    // Create RFC 2822 message
    const raw = this.createRawMessage(
      emailContent.to,
      emailContent.subject,
      emailContent.body
    );

    try {
      const response = await this.gmail.users.drafts.create({
        userId: 'me',
        requestBody: {
          message: {
            raw: raw,
          },
        },
      });

      console.log(`✅ Draft created for: ${job.title} at ${job.company}`);
      return {
        success: true,
        draftId: response.data.id,
        message: 'Draft created successfully in Gmail',
      };
    } catch (err) {
      console.error('❌ Failed to create Gmail draft:', err.message);
      throw new Error(`Failed to create draft: ${err.message}`);
    }
  }

  /**
   * Send an email draft
   */
  async sendDraft(draftId) {
    // Ensure we have valid credentials (auto-refresh if needed)
    await this.ensureValidCredentials();

    try {
      const response = await this.gmail.users.drafts.send({
        userId: 'me',
        requestBody: {
          id: draftId,
        },
      });

      console.log(`✅ Email sent: ${response.data.id}`);
      return {
        success: true,
        messageId: response.data.id,
        message: 'Email sent successfully',
      };
    } catch (err) {
      console.error('❌ Failed to send Gmail draft:', err.message);
      throw new Error(`Failed to send email: ${err.message}`);
    }
  }

  /**
   * Build email content from job and application
   */
  buildEmailContent(job, application) {
    const profile = application.profile || {};

    // Extract company email domain
    const companyEmail = job.company.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';

    const subject = `Application: ${job.title} at ${job.company} - ${profile.name} (${profile.experienceYears || profile.experience_years || 0} yrs exp)`;

    const body = `Dear Hiring Manager,

I am writing to express my interest in the ${job.title} position at ${job.company}. With ${profile.experienceYears || profile.experience_years || 0}+ years of experience in React Native and Android development, I believe I would be a strong addition to your team.

Please find my resume and cover letter attached.

Best regards,
${profile.name}
${profile.email} | ${profile.phone}`;

    return {
      to: `careers@${companyEmail}`,
      subject: subject,
      body: body,
    };
  }

  /**
   * Create RFC 2822 formatted raw message
   */
  createRawMessage(to, subject, body) {
    const message = [
      `To: ${to}`,
      `Subject: ${subject}`,
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      body,
    ].join('\n');

    // Base64 URL-safe encode
    return Buffer.from(message).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  /**
   * Get user's email address
   */
  async getUserEmail() {
    // Ensure we have valid credentials (auto-refresh if needed)
    await this.ensureValidCredentials();

    try {
      const response = await this.gmail.users.getProfile({ userId: 'me' });
      return response.data.emailAddress;
    } catch (err) {
      console.error('❌ Failed to get user email:', err.message);
      throw err;
    }
  }
}

// Singleton instance
const gmailService = new GmailService();

export { GmailService, gmailService };
export default gmailService;