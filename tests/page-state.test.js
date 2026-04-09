const assert = require("node:assert/strict");

const {
  clearAsyncFeedback,
  buildOpeningErrorState,
  buildContinueErrorState,
  buildPlayingErrorState
} = require("../miniprogram/pages/index/page-state");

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
  await runTest("opening error state never falls back to pending copy", async () => {
    const state = buildOpeningErrorState({
      code: "client_timeout"
    });

    assert.equal(state.screen, "opening");
    assert.equal(state.openingText.includes("AI 文案生成中"), false);
    assert.equal(state.retryAction, "opening");
    assert.equal(state.isGenerating, false);
  });

  await runTest("continue error state preserves the current opening text", async () => {
    const state = buildContinueErrorState(
      {
        code: "cloud_request_failed"
      },
      "你十八岁。\n\n天还没亮。"
    );

    assert.match(state.openingText, /你十八岁/);
    assert.equal(state.retryAction, "continue");
    assert.equal(state.retryLabel, "重新继续");
  });

  await runTest("playing error state restores content and releases the button state", async () => {
    const state = buildPlayingErrorState(
      {
        code: "client_timeout"
      },
      {
        narrativeText: "风从街口吹过来。",
        choices: ["去深圳看看", "先把工作接住", "再拖一阵"],
        selectedChoiceIndex: 1,
        freeformInput: "我想继续试试"
      }
    );

    assert.equal(state.narrativeText, "风从街口吹过来。");
    assert.deepEqual(state.choices, ["去深圳看看", "先把工作接住", "再拖一阵"]);
    assert.equal(state.retryAction, "event");
    assert.equal(state.isGenerating, false);
  });

  await runTest("clearAsyncFeedback resets retry markers", async () => {
    assert.deepEqual(clearAsyncFeedback(), {
      errorNotice: "",
      retryAction: "",
      retryLabel: ""
    });
  });
}

main().catch((error) => {
  process.exitCode = 1;
  throw error;
});
