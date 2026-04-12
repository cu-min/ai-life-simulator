/**
 * 首页 - 剧本分类选择
 */

const { CATEGORIES, getRecommendedScripts } = require('../../data/scripts');

Page({
  data: {
    categories: [],
    recommendedScripts: []
  },

  onLoad() {
    const raw = getRecommendedScripts(3);
    // 为每个推荐剧本生成钩子文案（取开局第一句，截取前20字）
    const recommendedScripts = raw.map(s => ({
      id: s.id,
      emoji: s.emoji,
      title: s.title,
      hook: s.opening && s.opening[0]
        ? s.opening[0].slice(0, 20)
        : s.tags && s.tags[0] || ''
    }));

    this.setData({
      categories: CATEGORIES,
      recommendedScripts
    });
  },

  // 点击分类，跳转到剧本列表
  onCategoryTap(e) {
    const categoryId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/script-list/script-list?category=${categoryId}`
    });
  },

  // 点击推荐剧本，直接进入聊天
  onScriptTap(e) {
    const scriptId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/chat/chat?scriptId=${scriptId}`
    });
  },

  onPrivacyTap() {
    wx.navigateTo({ url: '/pages/privacy/privacy' });
  },

  onAgreementTap() {
    wx.navigateTo({ url: '/pages/agreement/agreement' });
  }
});
