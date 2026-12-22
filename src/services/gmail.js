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

    this.oauth2Client.setCredentials({
      // Tokens will be loaded from database
    });

    this.gmail = google.gmail({ version: 'v1', auth: this.oauth2Client });
    this.initialized = true;

    // Load saved tokens from database
    await this.loadTokens();

    return true;
  }

  /**
   * Load saved tokens from database
   */
  async loadTokens() {
    try {
      const tokens = await database.get('SELECT value FROM user_profile WHERE key = ?', ['gmail_tokens']);
      if (tokens && tokens.value) {
        const parsed = JSON.parse(tokens.value);
        this.oauth2Client.setCredentials(parsed);
        console.log('✅ Gmail tokens loaded from database');
      }
    } catch (err) {
      console.log('ℹ️ No saved Gmail tokens found');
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

  /**
   * Exchange authorization code for tokens
   */
 
  /**
   * Exchange authorization code for tokens
   */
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
   * Create a draft email
   */
  async createDraft(job, application) {
    if (!this.gmail || !this.isAuthenticated()) {
      throw new Error('Gmail not authenticated');
    }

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
    if (!this.gmail || !this.isAuthenticated()) {
      throw new Error('Gmail not authenticated');
    }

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
    if (!this.gmail || !this.isAuthenticated()) {
      throw new Error('Gmail not authenticated');
    }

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