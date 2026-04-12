/**
 * 聊天页面 - 核心对话界面（微信风格）
 */

const { getScriptById } = require('../../data/scripts');
const { createChatEngine, startChat, advanceChat, shouldEndChat, generateEnding, buildAiPayload } = require('../../utils/story');

Page({
  data: {
    script: null,
    engine: null,
    messages: [],           // 聊天消息列表
    quickReplies: [],       // 快捷回复选项
    isTyping: false,        // 对方正在输入
    isGenerating: false,    // AI 生成中
    showInput: false,       // 显示自由输入框
    freeformText: '',       // 自由输入内容
    slowNetworkTip: false,  // 5 秒超时后显示慢网提示
    scrollIntoView: '',     // scroll-view 滚动目标消息 id
    showEmoji: false,       // 显示表情面板
    emojis: [
      '😊', '😢', '😡', '😤', '😭', '😔',
      '😅', '😂', '🤣', '😍', '🥺', '😰',
      '😱', '🤔', '😶', '😌', '👍', '👎',
      '🙏', '🤦', '❤️', '💔', '💯', '🔥'
    ]
  },

  onLoad(options) {
    const scriptId = options.scriptId;
    const script = getScriptById(scriptId);

    if (!script) {
      wx.showToast({ title: '剧本不存在', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }

    // 创建引擎并开始对话
    let engine = createChatEngine(script);
    engine = startChat(engine);

    // 构建消息列表
    const messages = this.buildMessages(engine);

    // 设置第一轮快捷选项
    const quickReplies = script.firstChoices || ['继续', '换个说法', '不说了'];

    this.setData({
      script,
      engine,
      messages,
      quickReplies,
      relationshipPercent: Math.round(engine.relationship * 100)
    });

    // 健康检查云函数
    this.checkCloudFunction();
  },

  // 检查云函数是否可用
  async checkCloudFunction() {
    try {
      console.log('===== 云函数健康检查 =====');
      const res = await wx.cloud.callFunction({
        name: 'rewriteLifeText',
        data: {
          action: 'healthCheck'
        }
      });
      console.log('健康检查结果:', res.result);

      if (!res.result.ok) {
        console.error('云函数配置不完整:', res.result.reason);
        wx.showModal({
          title: '提示',
          content: '云函数环境变量未配置，请先配置 REWRITE_BASE_URL、REWRITE_API_KEY、REWRITE_MODEL',
          showCancel: false
        });
      }
    } catch (error) {
      console.error('云函数健康检查失败:', error);
      wx.showModal({
        title: '云函数错误',
        content: '云函数可能未部署或云开发环境未初始化',
        showCancel: false
      });
    }
  },

  // 返回上一页
  onBack() {
    wx.navigateBack();
  },

  // 构建消息列表
  buildMessages(engine) {
    return engine.chatHistory.map((msg, index) => ({
      id: `msg-${index}`,
      role: msg.role,
      text: msg.text,
      emotion: msg.emotion
    }));
  },

  // 点击快捷回复
  onQuickReplyTap(e) {
    const text = e.currentTarget.dataset.text;
    this.setData({ showEmoji: false });
    this.sendMessage(text);
  },

  // 点击自由输入按钮
  onFreeformTap() {
    this.setData({ showInput: true, showEmoji: false });
  },

  // 切换表情面板
  onEmojiToggle() {
    this.setData({ showEmoji: !this.data.showEmoji });
  },

  // 点击表情直接发送
  onEmojiTap(e) {
    const emoji = e.currentTarget.dataset.emoji;
    this.setData({ showEmoji: false });
    this.sendMessage(emoji);
  },

  // 自由输入内容变化
  onFreeformInput(e) {
    this.setData({ freeformText: e.detail.value });
  },

  // 取消自由输入
  onCancelInput() {
    this.setData({ showInput: false, freeformText: '' });
  },

  // 发送自由输入
  onSendInput() {
    const text = this.data.freeformText.trim();
    if (!text) {
      wx.showToast({ title: '请输入内容', icon: 'none' });
      return;
    }
    this.setData({ showInput: false, freeformText: '' });
    this.sendMessage(text);
  },

  // 发送消息（核心逻辑）
  async sendMessage(playerInput) {
    console.log('===== 发送消息开始 =====');
    console.log('玩家输入:', playerInput);

    // 1. 添加玩家消息到界面，同步设置滚动目标
    const userMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: playerInput
    };
    this.setData({
      messages: [...this.data.messages, userMessage],
      isTyping: true,
      isGenerating: true,
      scrollIntoView: userMessage.id
    });

    // 5 秒后若还未返回，显示慢网提示（设计规范 6.2）
    const slowTipTimer = setTimeout(() => {
      if (this.data.isGenerating) {
        this.setData({ slowNetworkTip: true });
      }
    }, 5000);

    try {
      // 2. 构建 AI 请求 payload
      const payload = buildAiPayload(this.data.engine, playerInput);
      console.log('构建的 payload:', JSON.stringify(payload));

      // 3. 调用云函数生成 NPC 回复
      console.log('开始调用云函数...');
      const res = await wx.cloud.callFunction({
        name: 'rewriteLifeText',
        data: {
          action: 'generateStoryTurn',
          payload
        },
        timeout: 20000
      });

      console.log('云函数返回:', res);
      const aiResponse = res.result;

      if (!aiResponse.ok) {
        console.error('AI 返回失败:', aiResponse);
        throw new Error(aiResponse.errorMessage || '生成失败');
      }

      console.log('AI 返回成功:', aiResponse);

      // 4. 推进对话
      let engine = advanceChat(this.data.engine, playerInput, aiResponse);

      // 5. 逐条显示 NPC 消息
      await this.showNpcMessagesSequentially(aiResponse.npc_messages, aiResponse.emotion);

      // 6. 更新快捷选项
      const quickReplies = aiResponse.quick_replies || ['继续', '换个说法', '不说了'];

      // 7. 检查是否结束
      if (shouldEndChat(engine)) {
        engine = generateEnding(engine);
        // 跳转到结局页
        wx.redirectTo({
          url: `/pages/ending/ending?ending=${encodeURIComponent(JSON.stringify(engine.ending))}&scriptTitle=${encodeURIComponent(this.data.script && this.data.script.title || '')}`
        });
        return;
      }

      // 8. 更新状态
      clearTimeout(slowTipTimer);
      this.setData({
        engine,
        quickReplies,
        isTyping: false,
        isGenerating: false,
        slowNetworkTip: false,
        relationshipPercent: Math.round(engine.relationship * 100)
      });

      console.log('===== 发送消息完成 =====');

    } catch (error) {
      console.error('===== 发送消息失败 =====');
      console.error('错误详情:', error);
      console.error('错误信息:', error.message);
      console.error('错误堆栈:', error.stack);

      clearTimeout(slowTipTimer);
      this.setData({
        isTyping: false,
        isGenerating: false,
        slowNetworkTip: false
      });

      wx.showToast({
        title: error.message || '生成失败，请重试',
        icon: 'none',
        duration: 3000
      });
    }
  },

  // 逐条显示 NPC 消息，每条消息同步更新滚动目标
  async showNpcMessagesSequentially(npcMessages, emotion) {
    for (let i = 0; i < npcMessages.length; i++) {
      await this.sleep(500); // 间隔 0.5 秒
      const npcMessage = {
        id: `msg-${Date.now()}-${i}`,
        role: 'npc',
        text: npcMessages[i],
        emotion
      };
      this.setData({
        messages: [...this.data.messages, npcMessage],
        scrollIntoView: npcMessage.id
      });
    }
  },

  // 延迟函数
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
});
