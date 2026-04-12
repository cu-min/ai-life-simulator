/**
 * 测试 Prompt 模板输出
 */

const { buildMessages } = require('../cloudfunctions/rewriteLifeText/prompt-template');
const { createChatEngine, startChat, buildAiPayload } = require('../miniprogram/utils/story');
const { getScriptById } = require('../miniprogram/data/scripts');

function testPromptTemplate() {
  console.log("=== 测试 Prompt 模板 ===\n");

  // 1. 创建引擎并开始对话
  const script = getScriptById("mom_marriage_01");
  let engine = createChatEngine(script);
  engine = startChat(engine);

  // 2. 模拟玩家输入
  const playerInput = "妈，别催了";
  const payload = buildAiPayload(engine, playerInput);

  // 3. 构建消息
  const messages = buildMessages(payload);

  console.log("✅ 消息构建成功\n");
  console.log("=== System Prompt ===");
  console.log(messages[0].content);
  console.log("\n=== User Prompt ===");
  console.log(messages[1].content);
  console.log("\n=== Token 估算 ===");

  // 简单估算 token 数（中文约 1.5-2 字符 = 1 token）
  const systemTokens = Math.ceil(messages[0].content.length / 1.5);
  const userTokens = Math.ceil(messages[1].content.length / 1.5);
  const totalTokens = systemTokens + userTokens;

  console.log(`System: ~${systemTokens} tokens`);
  console.log(`User: ~${userTokens} tokens`);
  console.log(`Total: ~${totalTokens} tokens`);
  console.log("\n目标: ≤300 tokens");
  console.log(totalTokens <= 300 ? "✅ 符合目标" : "⚠️ 超出目标");
}

testPromptTemplate();
