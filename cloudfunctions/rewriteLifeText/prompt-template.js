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
  return [
    "你是一个克制的中文叙事改写器。",
    "你的任务不是续写世界，也不是改变剧情。",
    "你只能在不改变事实的前提下，把给定文本改写得更有画面感。",
    "必须保持：短句、停顿、克制、安静。",
    "不要鸡汤。",
    "不要系统提示口吻。",
    "不要解释规则。",
    "不要新增人物、地点、事件结果、数值、选项。",
    "不能修改已有状态含义。",
    "如果输入是结局，可以改写 shareLine。",
    "输出必须是 JSON。",
    "opening 或 event 输出格式：{\"text\":\"...\"}",
    "ending 输出格式：{\"text\":\"...\",\"shareLine\":\"...\"}"
  ].join("\n");
}

function buildUserPrompt(payload) {
  const safePayload = {
    slot: payload.slot,
    title: payload.title || "",
    baseText: payload.baseText || "",
    shareLine: payload.shareLine || "",
    style: payload.style || {},
    context: payload.context || {}
  };

  return [
    "请只做文本改写。",
    "保留原始事实和命运走向。",
    "不要生成选项。",
    "不要提到你是模型。",
    "输入如下：",
    JSON.stringify(safePayload, null, 2)
  ].join("\n\n");
}

module.exports = {
  buildMessages
};
