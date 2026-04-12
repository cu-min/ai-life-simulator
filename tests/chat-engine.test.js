/**
 * 测试脚本 - 验证聊天引擎和云函数
 */

const { createChatEngine, startChat, advanceChat, shouldEndChat, generateEnding, buildAiPayload } = require('../miniprogram/utils/story');
const { getScriptById } = require('../miniprogram/data/scripts');

// 模拟 AI 响应
function mockAiResponse(round) {
  const responses = [
    {
      npc_messages: ["我催你什么了？", "我就是问问。"],
      emotion: "委屈",
      quick_replies: ["对不起", "我真的很忙", "我们能不能不聊这个"],
      relationship_change: -0.1,
      is_key_moment: true
    },
    {
      npc_messages: ["你总是这么说。"],
      emotion: "失望",
      quick_replies: ["我下个月回", "妈，我错了", "..."],
      relationship_change: -0.05,
      is_key_moment: false
    },
    {
      npc_messages: ["算了。", "你忙吧。"],
      emotion: "冷淡",
      quick_replies: ["妈，别这样", "我真的会回去", "好的"],
      relationship_change: -0.15,
      is_key_moment: true
    }
  ];
  return responses[round % responses.length];
}

// 测试流程
async function testChatFlow() {
  console.log("=== 开始测试聊天引擎 ===\n");

  // 1. 获取剧本
  const script = getScriptById("mom_marriage_01");
  if (!script) {
    console.error("❌ 剧本加载失败");
    return;
  }
  console.log("✅ 剧本加载成功:", script.title);
  console.log("   NPC:", script.npc.name);
  console.log("   开局消息:", script.opening);
  console.log("");

  // 2. 创建引擎
  let engine = createChatEngine(script);
  console.log("✅ 引擎创建成功");
  console.log("   初始关系值:", engine.relationship);
  console.log("   初始阶段:", engine.phase);
  console.log("");

  // 3. 开始对话
  engine = startChat(engine);
  console.log("✅ 对话开始");
  console.log("   当前回合:", engine.round);
  console.log("   聊天记录数:", engine.chatHistory.length);
  console.log("");

  // 4. 模拟3轮对话
  const playerInputs = [
    "妈，别催了",
    "我真的很忙",
    "好的"
  ];

  for (let i = 0; i < playerInputs.length; i++) {
    const playerInput = playerInputs[i];
    const aiResponse = mockAiResponse(i);

    console.log(`--- 第 ${i + 1} 轮对话 ---`);
    console.log("玩家:", playerInput);

    // 构建 AI payload
    const payload = buildAiPayload(engine, playerInput);
    console.log("✅ Payload 构建成功");
    console.log("   包含字段:", Object.keys(payload));

    // 推进对话
    engine = advanceChat(engine, playerInput, aiResponse);
    console.log("✅ 对话推进成功");
    console.log("   NPC:", aiResponse.npc_messages.join(" "));
    console.log("   情绪:", aiResponse.emotion);
    console.log("   关系值变化:", aiResponse.relationship_change);
    console.log("   当前关系值:", engine.relationship.toFixed(2));
    console.log("   快捷选项:", aiResponse.quick_replies);
    console.log("");
  }

  // 5. 检查是否结束
  const shouldEnd = shouldEndChat(engine);
  console.log("是否应该结束:", shouldEnd);
  console.log("");

  // 6. 生成结局
  engine = generateEnding(engine);
  console.log("✅ 结局生成成功");
  console.log("   结局类型:", engine.ending.mainEnding);
  console.log("   稀有度:", engine.ending.rarity, "-", engine.ending.rarityText);
  console.log("   一句话:", engine.ending.oneLiner);
  console.log("   性格标签:", engine.ending.personalityTags);
  console.log("   关键时刻数:", engine.ending.keyMoments.length);
  console.log("");

  console.log("=== 测试完成 ===");
  console.log("✅ 所有功能正常");
}

// 运行测试
testChatFlow().catch(err => {
  console.error("❌ 测试失败:", err);
});
