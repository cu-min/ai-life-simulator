App({
  globalData: {},

  onLaunch() {
    console.log('App onLaunch');

    // 初始化云开发
    if (wx.cloud) {
      wx.cloud.init({
        env: wx.cloud.DYNAMIC_CURRENT_ENV,
        traceUser: true
      });
      console.log('云开发初始化成功');
    }
  }
});
