const assert = require("node:assert/strict");

const cloudFunction = require("../cloudfunctions/rewriteLifeText/index.js");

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

async function withPatchedEnv(patch, callback) {
  const previous = {};
  Object.keys(patch).forEach((key) => {
    previous[key] = process.env[key];
    process.env[key] = patch[key];
  });

  try {
    await callback();
  } finally {
    Object.keys(patch).forEach((key) => {
      if (typeof previous[key] === "undefined") {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    });
  }
}

async function main() {
  await runTest("generateStoryTurn returns structured config errors", async () => {
    await withPatchedEnv(
      {
        REWRITE_BASE_URL: "",
        REWRITE_API_KEY: "",
        REWRITE_MODEL: ""
      },
      async () => {
        const response = await cloudFunction.main({
          action: "generateStoryTurn",
          payload: {
            slot: "event",
            permanentProfile: {},
            currentNarrative: "你今年 18 岁。"
          }
        });

        assert.equal(response.ok, false);
        assert.equal(response.errorCode, "missing_rewrite_config");
        assert.equal(typeof response.text, "string");
        assert.ok(Array.isArray(response.choices));
        assert.ok(response.state_update);
      }
    );
  });

  await runTest("generateRewrite alias stays compatible during deployment skew", async () => {
    await withPatchedEnv(
      {
        REWRITE_BASE_URL: "",
        REWRITE_API_KEY: "",
        REWRITE_MODEL: ""
      },
      async () => {
        const response = await cloudFunction.main({
          action: "generateRewrite",
          payload: {
            slot: "opening",
            permanentProfile: {},
            currentNarrative: "你今年 18 岁。"
          }
        });

        assert.equal(response.ok, false);
        assert.equal(response.errorCode, "missing_rewrite_config");
      }
    );
  });

  await runTest("model payload parsing accepts nextOptions and normalizes to choices", async () => {
    const parsed = cloudFunction.__test__.parseModelJson(
      JSON.stringify({
        text: "风从街口吹过来。",
        nextOptions: ["去深圳看看", "先把工作接住", "再拖一阵"],
        state_update: {
          money: -1200,
          age_increment: 1
        }
      }),
      "event"
    );

    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.value.choices, ["去深圳看看", "先把工作接住", "再拖一阵"]);
  });

  await runTest("error responses keep the stable transport shape", async () => {
    const response = cloudFunction.__test__.createErrorResponse("upstream_timeout", "event");

    assert.equal(response.ok, false);
    assert.equal(response.errorCode, "upstream_timeout");
    assert.equal(response.text, "");
    assert.ok(Array.isArray(response.choices));
    assert.ok(response.state_update);
  });
}

main().catch((error) => {
  process.exitCode = 1;
  throw error;
});
