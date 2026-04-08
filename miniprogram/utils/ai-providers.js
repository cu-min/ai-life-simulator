function createMockProvider() {
  return {
    name: "mock",
    async healthCheck() {
      return {
        ok: true,
        provider: "mock"
      };
    },
    async generateRewrite(input) {
      if (input.slot === "opening") {
        return {
          text: appendExtraLine(
            input.baseText,
            pickOne([
              "那时候。你还不知道这点钱会把你带去哪里。",
              "门还没有打开。可风已经进来了。"
            ], input.context.seedId)
          )
        };
      }

      if (input.slot === "event") {
        return {
          text: appendExtraLine(
            input.baseText,
            input.context.summaryDelta[0] || "你知道，这一步会把生活往另一边带。"
          )
        };
      }

      if (input.slot === "ending") {
        return {
          text: appendExtraLine(
            input.baseText,
            "很多年以后再回头看。你会承认，这一路并不算白走。"
          ),
          shareLine:
            pickOne(
              [
                "这一局，我没走成标准答案，但我还是把路走长了。",
                "这一局，我没有完全赢，但我确实活成了另一种样子。"
              ],
              input.context.keywords.join("-")
            )
        };
      }

      return {
        text: input.baseText
      };
    }
  };
}

function createFallbackProvider() {
  return {
    name: "fallback",
    async healthCheck() {
      return {
        ok: true,
        provider: "fallback"
      };
    },
    async generateRewrite(input) {
      return {
        text: input.baseText,
        shareLine: input.shareLine || ""
      };
    }
  };
}

function createCloudProxyProvider(config) {
  let healthCache = null;
  let healthCacheAt = 0;

  return {
    name: "cloud_proxy",
    async healthCheck() {
      const now = Date.now();
      if (healthCache && now - healthCacheAt < 15000) {
        return healthCache;
      }

      if (!hasCloudRuntime()) {
        healthCache = {
          ok: false,
          provider: "cloud_proxy",
          reason: "wx.cloud is unavailable"
        };
        healthCacheAt = now;
        return healthCache;
      }

      try {
        const response = await callCloudFunction(config.cloudFunctionName, {
          action: "healthCheck"
        });
        const result = normalizeCloudResult(response);
        healthCache = {
          ok: Boolean(result.ok),
          provider: "cloud_proxy",
          reason: result.reason || ""
        };
        healthCacheAt = now;
        return healthCache;
      } catch (error) {
        healthCache = {
          ok: false,
          provider: "cloud_proxy",
          reason: error && error.message ? error.message : "cloud_health_check_failed"
        };
        healthCacheAt = now;
        return healthCache;
      }
    },
    async generateRewrite(input) {
      if (!hasCloudRuntime()) {
        throw new Error("wx.cloud is unavailable");
      }

      const response = await callCloudFunction(config.cloudFunctionName, {
        action: "generateRewrite",
        payload: input
      });
      const result = normalizeCloudResult(response);
      if (!result.ok) {
        throw new Error(result.reason || "cloud_rewrite_failed");
      }
      return result.data || {};
    }
  };
}

function createBuiltInProviders(config) {
  return {
    mock: createMockProvider(),
    fallback: createFallbackProvider(),
    cloud_proxy: createCloudProxyProvider(config || {})
  };
}

function resolveProvider(config, customProviders) {
  const registry = Object.assign(
    {},
    createBuiltInProviders(config),
    customProviders || {}
  );

  return registry[config.provider] || registry.fallback;
}

function appendExtraLine(baseText, line) {
  const source = String(baseText || "").trim();
  const suffix = String(line || "").trim();
  if (!suffix || source.includes(suffix)) {
    return source;
  }
  return `${source}\n\n${suffix}`;
}

function pickOne(list, seed) {
  const items = list || [];
  if (!items.length) {
    return "";
  }
  const source = String(seed || "0");
  let total = 0;
  for (let i = 0; i < source.length; i += 1) {
    total += source.charCodeAt(i);
  }
  return items[total % items.length];
}

function hasCloudRuntime() {
  return typeof wx !== "undefined" && wx.cloud && typeof wx.cloud.callFunction === "function";
}

function callCloudFunction(name, data) {
  return wx.cloud.callFunction({
    name,
    data
  });
}

function normalizeCloudResult(response) {
  if (response && typeof response === "object" && response.result) {
    return response.result;
  }
  return response || {};
}

module.exports = {
  resolveProvider
};
