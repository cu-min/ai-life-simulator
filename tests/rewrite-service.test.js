const assert = require("node:assert/strict");

const {
  createEngine
} = require("../miniprogram/utils/story-engine");
const {
  buildBaseViewModel,
  enhanceViewModel
} = require("../miniprogram/utils/rewrite-service");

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

async function main() {
  await runTest("local_only mode keeps base text unchanged", async () => {
    const engine = createEngine(null, { seed: 1357 });
    const baseView = buildBaseViewModel(engine, {
      rewriteMode: "local_only",
      provider: "mock"
    });
    const enhanced = await enhanceViewModel(
      engine,
      baseView,
      { rewriteMode: "local_only", provider: "mock" },
      {
        providers: {
          mock: {
            name: "mock",
            async healthCheck() {
              throw new Error("should not be called");
            },
            async generateRewrite() {
              throw new Error("should not be called");
            }
          }
        }
      }
    );

    assert.equal(enhanced.openingText, baseView.openingText);
    assert.equal(enhanced.rewriteFallbackUsed, false);
  });

  await runTest("ai_rewrite falls back to local text when provider fails", async () => {
    const engine = createEngine(null, { seed: 2468 });
    const baseView = buildBaseViewModel(engine, {
      rewriteMode: "ai_rewrite",
      provider: "failing"
    });
    const enhanced = await enhanceViewModel(
      engine,
      baseView,
      { rewriteMode: "ai_rewrite", provider: "failing", rewriteTimeoutMs: 100 },
      {
        providers: {
          failing: {
            name: "failing",
            async healthCheck() {
              return { ok: true };
            },
            async generateRewrite() {
              throw new Error("provider exploded");
            }
          }
        }
      }
    );

    assert.equal(enhanced.openingText, baseView.openingText);
    assert.equal(enhanced.rewriteFallbackUsed, true);
    assert.equal(enhanced.rewriteProvider, "fallback");
  });

  await runTest("ai_rewrite still tries generate when healthcheck fails", async () => {
    const engine = createEngine(null, { seed: 4321 });
    const baseView = buildBaseViewModel(engine, {
      rewriteMode: "ai_rewrite",
      provider: "half-broken"
    });
    const enhanced = await enhanceViewModel(
      engine,
      baseView,
      { rewriteMode: "ai_rewrite", provider: "half-broken", rewriteTimeoutMs: 1000 },
      {
        providers: {
          "half-broken": {
            name: "half-broken",
            async healthCheck() {
              return { ok: false, reason: "health_probe_failed" };
            },
            async generateRewrite(input) {
              return { text: `${input.baseText}\n\n风从门缝里进来。` };
            }
          }
        }
      }
    );

    assert.equal(enhanced.rewriteFallbackUsed, false);
    assert.equal(enhanced.rewriteProvider, "half-broken");
    assert.match(enhanced.openingText, /风从门缝里进来/);
  });

  await runTest("cloud_proxy falls back when wx.cloud is unavailable", async () => {
    const engine = createEngine(null, { seed: 8642 });
    const baseView = buildBaseViewModel(engine, {
      rewriteMode: "ai_rewrite",
      provider: "cloud_proxy"
    });
    const enhanced = await enhanceViewModel(
      engine,
      baseView,
      { rewriteMode: "ai_rewrite", provider: "cloud_proxy", rewriteTimeoutMs: 1000 }
    );

    assert.equal(enhanced.openingText, baseView.openingText);
    assert.equal(enhanced.rewriteFallbackUsed, true);
    assert.equal(enhanced.rewriteProvider, "fallback");
  });

  await runTest("ai_rewrite preserves structural fields while replacing text", async () => {
    const engine = createEngine(null, { seed: 9753 });
    const baseView = buildBaseViewModel(engine, {
      rewriteMode: "ai_rewrite",
      provider: "mock"
    });
    const enhanced = await enhanceViewModel(
      engine,
      baseView,
      { rewriteMode: "ai_rewrite", provider: "mock", rewriteTimeoutMs: 1000 }
    );

    assert.equal(enhanced.screen, baseView.screen);
    assert.equal(enhanced.lifeLabel, baseView.lifeLabel);
    assert.deepEqual(enhanced.endingKeywords, baseView.endingKeywords);
    assert.notEqual(enhanced.openingText, "");
  });
}

main().catch((error) => {
  process.exitCode = 1;
  throw error;
});
