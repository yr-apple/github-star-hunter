#!/usr/bin/env node
/**
 * GitHub Star Hunter - 趋势获取工具
 * 用于在汇报中快速获取 Top10 趋势
 */

const fs = require('fs');
const path = require('path');

async function getTrendingReport() {
  const dbPath = path.resolve(__dirname, '..', 'data', 'stars.db');
  
  // 检查数据库是否存在
  if (!fs.existsSync(dbPath)) {
    return { success: false, message: '数据库不存在，请先运行追踪任务' };
  }
  
  try {
    // 加载 sql.js
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs();
    
    const db = new SQL.Database(fs.readFileSync(dbPath));
    
    // 获取仓库列表
    const repos = db.exec('SELECT id, owner, repo, full_name FROM repositories');
    if (repos.length === 0) {
      return { success: false, message: '暂无仓库数据' };
    }
    
    const repoList = repos[0].values.map((row, i) => ({
      id: row[0],
      owner: row[1],
      repo: row[2],
      full_name: row[3]
    }));
    
    const days = 7;
    const trending = [];
    
    for (const repo of repoList) {
      // 获取最新记录
      const endResult = db.exec(`
        SELECT stars FROM star_history 
        WHERE repo_id = ${repo.id} 
        ORDER BY recorded_at DESC LIMIT 1
      `);
      
      // 获取7天前的记录
      const startResult = db.exec(`
        SELECT stars FROM star_history 
        WHERE repo_id = ${repo.id} 
        AND recorded_at >= datetime('now', '-' || ${days} || ' days')
        ORDER BY recorded_at ASC LIMIT 1
      `);
      
      if (endResult.length > 0 && startResult.length > 0) {
        const endStars = endResult[0].values[0][0];
        const startStars = startResult[0].values[0][0];
        
        trending.push({
          name: repo.full_name,
          start_stars: startStars,
          end_stars: endStars,
          growth: endStars - startStars
        });
      }
    }
    
    // 按增长排序
    trending.sort((a, b) => b.growth - a.growth);
    
    return {
      success: true,
      days,
      count: trending.length,
      top10: trending.slice(0, 10)
    };
    
  } catch (error) {
    return { success: false, message: error.message };
  }
}

// 主程序
getTrendingReport().then(result => {
  console.log(JSON.stringify(result, null, 2));
});
