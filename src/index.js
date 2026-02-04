/**
 * GitHub Star Hunter - 主入口
 * 
 * 逻辑：
 * 1. 获取今日 GitHub Trending Top20
 * 2. 追踪这些仓库的 Stars
 * 3. 存储到数据库
 * 4. 汇报最近3天上升趋势 Top10
 */

const StarTracker = require('./tracker');
const TelegramNotifier = require('./telegram');
const cron = require('node-cron');
const config = require('../config');

class App {
  constructor() {
    this.tracker = null;
    this.notifier = new TelegramNotifier();
  }

  async init() {
    this.tracker = new StarTracker();
    await this.tracker.initDatabase();
  }

  async runOnce() {
    console.log('\n🚀 GitHub Star Hunter 执行中...');
    
    // 1. 获取今日 Trending
    const trendingRepos = await this.tracker.trendingHunter.getTrending('daily');
    
    // 2. 追踪这些仓库
    const results = await this.tracker.addAndTrackRepos(trendingRepos);
    
    // 3. 发送报告
    const todayTrending = this.tracker.getTodayTrending();
    const topTrending = this.tracker.getTopTrending(3);
    
    await this.notifier.sendReport(results, todayTrending, topTrending);
    
    console.log('\n✅ 完成！');
  }

  startCron() {
    cron.schedule(config.cron.trackSchedule, () => this.runOnce());
    console.log(`⏰ 定时任务已启动 (${config.cron.trackSchedule})`);
  }

  /**
   * 显示今日 Trending
   */
  showTodayTrending() {
    const today = this.tracker.getTodayTrending();
    console.log('\n📊 今日 Trending Top10:');
    console.log('━━━━━━━━━━━━━━━━━━━━');
    
    if (today.length === 0) {
      console.log('暂无数据，请先运行追踪');
      return [];
    }
    
    today.forEach((item, i) => {
      console.log(`${i + 1}. ${item.full_name}`);
      console.log(`   ⭐ ${item.stars} (#${item.trending_rank})`);
    });
    
    return today;
  }

  /**
   * 显示最近3天上升趋势 Top10
   */
  showTopTrending(days = 3) {
    const trending = this.tracker.getTopTrending(days);
    console.log(`\n📈 最近 ${days} 天上升趋势 Top10:`);
    console.log('━━━━━━━━━━━━━━━━━━━━');
    
    if (trending.length === 0) {
      console.log('暂无足够数据，请运行追踪多次');
      return [];
    }
    
    trending.forEach((item, i) => {
      console.log(`${i + 1}. ${item.full_name}`);
      console.log(`   📈 +${item.growth} ⭐ (${item.start_stars} → ${item.end_stars})`);
      if (item.rank_change > 0) {
         console.log(`   🔺 排名上升 ${item.rank_change} 位`);
      }
    });
    
    return trending;
  }
}

async function main() {
  const app = new App();
  await app.init();
  
  const args = process.argv.slice(2);
  
  if (args.includes('--cron')) {
    app.startCron();
    await app.runOnce();
  } else if (args.includes('--today')) {
    app.showTodayTrending();
  } else if (args.includes('--trending')) {
    app.showTopTrending();
  } else {
    await app.runOnce();
    app.showTodayTrending();
    app.showTopTrending();
  }
}

main().catch(console.error);
