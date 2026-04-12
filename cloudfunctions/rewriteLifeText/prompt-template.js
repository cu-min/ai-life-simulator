/**
 * 微信聊天式对话 - Prompt 模板
 * 极简化设计，专注于生成真实的微信聊天回复
 */

function buildMessages(payload) {
  return [
    {
      role: "system",
      content: buildSystemPrompt()
    },
    {
      role: "user",
      content: buildUserPrompt(payload)
    }
  ];
}

function buildSystemPrompt() {
  return `你模拟微信聊天回复。

【规则】
1. 每次1-3句话，像真人聊天
2. 符合性格和情绪
3. 不说教，只说这个人会说的话
4. 可用"..."、"算了"等口语
5. 生气时可只回"嗯"、"哦"
6. 同时生成3个快捷选项（≤15字）

【输出JSON】
{
  "npc_messages": ["第一句", "第二句"],
  "emotion": "平静/委屈/生气/关心/试探/冷淡/激动",
  "quick_replies": ["选项A", "选项B", "选项C"],
  "relationship_change": 0,
  "is_key_moment": false
}`;
}

function buildUserPrompt(payload) {
  const safe = payload && typeof payload === "object" ? payload : {};

  // 从 payload 提取数据
  const script = safe.script || {};
  const npc = script.npc || {};
  const context = script.context || {};
  const chatHistory = safe.chatHistory || [];
  const playerInput = safe.playerInput || "";
  const round = safe.round || 1;
  const relationship = safe.relationship || 0.5;
  const targetRounds = script.targetRounds || 10;

  const lines = [];

  // NPC 档案（精简）
  lines.push("【NPC】");
  lines.push(`${npc.name || "对方"}，${npc.age || ""}岁`);
  if (npc.personality) lines.push(`性格：${npc.personality}`);
  if (npc.chatStyle) lines.push(`风格：${npc.chatStyle}`);

  // 场景背景（精简）
  lines.push("");
  lines.push("【场景】");
  if (context.background) lines.push(context.background);
  if (context.mood) lines.push(`情绪：${context.mood}`);

  // 最近对话（最多6条）
  if (chatHistory.length > 0) {
    lines.push("");
    lines.push("【对话】");
    const recentChat = chatHistory.slice(-6);
    recentChat.forEach(msg => {
      const role = msg.role === "npc" ? "NPC" : "你";
      lines.push(`${role}: ${msg.text}`);
    });
  }

  // 玩家刚说的话
  if (playerInput) {
    lines.push("");
    lines.push(`【你刚说】"${playerInput}"`);
  }

  // 当前状态（精简）
  lines.push("");
  lines.push(`【状态】关系${relationship.toFixed(1)} 回合${round}/${targetRounds}`);

  // 任务
  lines.push("");
  lines.push("生成NPC回复和3个选项。");

  return lines.join("\n");
}

module.exports = {
  buildMessages
};
