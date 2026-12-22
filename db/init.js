const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

class Database {
  constructor(dbPath = null) {
    this.dbPath = dbPath || process.env.DB_PATH || path.join(__dirname, '../data/jobs.db');
    this.db = null;
    this.initPromise = null;
  }

  /**
   * Initialize the database connection and run schema
   */
  async initialize() {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise((resolve, reject) => {
      // Ensure data directory exists
      const dataDir = path.dirname(this.dbPath);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      // Open database connection
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          console.error('Database connection error:', err.message);
          reject(err);
          return;
        }
        console.log(`✅ Connected to persistent SQLite database: ${this.dbPath}`);

        // Enable foreign keys
        this.db.run('PRAGMA foreign_keys = ON', (err) => {
          if (err) {
            console.warn('Could not enable foreign keys:', err.message);
          }
        });

        // Run schema initialization
        this._runSchema()
          .then(() => {
            console.log('✅ Database schema initialized');
            resolve(this);
          })
          .catch(reject);
      });
    });

    return this.initPromise;
  }

  /**
   * Run the schema SQL file - executes each statement individually
   */
  _runSchema() {
    return new Promise((resolve, reject) => {
      const schemaPath = path.join(__dirname, 'schema.sql');
      const schema = fs.readFileSync(schemaPath, 'utf8');

      // Parse SQL statements properly (handles triggers with semicolons)
      const statements = this._parseSQLStatements(schema);

      this.db.serialize(() => {
        let hasError = false;

        statements.forEach((statement, index) => {
          if (hasError) return;

          this.db.run(statement, (err) => {
            if (err) {
              // Ignore "already exists" errors for indexes/triggers
              if (!err.message.includes('already exists') && !err.message.includes('no such table')) {
                console.error(`Schema error at statement ${index + 1}:`, err.message);
                console.error('Statement:', statement.substring(0, 100));
                hasError = true;
                reject(err);
              }
            }
          });
        });

        // Wait a bit for all statements to complete
        setTimeout(() => {
          if (!hasError) {
            resolve();
          }
        }, 100);
      });
    });
  }

  /**
   * Parse SQL statements handling triggers, procedures, etc.
   * Splits by semicolon but ignores semicolons inside BEGIN...END blocks
   */
  _parseSQLStatements(sql) {
    const statements = [];
    let current = '';
    let inTrigger = false;
    let parenDepth = 0;

    const lines = sql.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();

      // Skip comments
      if (trimmed.startsWith('--') || trimmed === '') {
        continue;
      }

      current += line + '\n';

      // Check for trigger/function/procedure start
      if (trimmed.toUpperCase().includes('CREATE TRIGGER') ||
          trimmed.toUpperCase().includes('CREATE FUNCTION') ||
          trimmed.toUpperCase().includes('CREATE PROCEDURE')) {
        inTrigger = true;
      }

      // Count parentheses for BEGIN/END blocks
      if (inTrigger) {
        const openParens = (line.match(/\(/g) || []).length;
        const closeParens = (line.match(/\)/g) || []).length;
        parenDepth += openParens - closeParens;

        // Check for END; which terminates the trigger
        if (trimmed.toUpperCase() === 'END;' || trimmed.toUpperCase().startsWith('END ;')) {
          inTrigger = false;
          parenDepth = 0;
        }
      }

      // Split on semicolon only when not in trigger
      if (!inTrigger && trimmed.endsWith(';')) {
        statements.push(current.trim());
        current = '';
      }
    }

    // Add any remaining
    if (current.trim()) {
      statements.push(current.trim());
    }

    return statements.filter(s => s.length > 0);
  }

  /**
   * Get the database instance (initializes if needed)
   */
  async getDb() {
    if (!this.db) {
      await this.initialize();
    }
    return this.db;
  }

  /**
   * Run a query that returns all rows
   */
  async all(sql, params = []) {
    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  /**
   * Run a query that returns a single row
   */
  async get(sql, params = []) {
    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  /**
   * Run an insert/update/delete query
   */
  async run(sql, params = []) {
    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  /**
   * Execute multiple queries in a transaction
   */
  async transaction(callback) {
    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        try {
          const result = callback(this);
          db.run('COMMIT');
          resolve(result);
        } catch (err) {
          db.run('ROLLBACK');
          reject(err);
        }
      });
    });
  }

  /**
   * Close the database connection
   */
  async close() {
    if (this.db) {
      return new Promise((resolve, reject) => {
        this.db.close((err) => {
          if (err) reject(err);
          else {
            console.log('Database connection closed');
            resolve();
          }
        });
      });
    }
  }

  /**
   * Initialize default user profile data
   */
  async initializeUserProfile(profile) {
    const defaults = {
      name: profile.name || 'Krishna Kant Sharma',
      experience_years: profile.experienceYears || 7,
      expected_salary_lpa: profile.expectedSalaryLpa || 12,
      notice_period_days: profile.noticePeriodDays || 15,
      location: profile.location || 'Noida',
      skills: JSON.stringify(profile.skills || [
        'React Native', 'Android', 'TypeScript', 'JavaScript',
        'Redux', 'Jest', 'Bluetooth', 'Camera2'
      ]),
      projects: JSON.stringify(profile.projects || [
        { name: 'Tax India AI', tech: ['React.js', 'TypeScript'] },
        { name: 'Genpedien', tech: ['React.js', 'Zustand'] },
        { name: 'HPU App', tech: ['React Native', 'TypeScript'] }
      ]),
      email: profile.email || 'krishnaSharmabca@gmail.com',
      phone: profile.phone || '+91-7464831696',
      education: profile.education || 'Bachelor of Computer Applications (BCA) — D.B.R.A.U University, Agra — 2014',
      work_experience: JSON.stringify(profile.workExperience || [
        { company: 'Expedien e-Solution', role: 'Senior Developer', years: 7, projects: ['Tax India AI', 'Genpedien', 'HPU / Luvas / MLSU / RTU Academic Apps'] }
      ])
    };

    for (const [key, value] of Object.entries(defaults)) {
      await this.run(
        `INSERT OR IGNORE INTO user_profile (key, value) VALUES (?, ?)`,
        [key, value]
      );
    }

    console.log('✅ User profile initialized');
  }

  /**
   * Get user profile value
   */
  async getProfile(key) {
    const row = await this.get('SELECT value FROM user_profile WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  /**
   * Set user profile value
   */
  async setProfile(key, value) {
    await this.run(
      `INSERT OR REPLACE INTO user_profile (key, value, updated_date) VALUES (?, ?, datetime('now'))`,
      [key, value]
    );
  }

  /**
   * Get full user profile as object
   */
  async getFullProfile() {
    const rows = await this.all('SELECT key, value FROM user_profile');
    const profile = {};
    for (const row of rows) {
      try {
        // Try to parse JSON values
        profile[row.key] = JSON.parse(row.value);
      } catch {
        profile[row.key] = row.value;
      }
    }
    return profile;
  }
}

// Export singleton instance
const database = new Database();

module.exports = { Database, database };