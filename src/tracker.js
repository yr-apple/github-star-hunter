/**
 * GitHub Star Hunter - 核心追踪模块
 */

const { Octokit } = require('@octokit/rest');
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const config = require('../config');
const TrendingHunter = require('./trending');

class StarTracker {
  constructor() {
    this.octokit = new Octokit({ auth: config.github.token });
    this.dbPath = path.resolve(__dirname, '..', config.database.path);
    this.db = null;
    this.requestCount = 0;
    this.startTime = Date.now();
    this.trendingHunter = new TrendingHunter();
  }

  async initDatabase() {
    const SQL = await initSqlJs();
    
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
        stars INTEGER DEFAULT 0,
        trending_rank INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    this.db.run(`
      CREATE TABLE IF NOT EXISTS star_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        repo_id INTEGER NOT NULL,
        stars INTEGER NOT NULL,
        trending_rank INTEGER DEFAULT 0,
        recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    this.saveDatabase();
    console.log(`📦 数据库初始化完成`);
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
      return null;
    }
  }

  async addAndTrackRepos(repos) {
    console.log(`\n🚀 开始追踪 ${repos.length} 个仓库...`);
    
    const results = [];
    
    for (let i = 0; i < repos.length; i++) {
      const { owner, repo, stars, url } = repos[i];
      
      // 获取最新 Stars
      const currentStars = await this.getStarCount(owner, repo);
      if (currentStars === null) continue;
      
      // 添加/更新仓库
      const exists = this.db.exec(`SELECT id FROM repositories WHERE full_name = '${owner}/${repo}'`);
      
      if (exists.length === 0) {
        this.db.run(`INSERT INTO repositories (owner, repo, full_name, stars, trending_rank) 
                     VALUES ('${owner}', '${repo}', '${owner}/${repo}', ${currentStars}, ${i + 1})`);
      } else {
        this.db.run(`UPDATE repositories SET stars = ${currentStars}, trending_rank = ${i + 1} 
                     WHERE full_name = '${owner}/${repo}'`);
      }
      
      // 记录历史
      const repoResult = this.db.exec(`SELECT id FROM repositories WHERE full_name = '${owner}/${repo}'`);
      if (repoResult.length > 0) {
        const repoId = repoResult[0].values[0][0];
        this.db.run(`INSERT INTO star_history (repo_id, stars, trending_rank) 
                     VALUES (${repoId}, ${currentStars}, ${i + 1})`);
      }
      
      console.log(`⭐ ${owner}/${repo}: ${currentStars} (#${i + 1})`);
      results.push({ owner, repo, stars: currentStars, trendingRank: i + 1 });
      
      // 避免限流
      await new Promise(r => setTimeout(r, config.cron.intervalMs));
    }
    
    this.saveDatabase();
    console.log(`\n✅ 完成 ${results.length} 个仓库`);
    return results;
  }

  /**
   * 获取最近3天上升趋势 Top10
   */
  getTopTrending(days = 3) {
    // 先获取所有仓库
    const repos = this.db.exec('SELECT id, owner, repo, full_name FROM repositories');
    if (repos.length === 0) return [];
    
    const columns = repos[0].columns;
    const repoList = repos[0].values.map(row => {
      const obj = {};
      columns.forEach((col, i) => obj[col] = row[i]);
      return obj;
    });
    
    const trending = [];
    
    for (const repo of repoList) {
      // 获取时间段内的数据
      const endResult = this.db.exec(`
        SELECT stars, trending_rank 
        FROM star_history 
        WHERE repo_id = ${repo.id} 
        ORDER BY recorded_at DESC LIMIT 1
      `);
      
      const startResult = this.db.exec(`
        SELECT stars, trending_rank 
        FROM star_history 
        WHERE repo_id = ${repo.id} 
        AND recorded_at >= datetime('now', '-' || ${days} || ' days')
        ORDER BY recorded_at ASC LIMIT 1
      `);
      
      if (endResult.length > 0 && startResult.length > 0) {
        const endStars = endResult[0].values[0][0];
        const endRank = endResult[0].values[0][1];
        const startStars = startResult[0].values[0][0];
        const startRank = startResult[0].values[0][1];
        
        trending.push({
          full_name: repo.full_name,
          owner: repo.owner,
          repo: repo.repo,
          start_stars: startStars,
          end_stars: endStars,
          growth: endStars - startStars,
          rank_change: startRank - endRank
        });
      }
    }
    
    // 按增长排序
    trending.sort((a, b) => b.growth - a.growth);
    
    return trending.slice(0, 10);
  }

  /**
   * 获取今日 Trending Top10
   */
  getTodayTrending() {
    const result = this.db.exec(`
      SELECT full_name, owner, repo, stars, trending_rank
      FROM repositories
      ORDER BY trending_rank ASC
      LIMIT 10
    `);
    
    if (result.length === 0) return [];
    
    const columns = result[0].columns;
    return result[0].values.map((row, i) => {
      const obj = {};
      columns.forEach((col, idx) => obj[col] = row[idx]);
      return obj;
    });
  }
}

module.exports = StarTracker;
