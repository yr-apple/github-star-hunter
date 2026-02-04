/**
 * GitHub Star Hunter - Trending 获取模块
 * 使用 GitHub Search API
 */

class TrendingHunter {
  constructor() {
    this.apiUrl = 'https://api.github.com/search/repositories';
  }

  /**
   * 获取最近创建的热门仓库（Trending 替代方案）
   */
  async getTrending(since = 'daily') {
    // 计算日期
    const now = new Date();
    const date = new Date(now.setDate(now.getDate() - 1));
    const dateStr = date.toISOString().split('T')[0];
    
    console.log(`🔍 搜索 GitHub Trending (created:>=${dateStr})...`);
    
    try {
      // 按 stars 降序排列，获取最近创建且 stars 多的仓库
      const query = `created:>=${dateStr} sort:stars`;
      const url = `${this.apiUrl}?q=${encodeURIComponent(query)}&per_page=30`;
      
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'GitHub-Star-Hunter'
        }
      });
      
      if (!response.ok) {
        console.log(`❌ API 返回: ${response.status}`);
        return [];
      }
      
      const data = await response.json();
      
      if (!data.items || data.items.length === 0) {
        console.log('❌ 无搜索结果');
        return [];
      }
      
      const repos = data.items.map((item, i) => ({
        fullName: item.full_name,
        owner: item.owner.login,
        repo: item.name,
        stars: item.stargazers_count,
        url: item.html_url,
        description: item.description,
        language: item.language,
        trendingRank: i + 1
      }));
      
      console.log(`✅ 获取到 ${repos.length} 个仓库`);
      return repos.slice(0, 20); // 最多20个
      
    } catch (error) {
      console.error(`❌ 获取失败:`, error.message);
      return [];
    }
  }
}

module.exports = TrendingHunter;
