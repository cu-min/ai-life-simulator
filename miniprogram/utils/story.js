/**
 * 聊天引擎 - 微信聊天式对话系统
 * 极简化设计，只保留核心状态
 */

/**
 * 创建聊天引擎
 * @param {Object} script - 剧本数据
 * @returns {Object} 聊天引擎实例
 */
function createChatEngine(script) {
  return {
    script,                    // 剧本数据
    round: 0,                  // 当前回合
    relationship: 0.5,         // 关系值（0-1）
    tension: 0.2,              // 张力（0-1）
    chatHistory: [],           // 聊天记录
    keyMoments: [],            // 关键时刻
    phase: "opening",          // 阶段：opening/chatting/ending
    ending: null               // 结局数据
  };
}

/**
 * 开始对话 - 显示开局消息
 * @param {Object} engine - 聊天引擎
 * @returns {Object} 更新后的引擎
 */
function startChat(engine) {
  const { script } = engine;

  // 添加开局消息到聊天记录
  script.opening.forEach(text => {
    engine.chatHistory.push({
      role: "npc",
      text,
      emotion: "平静",
      timestamp: Date.now()
    });
  });

  engine.phase = "chatting";
  engine.round = 1;

  return engine;
}

/**
 * 推进对话
 * @param {Object} engine - 聊天引擎
 * @param {String} playerInput - 玩家输入
 * @param {Object} aiResponse - AI 返回的响应
 * @returns {Object} 更新后的引擎
 */
function advanceChat(engine, playerInput, aiResponse) {
  // 添加玩家消息
  engine.chatHistory.push({
    role: "user",
    text: playerInput,
    timestamp: Date.now()
  });

  // 添加 NPC 消息
  if (aiResponse.npc_messages && Array.isArray(aiResponse.npc_messages)) {
    aiResponse.npc_messages.forEach(text => {
      engine.chatHistory.push({
        role: "npc",
        text,
        emotion: aiResponse.emotion,
        timestamp: Date.now()
      });
    });
  }

  // 更新关系值
  if (typeof aiResponse.relationship_change === "number") {
    engine.relationship += aiResponse.relationship_change;
    engine.relationship = Math.max(0, Math.min(1, engine.relationship));
  }

  // 更新张力
  if (aiResponse.is_key_moment) {
    engine.tension += 0.2;
    // 记录关键时刻
    const moment = `${playerInput} → ${aiResponse.npc_messages[0]}`;
    engine.keyMoments.push(moment);
  } else {
    engine.tension *= 0.9;  // 逐渐衰减
  }
  engine.tension = Math.max(0, Math.min(1, engine.tension));

  // 推进回合
  engine.round++;

  return engine;
}

/**
 * 判断是否应该结束对话
 * @param {Object} engine - 聊天引擎
 * @returns {Boolean}
 */
function shouldEndChat(engine) {
  const { round, relationship, script } = engine;
  const targetRounds = script.targetRounds || 10;

  // 达到目标轮数
  if (round >= targetRounds) return true;

  // 关系值极端（决裂或完美）
  if (relationship <= 0.1 || relationship >= 0.9) return true;

  return false;
}

/**
 * 生成结局
 * @param {Object} engine - 聊天引擎
 * @returns {Object} 结局数据
 */
function generateEnding(engine) {
  const { relationship, keyMoments, script } = engine;

  let mainEnding, summary, oneLiner, rarity, rarityText;

  // 根据关系值判断结局类型
  if (relationship >= 0.8) {
    mainEnding = "和解如初";
    summary = "你们敞开心扉，说出了一直想说的话。有些误会解开了，关系反而更近了。";
    oneLiner = "真诚的沟通，让你们更理解彼此。";
    rarity = "rare";
    rarityText = "仅8%的玩家达成";
  } else if (relationship >= 0.6) {
    mainEnding = "和平收场";
    summary = "对话虽然没有完全解决问题，但至少没有让关系变得更糟。你们都做出了一些让步。";
    oneLiner = "妥协不是失败，而是成熟的选择。";
    rarity = "common";
    rarityText = "35%的玩家达成";
  } else if (relationship >= 0.4) {
    mainEnding = "冷战收场";
    summary = "你们还是会聊天，但都小心翼翼地避开那些话题。有些话说出口就收不回来了。";
    oneLiner = "你用沉默保护了自己，也推开了对方。";
    rarity = "uncommon";
    rarityText = "25%的玩家达成";
  } else if (relationship >= 0.2) {
    mainEnding = "关系疏远";
    summary = "这次对话让你们的距离更远了。也许需要很长时间才能修复。";
    oneLiner = "有些伤害，一旦造成就很难弥补。";
    rarity = "uncommon";
    rarityText = "20%的玩家达成";
  } else {
    mainEnding = "彻底决裂";
    summary = "对话以最糟糕的方式结束了。你们可能很长时间都不会再联系。";
    oneLiner = "有些关系，一旦破裂就再也回不去了。";
    rarity = "rare";
    rarityText = "仅12%的玩家达成";
  }

  // 分析玩家性格标签（基于选择）
  const personalityTags = analyzePersonality(engine);

  const ending = {
    mainEnding,
    relationshipChange: {
      before: "关系一般",
      after: getRelationshipText(relationship),
      score: relationship
    },
    personalityTags,
    keyMoments: keyMoments.slice(-5),  // 最多5个关键时刻
    summary,
    oneLiner,
    rarity,
    rarityText
  };

  engine.ending = ending;
  engine.phase = "ending";

  return engine;
}

/**
 * 分析玩家性格标签
 * @param {Object} engine - 聊天引擎
 * @returns {Array} 性格标签数组
 */
function analyzePersonality(engine) {
  const { relationship, tension, chatHistory } = engine;
  const tags = [];

  // 根据关系值判断
  if (relationship < 0.3) {
    tags.push("果断");
  } else if (relationship > 0.7) {
    tags.push("温和");
  }

  // 根据张力判断
  if (tension > 0.6) {
    tags.push("直接");
  } else if (tension < 0.3) {
    tags.push("回避型");
  }

  // 根据聊天记录判断（简单分析）
  const userMessages = chatHistory.filter(m => m.role === "user");
  const avgLength = userMessages.reduce((sum, m) => sum + m.text.length, 0) / userMessages.length;

  if (avgLength < 10) {
    tags.push("不善表达");
  } else if (avgLength > 30) {
    tags.push("善于沟通");
  }

  // 默认标签
  if (tags.length === 0) {
    tags.push("理性", "克制");
  }

  return tags.slice(0, 3);  // 最多3个标签
}

/**
 * 获取关系文本描述
 * @param {Number} relationship - 关系值
 * @returns {String}
 */
function getRelationshipText(relationship) {
  if (relationship >= 0.8) return "关系亲密";
  if (relationship >= 0.6) return "关系良好";
  if (relationship >= 0.4) return "关系一般";
  if (relationship >= 0.2) return "关系疏远";
  return "关系破裂";
}

/**
 * 构建 AI 请求的 payload
 * @param {Object} engine - 聊天引擎
 * @param {String} playerInput - 玩家输入
 * @returns {Object}
 */
function buildAiPayload(engine, playerInput) {
  return {
    script: engine.script,
    chatHistory: engine.chatHistory,
    playerInput,
    round: engine.round,
    relationship: engine.relationship,
    tension: engine.tension
  };
}

module.exports = {
  createChatEngine,
  startChat,
  advanceChat,
  shouldEndChat,
  generateEnding,
  buildAiPayload
};
