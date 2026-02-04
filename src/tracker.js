/**
 * GitHub Star Hunter - 核心追踪模块
 */

const { Octokit } = require('@octokit/rest');
const Database = require('better-sqlite3');
const path = require('path');
const config = require('../config');

class StarTracker {
  constructor() {
    this.octokit = new Octokit({ auth: config.github.token });
    this.db = this.initDatabase();
    this.requestCount = 0;
    this.startTime = Date.now();
  }

  initDatabase() {
    const dbPath = path.resolve(__dirname, '..', config.database.path);
    const db = new Database(dbPath);
    
    db.exec(`
      CREATE TABLE IF NOT EXISTS repositories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner TEXT NOT NULL, repo TEXT NOT NULL,
        full_name TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS star_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        repo_id INTEGER NOT NULL, stars INTEGER NOT NULL,
        recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (repo_id) REFERENCES repositories(id)
      );
      CREATE INDEX IF NOT EXISTS idx_star_history_repo ON star_history(repo_id);
      CREATE INDEX IF NOT EXISTS idx_star_history_time ON star_history(recorded_at);
    `);
    
    console.log(`📦 数据库: ${dbPath}`);
    return db;
  }

  checkRateLimit() {
    const hourMs = 3600000;
    if (Date.now() - this.startTime > hourMs) {
      this.requestCount = 0;
      this.startTime = Date.now();
    }
    return this.requestCount >= config.rateLimit.maxRequestsPerHour;
  }

  async getStarCount(owner, repo) {
    if (this.checkRateLimit()) {
      console.log('⚠️ API 限流');
      return null;
    }
    try {
      const { data } = await this.octokit.repos.get({ owner, repo });
      this.requestCount++;
      return data.stargazers_count;
    } catch (error) {
      console.error(`❌ ${owner}/${repo}:`, error.message);
      return null;
    }
  }

  addRepository(owner, repo) {
    const fullName = `${owner}/${repo}`;
    this.db.prepare('INSERT OR IGNORE INTO repositories (owner, repo, full_name) VALUES (?, ?, ?)')
      .run(owner, repo, fullName);
  }

  async recordStars(owner, repo) {
    const stars = await this.getStarCount(owner, repo);
    if (stars === null) return null;
    
    this.addRepository(owner, repo);
    const repoId = this.db.prepare('SELECT id FROM repositories WHERE full_name = ?').get(`${owner}/${repo}`)?.id;
    
    if (repoId) {
      this.db.prepare('INSERT INTO star_history (repo_id, stars) VALUES (?, ?)').run(repoId, stars);
    }
    
    console.log(`⭐ ${owner}/${repo}: ${stars}`);
    return { owner, repo, stars };
  }

  async trackAll() {
    console.log('\n🚀 开始追踪 GitHub Star...');
    const results = [];
    for (const repo of config.github.repos) {
      const [owner, repoName] = repo.split('/');
      const result = await this.recordStars(owner, repoName);
      if (result) results.push(result);
      await new Promise(r => setTimeout(r, config.cron.intervalMs));
    }
    console.log(`\n✅ 完成 ${results.length} 个仓库`);
    return results;
  }

  getAllStats() {
    return this.db.prepare(`
      SELECT r.full_name,
        (SELECT stars FROM star_history WHERE repo_id = r.id ORDER BY recorded_at DESC LIMIT 1) as current_stars,
        (SELECT COUNT(*) FROM star_history WHERE repo_id = r.id) as record_count
      FROM repositories r
    `).all();
  }
}

module.exports = StarTracker;
