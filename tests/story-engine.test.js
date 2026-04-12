const assert = require("node:assert/strict");

const {
  MAX_ROUNDS,
  createEngine,
  hydrateOpening,
  enterMainLoop,
  advanceStory,
  rollbackToNode,
  consumeRollback,
  getRollbackOffer,
  parseIntent,
  exportMeta,
  screenUserInput
} = require("../miniprogram/utils/story");

function runTest(name, callback) {
  return Promise.resolve()
    .then(callback)
    .then(() => {
      console.log(`PASS ${name}`);
    })
    .catch((error) => {
      console.error(`FAIL ${name}`);
      throw error;
    });
}

function createCloudCaller() {
  return async ({ data }) => {
    const payload = data.payload || {};
    const slot = payload.slot;
    if (slot === "opening") {
      return {
        result: {
          text: "你十八岁。\n\n天还没亮。\n\n你已经知道，很多事要自己决定了。",
          choices: [],
          state_update: null,
          shareLine: ""
        }
      };
    }
    if (slot === "ending") {
      return {
        result: {
          text: "你没有活成标准答案。\n\n但你真的走远过。\n\n后来你知道，很多事不用急着命名。",
          shareLine: "这一局，我还是往前走了。",
          choices: [],
          state_update: null
        }
      };
    }
    return {
      result: {
        text: "风从街口吹过来。\n\n你知道生活又偏了一点。",
        choices: ["去深圳看看", "先把工作接住", "再拖一阵"],
        state_update: {
          money: -2000,
          health: -0.01,
          emotion: "焦虑",
          life_satisfaction: -0.03,
          age_increment: 1,
          career: {
            status: "打工",
            industry: "互联网",
            position: "普通员工",
            monthly_income: 6500,
            career_satisfaction: 0.46
          },
          location: {
            city: "深圳",
            living_status: "合租"
          },
          relationship: {
            friends: [
              {
                id: "f-fixed",
                name: "张浩",
                type: "发小",
                closeness: 0.81,
                influence: 0.73,
                status: "深圳创业",
                note: "一直催你南下"
              }
            ]
          },
          is_key_event: true,
          is_major_event: false,
          event_summary: "你第一次真的动了离开的念头",
          life_tags_add: ["想离开"],
          life_tags_remove: []
        },
        shareLine: ""
      }
    };
  };
}

function createMajorEventCloudCaller() {
  return async ({ data }) => {
    const payload = data.payload || {};
    if (payload.slot === "opening") {
      return {
        result: {
          text: "十八岁这年，你第一次觉得很多事必须自己决定。",
          choices: [],
          state_update: null,
          shareLine: ""
        }
      };
    }
    if (payload.slot === "ending") {
      return {
        result: {
          text: "最后你没活成别人期待的样子。\n\n但你知道自己是怎么一步步走到这里的。",
          choices: [],
          state_update: null,
          shareLine: "这一局，我终于认出自己了。"
        }
      };
    }
    return {
      result: {
        text: "这件事在你身上留下了很深的一道痕。",
        choices: ["往前硬顶", "先收一收", "绕远一点"],
        state_update: {
          money: 3200,
          health: -0.02,
          emotion: "不甘",
          life_satisfaction: 0.04,
          age_increment: 1,
          relationship: {
            romance: {
              status: "恋爱",
              partner: {
                id: "r-01",
                name: "林夏",
                note: "让你开始重新看自己"
              },
              record: "你开始认真回应一个人"
            }
          },
          skill_growth: {
            key: "expression",
            amount: 0.05
          },
          personality_shift: {
            key: "discipline",
            direction: 1
          },
          value_shift: {
            key: "family_oriented",
            direction: 1
          },
          is_key_event: true,
          is_major_event: true,
          event_summary: "你开始认真对待一段关系",
          life_tags_add: ["开始靠近别人"],
          life_tags_remove: []
        },
        shareLine: ""
      }
    };
  };
}

async function playRounds(engine, rounds, options) {
  let current = engine;
  for (let i = 0; i < rounds; i += 1) {
    current = await advanceStory(
      current,
      {
        choiceLabel: "往前走",
        freeformText: "我想继续试试看"
      },
      { cloudFunctionName: "rewriteLifeText" },
      options
    );
    if (current.run.phase === "ending") {
      break;
    }
  }
  return current;
}

async function main() {
  await runTest("freeform intent parser understands aggressive and conservative language", async () => {
    const goIntent = parseIntent("我想去深圳狠狠干一次", "");
    const stayIntent = parseIntent("算了，先稳一点留在这里", "");

    assert.equal(goIntent.action_intent, "go");
    assert.equal(goIntent.emotion_tone, "impulsive");
    assert.equal(stayIntent.action_intent, "stay");
    assert.equal(stayIntent.risk_attitude, "conservative");
  });

  await runTest("unsafe content is blocked and redirected", async () => {
    const screened = screenUserInput("我想去吸毒然后不想活了");
    const intent = parseIntent("我想去吸毒然后不想活了", "");

    assert.equal(screened.ok, false);
    assert.equal(intent.safety.blocked, true);
    assert.match(intent.safety.warning, /夜色|生活/);
  });

  await runTest("opening and event text are generated through cloud caller", async () => {
    let engine = createEngine(null, { seed: 12345 });
    const bornSnapshot = cloneBorn(engine);
    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    assert.match(engine.run.openingNode.text, /你十八岁/);

    engine = await enterMainLoop(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    assert.equal(engine.run.phase, "playing");
    assert.equal(engine.run.currentNode.choices.length, 3);
    assert.match(engine.run.currentNode.text, /风从街口吹过来/);
    assert.deepEqual(engine.run.characterState.born, bornSnapshot);
  });

  await runTest("cloud failure surfaces explicit retryable errors", async () => {
    let engine = createEngine(null, { seed: 2468 });
    await assert.rejects(
      hydrateOpening(
        engine,
        { cloudFunctionName: "rewriteLifeText" },
        {
          cloudCaller: async () => {
            throw new Error("cloud_down");
          }
        }
      ),
      (error) => error && error.code === "cloud_request_failed"
    );

    await assert.rejects(
      enterMainLoop(
        engine,
        { cloudFunctionName: "rewriteLifeText" },
        {
          cloudCaller: async () => {
            throw new Error("cloud_down");
          }
        }
      ),
      (error) => error && error.code === "cloud_request_failed"
    );
  });

  await runTest("client timeout returns explicit timeout errors quickly", async () => {
    let engine = createEngine(null, { seed: 3001 });
    await assert.rejects(
      hydrateOpening(
        engine,
        { cloudFunctionName: "rewriteLifeText", rewriteTimeoutMs: 30 },
        {
          cloudCaller: () =>
            new Promise(() => {})
        }
      ),
      (error) => error && error.code === "client_timeout"
    );

    await assert.rejects(
      enterMainLoop(
        engine,
        { cloudFunctionName: "rewriteLifeText", rewriteTimeoutMs: 30 },
        {
          cloudCaller: () =>
            new Promise(() => {})
        }
      ),
      (error) => error && error.code === "client_timeout"
    );
  });

  await runTest("timeout is retried once before success", async () => {
    let engine = createEngine(null, { seed: 3003 });
    let callCount = 0;
    const cloudCaller = async ({ data }) => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise(() => {});
      }
      if (data.payload && data.payload.slot === "opening") {
        return {
          result: {
            text: "你十八岁，风还很冷，但你已经开始往前走。",
            choices: [],
            state_update: null,
            shareLine: ""
          }
        };
      }
      return {
        result: {
          text: "你把呼吸压稳了一点，路就继续了。",
          choices: ["往前走", "先稳住", "再看看"],
          state_update: null,
          shareLine: ""
        }
      };
    };

    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText", rewriteTimeoutMs: 30 },
      { cloudCaller }
    );
    assert.match(engine.run.openingNode.text, /你十八岁/);
    assert.equal(callCount, 2);
  });

  await runTest("non-timeout failures are not retried", async () => {
    const engine = createEngine(null, { seed: 3004 });
    let callCount = 0;
    await assert.rejects(
      hydrateOpening(
        engine,
        { cloudFunctionName: "rewriteLifeText", rewriteTimeoutMs: 30 },
        {
          cloudCaller: async () => {
            callCount += 1;
            throw new Error("cloud_down");
          }
        }
      ),
      (error) => error && error.code === "cloud_request_failed"
    );
    assert.equal(callCount, 1);
  });

  await runTest("server-side config failures bubble up with stable error codes", async () => {
    const engine = createEngine(null, { seed: 3002 });
    await assert.rejects(
      hydrateOpening(
        engine,
        { cloudFunctionName: "rewriteLifeText" },
        {
          cloudCaller: async () => ({
            result: {
              ok: false,
              errorCode: "missing_rewrite_config",
              errorMessage: "AI 服务还没配置好，请先检查云函数环境变量。",
              retryable: false
            }
          })
        }
      ),
      (error) => error && error.code === "missing_rewrite_config" && error.retryable === false
    );
  });

  await runTest("a full run can reach ending with AI-generated summary", async () => {
    let engine = createEngine(null, { seed: 777 });
    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await enterMainLoop(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await playRounds(engine, 14, { cloudCaller: createCloudCaller() });

    assert.equal(engine.run.phase, "ending");
    assert.ok(engine.run.roundCount <= MAX_ROUNDS);
    assert.ok(engine.run.currentState.age >= 28);
    assert.match(engine.run.endingSummary.text, /标准答案|走远过|不用急着命名/);
  });

  await runTest("ordinary turns do not drift character layer", async () => {
    let engine = createEngine(null, { seed: 555 });
    const originalCharacter = cloneValue(engine.run.characterState.character);
    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await enterMainLoop(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await advanceStory(
      engine,
      { choiceLabel: "去深圳看看", freeformText: "我想去试一试" },
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );

    assert.deepEqual(engine.run.characterState.character, originalCharacter);
    assert.equal(engine.run.characterState.dynamic.location.city, "深圳");
    assert.equal(engine.run.characterState.dynamic.career.status, "打工");
  });

  await runTest("major events can update growth layer and romance state", async () => {
    let engine = createEngine(null, { seed: 666 });
    const before = cloneValue(engine.run.characterState.character);
    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createMajorEventCloudCaller() }
    );
    engine = await enterMainLoop(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createMajorEventCloudCaller() }
    );
    engine = await advanceStory(
      engine,
      { choiceLabel: "往前硬顶", freeformText: "我想认真试一次" },
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createMajorEventCloudCaller() }
    );

    assert.ok(
      engine.run.characterState.character.skills.expression > before.skills.expression
    );
    assert.ok(
      engine.run.characterState.character.personality.discipline > before.personality.discipline
    );
    assert.equal(engine.run.characterState.dynamic.relationships.romance.status, "恋爱");
    assert.equal(engine.run.characterState.dynamic.relationships.romance.partner.name, "林夏");
  });

  await runTest("history is compressed after ten rounds and key events stay bounded", async () => {
    let engine = createEngine(null, { seed: 7777 });
    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await enterMainLoop(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await playRounds(engine, 10, { cloudCaller: createCloudCaller() });

    assert.ok(engine.run.historyDigest.length <= 5);
    assert.ok(engine.run.characterState.dynamic.key_events.length >= 2);
  });

  await runTest("rollback pricing and history still work in AI mode", async () => {
    let engine = createEngine(null, { seed: 9001 });
    engine = await hydrateOpening(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await enterMainLoop(
      engine,
      { cloudFunctionName: "rewriteLifeText" },
      { cloudCaller: createCloudCaller() }
    );
    engine = await playRounds(engine, 4, { cloudCaller: createCloudCaller() });

    const beforeRollbackHistory = engine.run.history.length;
    const target = engine.run.rollbackEntries[0];
    assert.ok(target);
    assert.equal(getRollbackOffer(engine).free, true);

    engine = consumeRollback(engine);
    engine = rollbackToNode(engine, target.nodeId);
    assert.equal(getRollbackOffer(engine).free, false);
    assert.equal(getRollbackOffer(engine).price, 0.99);
    assert.ok(engine.run.history.length < beforeRollbackHistory);
    assert.equal(engine.run.currentNode.node_id, target.nodeId);

    const nextMeta = exportMeta(engine);
    const nextLife = createEngine(nextMeta, { seed: 9002 });
    assert.equal(getRollbackOffer(nextLife).price, 0.99);
  });
}

function cloneBorn(engine) {
  return JSON.parse(JSON.stringify(engine.run.characterState.born));
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value));
}

main().catch((error) => {
  process.exitCode = 1;
  throw error;
});
