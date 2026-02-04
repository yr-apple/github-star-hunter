/**
 * GitHub Star Hunter - 核心追踪模块 (纯 JS 版本)
 */

const { Octokit } = require('@octokit/rest');
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const config = require('../config');

class StarTracker {
  constructor() {
    this.octokit = new Octokit({ auth: config.github.token });
    this.dbPath = path.resolve(__dirname, '..', config.database.path);
    this.db = null;
    this.requestCount = 0;
    this.startTime = Date.now();
  }

  async initDatabase() {
    const SQL = await initSqlJs();
    
    // 加载现有数据库或创建新的
    if (fs.existsSync(this.dbPath)) {
      const fileBuffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      this.db = new SQL.Database();
    }
    
    // 创建表
    this.db.run(`
      CREATE TABLE IF NOT EXISTS repositories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner TEXT NOT NULL, 
        repo TEXT NOT NULL,
        full_name TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    this.db.run(`
      CREATE TABLE IF NOT EXISTS star_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        repo_id INTEGER NOT NULL,
        stars INTEGER NOT NULL,
        recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    this.saveDatabase();
    console.log(`📦 数据库初始化完成: ${this.dbPath}`);
  }

  saveDatabase() {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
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
    const exists = this.db.exec(`SELECT id FROM repositories WHERE full_name = '${fullName}'`);
    if (exists.length === 0) {
      this.db.run(`INSERT INTO repositories (owner, repo, full_name) VALUES ('${owner}', '${repo}', '${fullName}')`);
      this.saveDatabase();
    }
  }

  async recordStars(owner, repo) {
    const stars = await this.getStarCount(owner, repo);
    if (stars === null) return null;
    
    this.addRepository(owner, repo);
    const result = this.db.exec(`SELECT id FROM repositories WHERE full_name = '${owner}/${repo}'`);
    
    if (result.length > 0) {
      const repoId = result[0].values[0][0];
      this.db.run(`INSERT INTO star_history (repo_id, stars) VALUES (${repoId}, ${stars})`);
      this.saveDatabase();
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
    const result = this.db.exec(`
      SELECT r.full_name,
        (SELECT stars FROM star_history WHERE repo_id = r.id ORDER BY recorded_at DESC LIMIT 1) as current_stars,
        (SELECT COUNT(*) FROM star_history WHERE repo_id = r.id) as record_count
      FROM repositories r
    `);
    
    if (result.length === 0) return [];
    
    const columns = result[0].columns;
    return result[0].values.map(row => {
      const obj = {};
      columns.forEach((col, i) => obj[col] = row[i]);
      return obj;
    });
  }

  /**
   * 获取最近一周上升趋势最快的 Top10 仓库
   */
  getTopTrending(days = 7) {
    // 先获取所有仓库
    const repos = this.db.exec(`SELECT id, owner, repo, full_name FROM repositories`);
    if (repos.length === 0) return [];
    
    const columns = repos[0].columns;
    const repoList = repos[0].values.map(row => {
      const obj = {};
      columns.forEach((col, i) => obj[col] = row[i]);
      return obj;
    });
    
    const trending = [];
    
    for (const repo of repoList) {
      // 获取开始和结束的 stars
      const endResult = this.db.exec(`
        SELECT stars FROM star_history 
        WHERE repo_id = ${repo.id} 
        ORDER BY recorded_at DESC LIMIT 1
      `);
      
      const startResult = this.db.exec(`
        SELECT stars FROM star_history 
        WHERE repo_id = ${repo.id} 
        AND recorded_at >= datetime('now', '-' || ${days} || ' days')
        ORDER BY recorded_at ASC LIMIT 1
      `);
      
      if (endResult.length > 0 && startResult.length > 0) {
        const endStars = endResult[0].values[0][0];
        const startStars = startResult[0].values[0][0];
        
        trending.push({
          full_name: repo.full_name,
          owner: repo.owner,
          repo: repo.repo,
          start_stars: startStars,
          end_stars: endStars,
          growth: endStars - startStars
        });
      }
    }
    
    // 按增长排序
    trending.sort((a, b) => b.growth - a.growth);
    
    return trending.slice(0, 10);
  }
}

module.exports = StarTracker;
