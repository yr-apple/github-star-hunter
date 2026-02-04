/**
 * GitHub Star Hunter - Telegram 通知模块
 */

const config = require('../config');

class TelegramNotifier {
  constructor() {
    this.apiUrl = `https://api.telegram.org/bot${config.telegram.botToken}`;
  }

  async sendMessage(text) {
    try {
      const res = await fetch(`${this.apiUrl}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: config.telegram.chatId, text, parse_mode: 'Markdown' })
      });
      return res.ok;
    } catch (e) {
      console.error('❌ Telegram 错误:', e.message);
      return false;
    }
  }

  /**
   * 格式化追踪结果
   */
  formatResults(results) {
    if (!results || results.length === 0) return '';
    
    let msg = `📊 **今日追踪**\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    
    results.forEach((item, i) => {
      msg += `${i + 1}. \`${item.owner}/${item.repo}\`\n`;
      msg += `   ⭐ ${item.stars} (#${item.trendingRank})\n`;
    });
    
    return msg;
  }

  /**
   * 格式化今日 Trending
   */
  formatTodayTrending(today) {
    if (!today || today.length === 0) return '';
    
    let msg = `\n\n🔥 **今日 GitHub Trending Top10**\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    
    today.forEach((item, i) => {
      msg += `${i + 1}. \`${item.full_name}\`\n`;
      msg += `   ⭐ ${item.stars} (#${item.trending_rank})\n`;
    });
    
    return msg;
  }

  /**
   * 格式化最近3天上升趋势 Top10
   */
  formatTopTrending(trending, days = 3) {
    if (!trending || trending.length === 0) {
      return `\n\n📈 **最近 ${days} 天趋势**\n暂无足够数据`;
    }
    
    let msg = `\n\n📈 **最近 ${days} 天上升趋势 Top10**\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    
    trending.forEach((item, i) => {
      msg += `${i + 1}. \`${item.full_name}\`\n`;
      msg += `   📈 +${item.growth} ⭐ ${item.start_stars} → ${item.end_stars}\n`;
      if (item.rank_change > 0) {
        msg += `   🔺 排名上升 ${item.rank_change} 位\n`;
      }
    });
    
    return msg;
  }

  async sendReport(results, todayTrending = [], topTrending = []) {
    const msg = 
      this.formatResults(results) + 
      this.formatTodayTrending(todayTrending) + 
      this.formatTopTrending(topTrending) +
      `\n\n🕐 ${new Date().toLocaleString('zh-CN')}`;
    
    return await this.sendMessage(msg);
  }
}

module.exports = TelegramNotifier;
