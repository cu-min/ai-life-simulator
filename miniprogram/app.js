const {
  STORAGE_KEY,
  normalizeRuntimeConfig
} = require("./utils/runtime-config");

App({
  globalData: {
    engineMeta: null,
    runtimeConfig: normalizeRuntimeConfig()
  },
  onLaunch() {
    try {
      if (wx.cloud) {
        wx.cloud.init({
          env: wx.cloud.DYNAMIC_CURRENT_ENV,
          traceUser: true
        });
      }
      const meta = wx.getStorageSync("life-meta");
      if (meta) {
        this.globalData.engineMeta = meta;
      }
      const runtimeConfig = wx.getStorageSync(STORAGE_KEY);
      this.globalData.runtimeConfig = normalizeRuntimeConfig(runtimeConfig);
    } catch (error) {
      this.globalData.engineMeta = null;
      this.globalData.runtimeConfig = normalizeRuntimeConfig();
    }
  }
});
