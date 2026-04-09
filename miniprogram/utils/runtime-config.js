const STORAGE_KEY = "life-runtime-config";

const DEFAULT_RUNTIME_CONFIG = {
  rewriteMode: "ai_rewrite",
  provider: "cloud_proxy",
  rewriteTimeoutMs: 15000,
  cloudFunctionName: "rewriteLifeText"
};

const ALLOWED_MODES = ["ai_rewrite"];

function normalizeRuntimeConfig(config) {
  const merged = Object.assign({}, DEFAULT_RUNTIME_CONFIG, config || {});
  return {
    rewriteMode: ALLOWED_MODES.includes(merged.rewriteMode)
      ? merged.rewriteMode
      : DEFAULT_RUNTIME_CONFIG.rewriteMode,
    provider:
      typeof merged.provider === "string" && merged.provider.trim()
        ? merged.provider.trim()
        : DEFAULT_RUNTIME_CONFIG.provider,
    rewriteTimeoutMs:
      typeof merged.rewriteTimeoutMs === "number" && merged.rewriteTimeoutMs > 0
        ? merged.rewriteTimeoutMs
        : DEFAULT_RUNTIME_CONFIG.rewriteTimeoutMs,
    cloudFunctionName:
      typeof merged.cloudFunctionName === "string" && merged.cloudFunctionName.trim()
        ? merged.cloudFunctionName.trim()
        : DEFAULT_RUNTIME_CONFIG.cloudFunctionName
  };
}

function getModeLabel(mode) {
  return mode === "ai_rewrite" ? "AI 动态生成" : "AI 动态生成";
}

function isValidRewriteMode(mode) {
  return ALLOWED_MODES.includes(mode);
}

module.exports = {
  STORAGE_KEY,
  DEFAULT_RUNTIME_CONFIG,
  normalizeRuntimeConfig,
  getModeLabel,
  isValidRewriteMode
};
