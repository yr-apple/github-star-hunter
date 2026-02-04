/**
 * GitHub Star Hunter - 配置文件
 */

const config = {
  github: {
    repos: [
      'facebook/react',
      'vuejs/core',
      'yr-apple/local-file-manager',
      'yr-apple/WAAudio-demo'
    ],
    token: process.env.GITHUB_TOKEN || ''
  },
  database: { path: './data/stars.db' },
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '8227853826:AAHdrzmNrWb7eZ7Bql2CfAmSuWMfhcpn4iU',
    chatId: process.env.TELEGRAM_CHAT_ID || '8566423476'
  },
  cron: {
    trackSchedule: '0 9 * * *',
    intervalMs: 1000
  },
  rateLimit: { maxRequestsPerHour: 50 }
};

module.exports = config;
