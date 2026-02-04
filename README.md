# GitHub Star Hunter

🌟 自动追踪 GitHub 仓库的 Star 增长趋势

## 使用

```bash
cd ~/workspace/github-star-hunter
npm install
npm run track   # 运行一次
npm run cron    # 启动定时（每天 9:00）
npm run stats   # 查看统计
```

## 配置

编辑 `config.js` 修改追踪的仓库列表。

## 依赖

- @octokit/rest
- better-sqlite3
- node-cron

⭐
