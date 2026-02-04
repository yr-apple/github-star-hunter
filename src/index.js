/**
 * GitHub Star Hunter - 主入口
 */

const StarTracker = require('./tracker');
const TelegramNotifier = require('./telegram');
const cron = require('node-cron');
const config = require('../config');

class App {
  constructor() {
    this.tracker = new StarTracker();
    this.notifier = new TelegramNotifier();
  }

  async runOnce() {
    console.log('\n🚀 GitHub Star Hunter 执行中...');
    const results = await this.tracker.trackAll();
    await this.notifier.sendReport(results);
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
}

const app = new App();
const args = process.argv.slice(2);

if (args.includes('--cron')) {
  app.startCron();
  app.runOnce();
} else if (args.includes('--stats')) {
  app.showStats();
} else {
  app.runOnce().then(() => app.showStats());
}
