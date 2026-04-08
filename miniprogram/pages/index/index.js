const {
  createEngine,
  enterMainLoop,
  advanceStory,
  rollbackToNode,
  consumeRollback,
  getRollbackOffer,
  exportMeta
} = require("../../utils/story-engine");
const {
  STORAGE_KEY,
  normalizeRuntimeConfig,
  getModeLabel,
  isValidRewriteMode
} = require("../../utils/runtime-config");
const {
  buildBaseViewModel,
  enhanceViewModel
} = require("../../utils/rewrite-service");

Page({
  data: {
    screen: "home",
    statusLine: "",
    undercurrent: [],
    openingTitle: "",
    openingText: "",
    narrativeText: "",
    choices: [],
    selectedChoiceIndex: -1,
    freeformInput: "",
    safetyWarning: "",
    timelineOpen: false,
    rollbackItems: [],
    paymentSheetVisible: false,
    paymentTarget: null,
    paymentLabel: "",
    paymentHint: "",
    endingText: "",
    endingKeywords: [],
    shareLine: "",
    lifeLabel: "",
    modeSelected: false,
    rewriteMode: "",
    rewriteModeLabel: "先选择一种文本模式",
    rewriteProvider: "mock"
  },

  onLoad() {
    this.renderRevision = 0;
    this.loadRuntimeConfig();
    this.resetToModeSelection();
  },

  onShareAppMessage() {
    return {
      title: this.data.shareLine || "人生无法选择开局，但你可以决定走向。",
      path: "/pages/index/index"
    };
  },

  resetToModeSelection() {
    this.engine = null;
    wx.removeStorageSync("life-session");
    this.setData({
      screen: "home",
      statusLine: "",
      undercurrent: [],
      openingTitle: "",
      openingText: "",
      narrativeText: "",
      choices: [],
      selectedChoiceIndex: -1,
      freeformInput: "",
      safetyWarning: "",
      timelineOpen: false,
      rollbackItems: [],
      paymentSheetVisible: false,
      paymentTarget: null,
      paymentLabel: "",
      paymentHint: "",
      endingText: "",
      endingKeywords: [],
      shareLine: "",
      lifeLabel: ""
    });
  },

  loadRuntimeConfig() {
    const app = getApp();
    const rawRuntimeConfig = wx.getStorageSync(STORAGE_KEY) || null;
    const migratedRuntimeConfig =
      rawRuntimeConfig &&
      typeof rawRuntimeConfig === "object" &&
      rawRuntimeConfig.provider === "mock"
        ? Object.assign({}, rawRuntimeConfig, { provider: "cloud_proxy" })
        : rawRuntimeConfig;
    const hasStoredMode =
      migratedRuntimeConfig &&
      typeof migratedRuntimeConfig === "object" &&
      isValidRewriteMode(migratedRuntimeConfig.rewriteMode);
    const runtimeConfig = normalizeRuntimeConfig(
      hasStoredMode ? migratedRuntimeConfig : app.globalData.runtimeConfig || null
    );
    app.globalData.runtimeConfig = runtimeConfig;
    this.runtimeConfig = runtimeConfig;
    if (migratedRuntimeConfig) {
      wx.setStorageSync(STORAGE_KEY, runtimeConfig);
    }
    this.syncConfigToData(hasStoredMode);
  },

  persistRuntimeConfig() {
    const app = getApp();
    this.runtimeConfig = normalizeRuntimeConfig(this.runtimeConfig);
    app.globalData.runtimeConfig = this.runtimeConfig;
    wx.setStorageSync(STORAGE_KEY, this.runtimeConfig);
    this.syncConfigToData(true);
  },

  syncConfigToData(modeSelected) {
    const config = normalizeRuntimeConfig(this.runtimeConfig);
    const selected =
      typeof modeSelected === "boolean" ? modeSelected : this.data.modeSelected;
    this.setData({
      modeSelected: selected,
      rewriteMode: selected ? config.rewriteMode : "",
      rewriteModeLabel: selected ? getModeLabel(config.rewriteMode) : "先选择一种文本模式",
      rewriteProvider: config.provider
    });
  },

  persistEngine() {
    if (!this.engine) {
      return;
    }
    const app = getApp();
    const meta = exportMeta(this.engine);
    app.globalData.engineMeta = meta;
    wx.setStorageSync("life-meta", meta);
    wx.setStorageSync("life-session", this.engine);
  },

  async refreshViewFromEngine() {
    if (!this.engine || !this.engine.run) {
      return;
    }
    const revision = (this.renderRevision || 0) + 1;
    this.renderRevision = revision;
    const baseView = buildBaseViewModel(this.engine, this.runtimeConfig);
    this.syncFromView(baseView);
    const enhancedView = await enhanceViewModel(
      this.engine,
      baseView,
      this.runtimeConfig
    );
    if (revision !== this.renderRevision) {
      return;
    }
    this.syncFromView(enhancedView);
  },

  syncFromView(viewModel) {
    if (!viewModel) {
      return;
    }
    const run = this.engine.run;
    const offer = getRollbackOffer(this.engine);
    const rollbackItems = run.rollbackEntries
      .slice()
      .reverse()
      .map((entry) => ({
        nodeId: entry.nodeId,
        title: entry.title,
        summary: entry.summary,
        label: offer.free ? "首次回退免费" : `${offer.price.toFixed(2)} 元`
      }));

    this.setData({
      screen: viewModel.screen,
      statusLine: viewModel.statusLine,
      undercurrent: viewModel.undercurrent,
      openingTitle: viewModel.openingTitle,
      openingText: viewModel.openingText,
      narrativeText: viewModel.narrativeText,
      choices: viewModel.choices,
      selectedChoiceIndex: -1,
      freeformInput: "",
      safetyWarning: viewModel.safetyWarning,
      rollbackItems,
      endingText: viewModel.endingText,
      endingKeywords: viewModel.endingKeywords,
      shareLine: viewModel.shareLine,
      lifeLabel: viewModel.lifeLabel,
      rewriteMode: viewModel.rewriteMode,
      rewriteModeLabel: getModeLabel(viewModel.rewriteMode),
      rewriteProvider: viewModel.rewriteProvider,
      modeSelected: true
    });
  },

  startLife() {
    if (!this.data.modeSelected) {
      wx.showToast({
        title: "先选一种文本模式",
        icon: "none"
      });
      return;
    }

    this.setData({
      screen: "loading",
      timelineOpen: false,
      paymentSheetVisible: false
    });

    setTimeout(() => {
      const app = getApp();
      const meta = app.globalData.engineMeta || wx.getStorageSync("life-meta") || null;
      this.engine = createEngine(meta);
      this.persistEngine();
      this.refreshViewFromEngine();
    }, 1200);
  },

  continueOpening() {
    if (!this.engine) {
      return;
    }
    this.engine = enterMainLoop(this.engine);
    this.persistEngine();
    this.refreshViewFromEngine();
  },

  selectChoice(event) {
    const index = Number(event.currentTarget.dataset.index);
    this.setData({
      selectedChoiceIndex: index
    });
  },

  onInputChange(event) {
    this.setData({
      freeformInput: event.detail.value
    });
  },

  submitTurn() {
    if (!this.engine || !this.engine.run || !this.engine.run.currentNode) {
      return;
    }

    const selectedChoice =
      this.data.selectedChoiceIndex > -1
        ? this.data.choices[this.data.selectedChoiceIndex]
        : "";
    const freeformText = String(this.data.freeformInput || "").trim();

    if (!selectedChoice && !freeformText) {
      wx.showToast({
        title: "先给这段人生一点回应",
        icon: "none"
      });
      return;
    }

    this.engine = advanceStory(this.engine, {
      choiceLabel: selectedChoice,
      freeformText
    });
    this.persistEngine();
    this.refreshViewFromEngine();
  },

  toggleTimeline() {
    this.setData({
      timelineOpen: !this.data.timelineOpen
    });
  },

  closeTimeline() {
    this.setData({
      timelineOpen: false
    });
  },

  askRollback(event) {
    const nodeId = event.currentTarget.dataset.nodeId;
    const item = this.data.rollbackItems.find((entry) => entry.nodeId === nodeId);
    if (!item) {
      return;
    }
    const offer = getRollbackOffer(this.engine);
    this.setData({
      paymentSheetVisible: true,
      paymentTarget: nodeId,
      paymentLabel: offer.free ? "首次回退免费" : `${offer.price.toFixed(2)} 元回到这里`,
      paymentHint: offer.free
        ? "你会回到这个命运节点，再走一次不同的路。"
        : "这里先用支付占位模拟，后续可以接微信支付。"
    });
  },

  cancelRollback() {
    this.setData({
      paymentSheetVisible: false,
      paymentTarget: null
    });
  },

  confirmRollback() {
    if (!this.engine || !this.data.paymentTarget) {
      return;
    }
    this.engine = consumeRollback(this.engine);
    this.engine = rollbackToNode(this.engine, this.data.paymentTarget);
    this.persistEngine();
    this.refreshViewFromEngine();
    this.setData({
      paymentSheetVisible: false,
      paymentTarget: null,
      timelineOpen: false
    });
    wx.showToast({
      title: "你回到了那个节点",
      icon: "none"
    });
  },

  restartLife() {
    const app = getApp();
    const meta = this.engine ? exportMeta(this.engine) : app.globalData.engineMeta || null;
    app.globalData.engineMeta = meta;
    wx.setStorageSync("life-meta", meta);
    wx.removeStorageSync("life-session");
    this.setData({
      screen: "home",
      timelineOpen: false,
      paymentSheetVisible: false,
      selectedChoiceIndex: -1,
      freeformInput: ""
    });
    this.engine = null;
    this.syncConfigToData(true);
  },

  setRewriteMode(event) {
    const mode = event.currentTarget.dataset.mode;
    const nextConfig = Object.assign({}, this.runtimeConfig, { rewriteMode: mode });
    if (mode === "ai_rewrite" && (!nextConfig.provider || nextConfig.provider === "mock")) {
      nextConfig.provider = "cloud_proxy";
    }
    this.runtimeConfig = normalizeRuntimeConfig(
      nextConfig
    );
    this.persistRuntimeConfig();
    if (this.engine) {
      this.refreshViewFromEngine();
    }
  }
});
