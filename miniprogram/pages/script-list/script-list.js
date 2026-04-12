/**
 * 剧本列表页
 */

const { getScriptsByCategory, CATEGORIES } = require('../../data/scripts');

Page({
  data: {
    category: null,
    categoryName: '',
    scripts: []
  },

  onLoad(options) {
    const categoryId = options.category;
    const category = CATEGORIES.find(c => c.id === categoryId);
    const scripts = getScriptsByCategory(categoryId);

    this.setData({
      category: categoryId,
      categoryName: category ? category.name : '',
      scripts
    });
  },

  // 点击剧本，跳转到聊天页面
  onScriptTap(e) {
    const scriptId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/chat/chat?scriptId=${scriptId}`
    });
  }
});
