/**
 * 获取趋势报告的命令行工具
 * 用法: node src/get-trending.js
 */

const StarTracker = require('./tracker');

async function main() {
  const tracker = new StarTracker();
  await tracker.initDatabase();
  
  const trending = tracker.getTopTrending(7);
  
  if (trending.length === 0) {
    console.log(JSON.stringify([]));
    return;
  }
  
  // 格式化输出
  const output = trending.map((item, i) => ({
    rank: i + 1,
    name: item.full_name,
    growth: item.growth,
    start_stars: item.start_stars,
    end_stars: item.end_stars
  }));
  
  console.log(JSON.stringify(output, null, 2));
}

main().catch(console.error);
