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
      const r = await res.json();
      if (!r.ok) console.error('❌ Telegram:', r.description);
      return r.ok;
    } catch (e) {
      console.error('❌ Telegram 错误:', e.message);
      return false;
    }
  }

  formatReport(results) {
    let msg = `📊 **GitHub Star 追踪报告**\n━━━━━━━━━━━━━━━━━━━━\n\n`;
    for (const repo of results) {
      msg += `⭐ **${repo.owner}/${repo.repo}**\n   Stars: ${repo.stars}\n\n`;
    }
    msg += `━━━━━━━━━━━━━━━━━━━━\n🕐 ${new Date().toLocaleString('zh-CN')}`;
    return msg;
  }

  /**
   * 格式化趋势报告
   */
  formatTrending(trending, days = 7) {
    if (!trending || trending.length === 0) {
      return '';
    }
    
    let msg = `\n\n📈 **最近 ${days} 天上升趋势 Top${trending.length}**\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━\n`;
    
    trending.forEach((item, i) => {
      msg += `${i + 1}. ${item.owner}/${item.repo}\n`;
      msg += `   📈 +${item.growth} ⭐ (${item.start_stars} → ${item.end_stars})\n`;
    });
    
    msg += `━━━━━━━━━━━━━━━━━━━━`;
    return msg;
  }

  async sendReport(results, trending = []) {
    const msg = this.formatReport(results) + this.formatTrending(trending);
    return await this.sendMessage(msg);
  }
}

module.exports = TelegramNotifier;
