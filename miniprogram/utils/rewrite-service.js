const {
  buildOpeningRewriteRequest,
  buildEventRewriteRequest,
  buildEndingRewriteRequest,
  validateRewriteResponse
} = require("./rewrite-schema");
const { normalizeRuntimeConfig } = require("./runtime-config");
const { resolveProvider } = require("./ai-providers");

const MAX_LOG_COUNT = 40;
const rewriteLogs = [];

function buildBaseViewModel(engine, runtimeConfig) {
  const config = normalizeRuntimeConfig(runtimeConfig);
  if (!engine || !engine.run) {
    return {
      rewriteMode: config.rewriteMode,
      rewriteProvider: config.provider,
      rewriteFallbackUsed: false,
      rewriteReason: ""
    };
  }

  const run = engine.run;
  return {
    screen: run.phase === "opening" ? "opening" : run.phase === "ending" ? "ending" : "playing",
    statusLine: run.narrativeProjection ? run.narrativeProjection.feeling : "",
    undercurrent: run.narrativeProjection ? run.narrativeProjection.undercurrent : [],
    openingTitle: run.openingNode ? run.openingNode.title : "",
    openingText: run.openingNode ? run.openingNode.text : "",
    narrativeText: run.currentNode ? run.currentNode.text : "",
    choices: run.currentNode ? run.currentNode.choices : [],
    safetyWarning: run.pendingSafetyWarning || "",
    endingText: run.endingSummary ? run.endingSummary.text : "",
    endingKeywords: run.endingSummary ? run.endingSummary.keywords : [],
    shareLine: run.endingSummary
      ? run.endingSummary.share_line
      : "人生无法选择开局，但你可以决定走向。",
    lifeLabel: `第 ${run.runIndex} 段人生`,
    rewriteMode: config.rewriteMode,
    rewriteProvider: config.provider,
    rewriteFallbackUsed: false,
    rewriteReason: ""
  };
}

async function enhanceViewModel(engine, baseViewModel, runtimeConfig, options) {
  const config = normalizeRuntimeConfig(runtimeConfig);
  const baseView = Object.assign({}, baseViewModel || buildBaseViewModel(engine, config));

  if (!engine || !engine.run || config.rewriteMode !== "ai_rewrite") {
    return baseView;
  }

  const provider = resolveProvider(config, options && options.providers);
  if (config.enableRewriteLogs) {
    pushLog({
      level: "info",
      slot: "request",
      provider: provider.name,
      reason: `rewrite_mode=${config.rewriteMode}`
    });
  }
  const health = await safeHealthCheck(provider);
  if (!health.ok) {
    if (config.enableRewriteLogs) {
      pushLog({
        level: "warn",
        slot: "healthcheck",
        provider: provider.name,
        reason: health.reason || "health_check_failed"
      });
    }
  }

  const request = buildRequestForCurrentScreen(engine.run);
  if (!request) {
    return baseView;
  }

  try {
    const result = await withTimeout(
      provider.generateRewrite(request),
      config.rewriteTimeoutMs
    );
    const validation = validateRewriteResponse(request.slot, result);
    if (!validation.ok) {
      return fallbackView(baseView, {
        slot: request.slot,
        provider: provider.name,
        reason: validation.reason
      }, config);
    }
    if (config.enableRewriteLogs) {
      pushLog({
        level: "info",
        slot: request.slot,
        provider: provider.name,
        reason: "rewrite_success"
      });
    }
    return applyRewriteToView(baseView, request.slot, validation.value, provider.name, false, "");
  } catch (error) {
    return fallbackView(baseView, {
      slot: request.slot,
      provider: provider.name,
      reason: error && error.message ? error.message : "rewrite_failed"
    }, config);
  }
}

function buildRequestForCurrentScreen(run) {
  if (!run) {
    return null;
  }
  if (run.phase === "opening" && run.openingNode) {
    return buildOpeningRewriteRequest(run);
  }
  if (run.phase === "playing" && run.currentNode) {
    return buildEventRewriteRequest(run);
  }
  if (run.phase === "ending" && run.endingSummary) {
    return buildEndingRewriteRequest(run);
  }
  return null;
}

function applyRewriteToView(baseView, slot, rewritten, providerName, fallbackUsed, reason) {
  const nextView = Object.assign({}, baseView, {
    rewriteProvider: providerName,
    rewriteFallbackUsed: fallbackUsed,
    rewriteReason: reason || ""
  });

  if (slot === "opening") {
    nextView.openingText = rewritten.text;
  }
  if (slot === "event") {
    nextView.narrativeText = rewritten.text;
  }
  if (slot === "ending") {
    nextView.endingText = rewritten.text;
    if (rewritten.shareLine) {
      nextView.shareLine = rewritten.shareLine;
    }
  }

  return nextView;
}

function fallbackView(baseView, logEntry, config) {
  if (config.enableRewriteLogs) {
    pushLog(Object.assign({ level: "warn" }, logEntry));
  }
  return applyRewriteToView(
    baseView,
    logEntry.slot,
    {
      text:
        logEntry.slot === "opening"
          ? baseView.openingText
          : logEntry.slot === "ending"
            ? baseView.endingText
            : baseView.narrativeText,
      shareLine: baseView.shareLine
    },
    "fallback",
    true,
    logEntry.reason
  );
}

async function safeHealthCheck(provider) {
  try {
    return await withTimeout(provider.healthCheck(), 5000);
  } catch (error) {
    return {
      ok: false,
      reason: error && error.message ? error.message : "health_check_failed"
    };
  }
}

function withTimeout(promise, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("rewrite_timeout"));
    }, timeoutMs);

    Promise.resolve(promise)
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function pushLog(entry) {
  rewriteLogs.push(
    Object.assign(
      {
        timestamp: new Date().toISOString()
      },
      entry
    )
  );
  while (rewriteLogs.length > MAX_LOG_COUNT) {
    rewriteLogs.shift();
  }
  if (entry.level === "warn") {
    console.warn("[rewrite-fallback]", entry);
  } else {
    console.log("[rewrite]", entry);
  }
}

function getRewriteLogs() {
  return rewriteLogs.slice();
}

module.exports = {
  buildBaseViewModel,
  enhanceViewModel,
  getRewriteLogs
};
