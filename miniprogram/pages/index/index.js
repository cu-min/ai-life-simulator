const {
  createEngine,
  hydrateOpening,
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
  getModeLabel
} = require("../../utils/runtime-config");
const {
  buildOpeningErrorState,
  buildContinueErrorState,
  buildPlayingErrorState
} = require("./page-state");

const AI_PENDING_TEXT = "AI 文案生成中，请稍候";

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
    isGenerating: false,
    modeSelected: true,
    rewriteMode: "ai_rewrite",
    rewriteModeLabel: "AI 动态生成",
    rewriteProvider: "cloud_proxy",
    errorNotice: "",
    retryAction: "",
    retryLabel: ""
  },

  onLoad() {
    this.loadRuntimeConfig();
    this.resetHome();
  },

  onShareAppMessage() {
    return {
      title: this.data.shareLine || "平行世界的另一个你",
      path: "/pages/index/index"
    };
  },

  loadRuntimeConfig() {
    const app = getApp();
    const runtimeConfig = normalizeRuntimeConfig(
      wx.getStorageSync(STORAGE_KEY) || app.globalData.runtimeConfig || null
    );
    this.runtimeConfig = runtimeConfig;
    app.globalData.runtimeConfig = runtimeConfig;
    wx.setStorageSync(STORAGE_KEY, runtimeConfig);
    this.setData({
      modeSelected: true,
      rewriteMode: runtimeConfig.rewriteMode,
      rewriteModeLabel: getModeLabel(runtimeConfig.rewriteMode),
      rewriteProvider: runtimeConfig.provider
    });
  },

  resetHome() {
    this.engine = null;
    this.retryContext = null;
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
      lifeLabel: "",
      isGenerating: false,
      rewriteMode: this.runtimeConfig.rewriteMode,
      rewriteModeLabel: getModeLabel(this.runtimeConfig.rewriteMode),
      rewriteProvider: this.runtimeConfig.provider,
      modeSelected: true,
      errorNotice: "",
      retryAction: "",
      retryLabel: ""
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

  syncFromEngine() {
    if (!this.engine || !this.engine.run) {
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
      screen: run.phase === "opening" ? "opening" : run.phase === "ending" ? "ending" : "playing",
      statusLine: run.narrativeProjection ? run.narrativeProjection.feeling : "",
      undercurrent: run.narrativeProjection ? run.narrativeProjection.undercurrent : [],
      openingTitle: run.openingNode ? run.openingNode.title : "",
      openingText: run.openingNode ? run.openingNode.text : "",
      narrativeText: run.currentNode ? run.currentNode.text : "",
      choices: run.currentNode ? run.currentNode.choices : [],
      selectedChoiceIndex: -1,
      freeformInput: "",
      safetyWarning: run.pendingSafetyWarning || "",
      rollbackItems,
      endingText: run.endingSummary ? run.endingSummary.text : "",
      endingKeywords: run.endingSummary ? run.endingSummary.keywords : [],
      shareLine: run.endingSummary && run.endingSummary.share_line
        ? run.endingSummary.share_line
        : "人生无法选择开局，但你可以决定走向。",
      lifeLabel: `第 ${run.runIndex} 段人生`,
      isGenerating: false,
      rewriteMode: this.runtimeConfig.rewriteMode,
      rewriteModeLabel: getModeLabel(this.runtimeConfig.rewriteMode),
      rewriteProvider: this.runtimeConfig.provider,
      modeSelected: true,
      errorNotice: "",
      retryAction: "",
      retryLabel: ""
    });
    this.retryContext = null;
  },

  startLife() {
    this.setData({
      screen: "loading",
      timelineOpen: false,
      paymentSheetVisible: false,
      isGenerating: true,
      errorNotice: "",
      retryAction: "",
      retryLabel: ""
    });

    setTimeout(async () => {
      await this.generateOpening(false);
    }, 1200);
  },

  async generateOpening(reuseCurrentEngine) {
    try {
      if (!reuseCurrentEngine || !this.engine) {
        const app = getApp();
        const meta = app.globalData.engineMeta || wx.getStorageSync("life-meta") || null;
        this.engine = createEngine(meta);
      }
      this.retryContext = {
        type: "opening"
      };
      this.engine = await hydrateOpening(this.engine, this.runtimeConfig);
      this.persistEngine();
      this.syncFromEngine();
    } catch (error) {
      this.handleAsyncError("opening", error);
    }
  },

  async continueOpening() {
    if (!this.engine) {
      return;
    }
    this.retryContext = {
      type: "continue"
    };
    this.setData({
      screen: "playing",
      narrativeText: "AI 文案生成中，请稍候",
      choices: [],
      selectedChoiceIndex: -1,
      freeformInput: "",
      isGenerating: true,
      errorNotice: "",
      retryAction: "",
      retryLabel: ""
    });
    try {
      this.engine = await enterMainLoop(this.engine, this.runtimeConfig);
      this.persistEngine();
      this.syncFromEngine();
    } catch (error) {
      this.handleAsyncError("continue", error);
    }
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

  async submitTurn() {
    if (!this.engine || !this.engine.run || !this.engine.run.currentNode) {
      return;
    }
    if (this.data.isGenerating) {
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

    this.setData({
      narrativeText: AI_PENDING_TEXT,
      choices: [],
      isGenerating: true,
      errorNotice: "",
      retryAction: "",
      retryLabel: ""
    });
    this.retryContext = {
      type: "event",
      selectedChoiceIndex: this.data.selectedChoiceIndex,
      freeformText,
      restoreState: {
        narrativeText: this.data.narrativeText,
        choices: this.data.choices.slice(),
        selectedChoiceIndex: this.data.selectedChoiceIndex,
        freeformInput: this.data.freeformInput,
        safetyWarning: this.data.safetyWarning
      }
    };

    try {
      this.engine = await advanceStory(
        this.engine,
        {
          choiceLabel: selectedChoice,
          freeformText
        },
        this.runtimeConfig
      );
      this.persistEngine();
      this.syncFromEngine();
    } catch (error) {
      this.handleAsyncError("event", error);
    }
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
    this.setData({
      isGenerating: true
    });
    this.engine = consumeRollback(this.engine);
    this.engine = rollbackToNode(this.engine, this.data.paymentTarget);
    this.persistEngine();
    this.syncFromEngine();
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

  handleAsyncError(slot, error) {
    console.warn("[page-ai-error]", {
      slot,
      code: error && error.code ? error.code : "unknown_error",
      reason: error && error.message ? error.message : "unknown_error"
    });

    if (slot === "opening") {
      this.setData(buildOpeningErrorState(error));
      return;
    }

    if (slot === "continue") {
      const openingText =
        this.engine && this.engine.run && this.engine.run.openingNode
          ? this.engine.run.openingNode.text
          : "";
      this.setData(buildContinueErrorState(error, openingText));
      return;
    }

    const restoreState =
      this.retryContext && this.retryContext.restoreState
        ? this.retryContext.restoreState
        : {
            narrativeText:
              this.engine && this.engine.run && this.engine.run.currentNode
                ? this.engine.run.currentNode.text
                : "",
            choices:
              this.engine && this.engine.run && this.engine.run.currentNode
                ? this.engine.run.currentNode.choices
                : [],
            selectedChoiceIndex: -1,
            freeformInput: "",
            safetyWarning:
              this.engine && this.engine.run ? this.engine.run.pendingSafetyWarning || "" : ""
          };
    this.setData(buildPlayingErrorState(error, restoreState));
  },

  retryLastAction() {
    if (!this.retryContext || this.data.isGenerating) {
      return;
    }

    if (this.retryContext.type === "opening") {
      this.setData({
        screen: "loading",
        isGenerating: true,
        errorNotice: "",
        retryAction: "",
        retryLabel: ""
      });
      this.generateOpening(Boolean(this.engine));
      return;
    }

    if (this.retryContext.type === "continue") {
      this.continueOpening();
      return;
    }

    if (this.retryContext.type === "event") {
      this.setData(
        Object.assign(
          {
            errorNotice: "",
            retryAction: "",
            retryLabel: ""
          },
          {
            selectedChoiceIndex: this.retryContext.selectedChoiceIndex,
            freeformInput: this.retryContext.freeformText
          }
        ),
        () => {
          this.submitTurn();
        }
      );
    }
  },

  restartLife() {
    const app = getApp();
    const meta = this.engine ? exportMeta(this.engine) : app.globalData.engineMeta || null;
    app.globalData.engineMeta = meta;
    wx.setStorageSync("life-meta", meta);
    this.resetHome();
  }
});
