/**
 * GitHub Star Hunter - 主入口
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
    const results = await this.tracker.trackAll();
    const trending = this.tracker.getTopTrending(7);
    await this.notifier.sendReport(results, trending);
    console.log('✅ 完成！');
  }

  startCron() {
    cron.schedule(config.cron.trackSchedule, () => this.runOnce());
    console.log(`⏰ 定时任务已启动 (${config.cron.trackSchedule})`);
  }

  showStats() {
    const stats = this.tracker.getAllStats();
    console.log('\n📊 仓库统计:');
    for (const s of stats) {
      console.log(`${s.full_name}: ${s.current_stars || 0} ⭐ (${s.record_count} 条记录)`);
    }
  }

  /**
   * 显示最近一周上升趋势最快的 Top10
   */
  showTopTrending(days = 7) {
    const trending = this.tracker.getTopTrending(days);
    console.log(`\n📈 最近 ${days} 天上升趋势 Top10:`);
    console.log('━━━━━━━━━━━━━━━━━━━━');
    
    if (trending.length === 0) {
      console.log('暂无数据，请先运行追踪 (npm run track)');
      return [];
    }
    
    trending.forEach((item, i) => {
      console.log(`${i + 1}. ${item.full_name}`);
      console.log(`   ${item.start_stars} → ${item.end_stars} ⭐ (+${item.growth})`);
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
  } else if (args.includes('--stats')) {
    app.showStats();
  } else if (args.includes('--trending')) {
    app.showTopTrending();
  } else {
    await app.runOnce();
    app.showStats();
    app.showTopTrending();
  }
}

main().catch(console.error);
