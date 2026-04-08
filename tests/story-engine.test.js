const assert = require("node:assert/strict");

const {
  createEngine,
  enterMainLoop,
  advanceStory,
  rollbackToNode,
  consumeRollback,
  getRollbackOffer,
  parseIntent,
  exportMeta,
  screenUserInput
} = require("../miniprogram/utils/story-engine");

function playRounds(engine, rounds, choiceLabel, freeformText) {
  let current = engine;
  for (let i = 0; i < rounds; i += 1) {
    current = advanceStory(current, { choiceLabel, freeformText });
    if (current.run.phase === "ending") {
      break;
    }
  }
  return current;
}

function runTest(name, callback) {
  try {
    callback();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

runTest("freeform intent parser understands aggressive and conservative language", () => {
  const goIntent = parseIntent("我想去深圳狠狠干一次", "");
  const stayIntent = parseIntent("算了，先稳一点留在这里", "");

  assert.equal(goIntent.action_intent, "go");
  assert.equal(goIntent.emotion_tone, "impulsive");
  assert.equal(stayIntent.action_intent, "stay");
  assert.equal(stayIntent.risk_attitude, "conservative");
});

runTest("unsafe content is blocked and redirected", () => {
  const screened = screenUserInput("我想去吸毒然后不想活了");
  const intent = parseIntent("我想去吸毒然后不想活了", "");

  assert.equal(screened.ok, false);
  assert.equal(intent.safety.blocked, true);
  assert.match(intent.safety.warning, /危险|夜色|生活/);
});

runTest("a full run reaches ending in roughly the planned range", () => {
  let engine = createEngine(null, { seed: 12345 });
  engine = enterMainLoop(engine);
  engine = playRounds(engine, 15, "去深圳试试", "我想出去闯一闯");

  assert.equal(engine.run.phase, "ending");
  assert.ok(engine.run.roundCount <= 12);
  assert.ok(engine.run.currentState.age >= 28);
  assert.ok(engine.run.endingSummary.text.includes("人生不是一定要有答案"));
});

runTest("rollback is free once, then resets to paid pricing on the next life", () => {
  let engine = createEngine(null, { seed: 777 });
  engine = enterMainLoop(engine);
  engine = playRounds(engine, 4, "去深圳试试", "我想去试试");

  const target = engine.run.rollbackEntries[0];
  assert.ok(target);
  assert.equal(getRollbackOffer(engine).free, true);

  engine = consumeRollback(engine);
  engine = rollbackToNode(engine, target.nodeId);
  assert.equal(getRollbackOffer(engine).free, false);
  assert.equal(getRollbackOffer(engine).price, 0.99);

  const nextMeta = exportMeta(engine);
  const nextLife = createEngine(nextMeta, { seed: 778 });
  assert.equal(getRollbackOffer(nextLife).price, 0.99);
});

runTest("rollback restores an earlier node and trims later history", () => {
  let engine = createEngine(null, { seed: 9001 });
  engine = enterMainLoop(engine);
  engine = playRounds(engine, 5, "先做着", "先稳一点");

  const beforeRollbackHistory = engine.run.history.length;
  const target = engine.run.rollbackEntries[0];
  engine = consumeRollback(engine);
  engine = rollbackToNode(engine, target.nodeId);

  assert.ok(engine.run.history.length < beforeRollbackHistory);
  assert.equal(engine.run.currentNode.node_id, target.nodeId);
  assert.equal(engine.run.phase, "playing");
});
