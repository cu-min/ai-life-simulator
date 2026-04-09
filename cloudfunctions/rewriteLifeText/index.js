const http = require("http");
const https = require("https");
const cloud = require("wx-server-sdk");
const { buildMessages } = require("./prompt-template");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const MAX_TEXT_LENGTH = 640;
const MAX_SHARE_LINE_LENGTH = 80;
const MAX_OPTION_LENGTH = 18;
const CACHE_TTL_MS = 30000;
const responseCache = new Map();
const httpAgent = new http.Agent({ keepAlive: true });
const httpsAgent = new https.Agent({ keepAlive: true });

exports.main = async (event) => {
  const action = event && event.action;
  console.log("[rewriteLifeText] incoming", {
    action,
    hasPayload: Boolean(event && event.payload),
    payloadKeys: event && event.payload && typeof event.payload === "object"
      ? Object.keys(event.payload)
      : []
  });
  if (action === "healthCheck") {
    return handleHealthCheck();
  }
  if (action === "generateStoryTurn" || action === "generateRewrite") {
    return handleGenerateStoryTurn(event.payload || {});
  }
  console.warn("[rewriteLifeText] unknown_action", { action });
  return createErrorResponse("unknown_action");
};

function handleHealthCheck() {
  const config = getConfig();
  if (!config.apiKey || !config.endpoint || !config.model) {
    console.warn("[rewriteLifeText] healthcheck_missing_config", {
      missing: collectMissingConfig(config)
    });
    return {
      ok: false,
      reason: `missing_rewrite_config:${collectMissingConfig(config).join(",")}`
    };
  }
  console.log("[rewriteLifeText] healthcheck_ok", {
    endpoint: maskEndpoint(config.endpoint),
    model: config.model
  });
  return {
    ok: true,
    provider: "cloud_proxy",
    endpoint: maskEndpoint(config.endpoint),
    model: config.model
  };
}

async function handleGenerateStoryTurn(payload) {
  try {
    const config = getConfig();
    if (!config.apiKey || !config.endpoint || !config.model) {
      console.warn("[rewriteLifeText] missing_config", {
        slot: payload && payload.slot,
        missing: collectMissingConfig(config)
      });
      return createErrorResponse("missing_rewrite_config", payload && payload.slot, false);
    }

    const request = sanitizePayload(payload);
    if (!request.ok) {
      console.warn("[rewriteLifeText] invalid_payload", {
        slot: payload && payload.slot,
        reason: request.reason,
        payloadKeys: payload && typeof payload === "object" ? Object.keys(payload) : []
      });
      return createErrorResponse("invalid_payload", payload && payload.slot, false);
    }

    const cacheKey = createCacheKey(request.value);
    const cached = readCache(cacheKey);
    if (cached) {
      console.log("[rewriteLifeText] cache_hit", {
        slot: request.value.slot
      });
      return cached;
    }

    console.log("[rewriteLifeText] upstream_request", {
      slot: request.value.slot,
      endpoint: maskEndpoint(config.endpoint),
      model: config.model,
      timeoutMs: config.timeoutMs
    });
    const responseText = await callOpenAICompat(
      {
        endpoint: config.endpoint,
        apiKey: config.apiKey,
        model: config.model,
        timeoutMs: config.timeoutMs,
        temperature: config.temperature,
        maxTokens: config.maxTokens
      },
      buildMessages(request.value)
    );

    const parsed = parseModelJson(responseText, request.value.slot);
    if (!parsed.ok) {
      console.warn("[rewriteLifeText] invalid_model_json", {
        slot: request.value.slot,
        reason: parsed.reason,
        preview: limit(responseText, 220)
      });
      return createErrorResponse(parsed.reason, request.value.slot);
    }

    const successResponse = createSuccessResponse(parsed.value);
    console.log("[rewriteLifeText] upstream_success", {
      slot: request.value.slot,
      textLength: successResponse.text.length,
      choiceCount: successResponse.choices.length
    });
    writeCache(cacheKey, successResponse);
    return successResponse;
  } catch (error) {
    const errorCode = inferErrorCode(error);
    console.error("[rewriteLifeText] upstream_error", {
      slot: payload && payload.slot,
      code: errorCode,
      message: error && error.message ? error.message : "unknown_error"
    });
    return createErrorResponse(errorCode, payload && payload.slot);
  }
}

function getConfig() {
  return {
    endpoint: String(
      process.env.REWRITE_BASE_URL || process.env.OPENAI_BASE_URL || ""
    ).trim(),
    apiKey: String(
      process.env.REWRITE_API_KEY || process.env.OPENAI_API_KEY || ""
    ).trim(),
    model: String(
      process.env.REWRITE_MODEL || process.env.OPENAI_MODEL || ""
    ).trim(),
    timeoutMs: toNumber(process.env.REWRITE_TIMEOUT_MS, 12000),
    temperature: toNumber(process.env.REWRITE_TEMPERATURE, 0.55),
    maxTokens: toNumber(process.env.REWRITE_MAX_TOKENS, 220)
  };
}

function sanitizePayload(payload) {
  const safe = payload && typeof payload === "object" ? payload : {};
  if (!safe.slot || !safe.permanentProfile || !safe.currentNarrative) {
    return {
      ok: false,
      reason: "invalid_payload"
    };
  }

  return {
    ok: true,
    value: {
      slot: String(safe.slot || "event").trim(),
      permanentProfile: trimContext(
        safe.permanentProfile && typeof safe.permanentProfile === "object"
          ? safe.permanentProfile
          : {}
      ),
      currentNarrative: limit(safe.currentNarrative, 1200),
      keyNodes: Array.isArray(safe.keyNodes)
        ? safe.keyNodes.map((item) => limit(item, 100)).filter(Boolean).slice(-5)
        : [],
      userInput: trimContext(
        safe.userInput && typeof safe.userInput === "object"
          ? safe.userInput
          : {}
      ),
      parsedIntent: trimContext(
        safe.parsedIntent && typeof safe.parsedIntent === "object" ? safe.parsedIntent : {}
      ),
      phase: limit(safe.phase, 12),
      roundCount: toNumber(safe.roundCount, 0),
      relationshipSummary: Array.isArray(safe.relationshipSummary)
        ? safe.relationshipSummary.map((item) => limit(item, 80)).filter(Boolean).slice(0, 4)
        : []
    }
  };
}

function trimContext(context) {
  const json = JSON.stringify(context);
  if (json.length <= 1800) {
    return context;
  }
  const shallow = {};
  Object.keys(context).forEach((key) => {
    shallow[key] = typeof context[key] === "string" ? limit(context[key], 120) : context[key];
  });
  return shallow;
}

function callOpenAICompat(config, messages) {
  const url = normalizeEndpoint(config.endpoint);
  const body = JSON.stringify({
    model: config.model,
    temperature: config.temperature,
    max_tokens: config.maxTokens,
    response_format: {
      type: "json_object"
    },
    messages
  });
  const transport = url.protocol === "http:" ? http : https;

  const options = {
    protocol: url.protocol,
    hostname: url.hostname,
    port: url.port || (url.protocol === "https:" ? 443 : 80),
    path: `${url.pathname}${url.search}`,
    method: "POST",
    agent: url.protocol === "http:" ? httpAgent : httpsAgent,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(body),
      Authorization: `Bearer ${config.apiKey}`
    },
    timeout: config.timeoutMs
  };

  return new Promise((resolve, reject) => {
    const req = transport.request(options, (res) => {
      let raw = "";
      res.on("data", (chunk) => {
        raw += chunk;
      });
      res.on("end", () => {
        try {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(
              new Error(
                `upstream_http_${res.statusCode}:${limit(raw, 220)}`
              )
            );
            return;
          }
          const parsed = JSON.parse(raw);
          const content = getMessageContent(parsed);
          if (!content) {
            reject(new Error("empty_model_content"));
            return;
          }
          resolve(content);
        } catch (error) {
          reject(error);
        }
      });
    });

    req.on("error", (error) => {
      reject(error);
    });

    req.on("timeout", () => {
      req.destroy(new Error("upstream_timeout"));
    });

    req.write(body);
    req.end();
  });
}

function normalizeEndpoint(endpoint) {
  const url = new URL(endpoint);
  const path = url.pathname || "/";
  if (path === "/" || path === "") {
    url.pathname = "/v1/chat/completions";
  }
  return url;
}

function getMessageContent(parsed) {
  const choice = parsed &&
    parsed.choices &&
    Array.isArray(parsed.choices) &&
    parsed.choices[0];

  if (!choice || !choice.message) {
    return "";
  }

  const content = choice.message.content;
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }
        if (item && item.type === "output_text" && item.text) {
          return item.text;
        }
        return item && item.text ? item.text : "";
      })
      .join("");
  }
  return "";
}

function parseModelJson(text, slot) {
  const source = String(text || "").trim();
  const extracted = extractJsonBlock(source);
  if (!extracted) {
    return {
      ok: false,
      reason: "invalid_model_json"
    };
  }

  try {
    const parsed = JSON.parse(extracted);
    const normalized = {
      text: limit(parsed.text, MAX_TEXT_LENGTH)
    };
    if (!normalized.text) {
      return {
        ok: false,
        reason: "missing_story_text"
      };
    }
    normalized.shareLine =
      slot === "ending" && parsed.shareLine
        ? limit(parsed.shareLine, MAX_SHARE_LINE_LENGTH)
        : "";
    normalized.choices = normalizeChoices(parsed.choices || parsed.nextOptions, slot);
    normalized.state_update = normalizeStateUpdate(parsed.state_update);
    return {
      ok: true,
      value: normalized
    };
  } catch (error) {
    return {
      ok: false,
      reason: "invalid_model_json"
    };
  }
}

function createSuccessResponse(response) {
  return {
    ok: true,
    text: String(response && response.text ? response.text : "").trim(),
    shareLine: String(response && response.shareLine ? response.shareLine : "").trim(),
    choices: Array.isArray(response && response.choices) ? response.choices.slice(0, 3) : [],
    state_update: normalizeStateUpdate(response && response.state_update)
  };
}

function createErrorResponse(code, slot, retryable) {
  return {
    ok: false,
    text: "",
    shareLine: "",
    choices: [],
    state_update: createEmptyStateUpdate(),
    errorCode: code || "cloud_request_failed",
    errorMessage: getErrorMessage(code),
    retryable: retryable !== false,
    slot: slot || "event"
  };
}

function normalizeChoices(nextOptions, slot) {
  if (slot !== "event") {
    return [];
  }
  if (!Array.isArray(nextOptions)) {
    return ["往前走一步", "先把日子稳住", "再观察一下"];
  }
  const normalized = [];
  nextOptions
    .map((item) => limit(item, MAX_OPTION_LENGTH))
    .filter(Boolean)
    .slice(0, 5)
    .forEach((item) => {
      if (!normalized.includes(item)) {
        normalized.push(item);
      }
    });
  const fallback = ["往前走一步", "先把日子稳住", "再观察一下"];
  fallback.forEach((item) => {
    if (normalized.length < 3 && !normalized.includes(item)) {
      normalized.push(item);
    }
  });
  return normalized.slice(0, 3);
}

function extractJsonBlock(text) {
  const fencedMatch = text.match(/```json\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    return fencedMatch[1].trim();
  }
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return "";
  }
  return text.slice(start, end + 1);
}

function limit(value, max) {
  return String(value || "").trim().slice(0, max);
}

function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function collectMissingConfig(config) {
  const missing = [];
  if (!config.endpoint) {
    missing.push("REWRITE_BASE_URL");
  }
  if (!config.apiKey) {
    missing.push("REWRITE_API_KEY");
  }
  if (!config.model) {
    missing.push("REWRITE_MODEL");
  }
  return missing;
}

function maskEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    return `${url.protocol}//${url.host}${url.pathname}`;
  } catch (error) {
    return "";
  }
}

function createEmptyStateUpdate() {
  return {
    money: 0,
    health: 0,
    emotion: "",
    life_satisfaction: 0,
    age_increment: 1,
    career: null,
    location: null,
    relationship: null,
    skill_growth: null,
    personality_shift: null,
    value_shift: null,
    is_key_event: false,
    is_major_event: false,
    event_summary: null,
    life_tags_add: [],
    life_tags_remove: []
  };
}

function normalizeStateUpdate(update) {
  const safe = update && typeof update === "object" ? update : {};
  return {
    money: clampNumber(safe.money, -100000, 100000, 0),
    health: clampNumber(safe.health, -0.2, 0.2, 0),
    emotion: safe.emotion ? limit(safe.emotion, 16) : "",
    life_satisfaction: clampNumber(safe.life_satisfaction, -0.2, 0.2, 0),
    age_increment: clampNumber(safe.age_increment, 0, 2, 1),
    career: safe.career && typeof safe.career === "object" ? safe.career : null,
    location: safe.location && typeof safe.location === "object" ? safe.location : null,
    relationship: safe.relationship && typeof safe.relationship === "object" ? safe.relationship : null,
    skill_growth: safe.skill_growth && typeof safe.skill_growth === "object" ? safe.skill_growth : null,
    personality_shift: safe.personality_shift && typeof safe.personality_shift === "object" ? safe.personality_shift : null,
    value_shift: safe.value_shift && typeof safe.value_shift === "object" ? safe.value_shift : null,
    is_key_event: Boolean(safe.is_key_event),
    is_major_event: Boolean(safe.is_major_event),
    event_summary: safe.event_summary ? limit(safe.event_summary, 80) : null,
    life_tags_add: Array.isArray(safe.life_tags_add)
      ? safe.life_tags_add.map((item) => limit(item, 20)).filter(Boolean).slice(0, 4)
      : [],
    life_tags_remove: Array.isArray(safe.life_tags_remove)
      ? safe.life_tags_remove.map((item) => limit(item, 20)).filter(Boolean).slice(0, 4)
      : []
  };
}

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

function inferErrorCode(error) {
  const message = String((error && error.message) || "");
  if (/timeout/i.test(message)) {
    return "upstream_timeout";
  }
  if (/invalid_model_json|missing_story_text/i.test(message)) {
    return "invalid_model_json";
  }
  return "cloud_request_failed";
}

function getErrorMessage(code) {
  switch (code) {
    case "missing_rewrite_config":
      return "AI 服务还没配置好，请先检查云函数环境变量。";
    case "invalid_payload":
      return "请求格式不完整，请重新发起一次。";
    case "invalid_model_json":
      return "AI 返回格式不对，请稍后重试。";
    case "upstream_timeout":
      return "AI 生成超时了，请重试一次。";
    case "unknown_action":
      return "云函数动作未识别，请更新小程序和云函数版本。";
    default:
      return "AI 服务暂时不稳定，请重试一次。";
  }
}

function createCacheKey(payload) {
  return JSON.stringify(payload);
}

function readCache(key) {
  const cached = responseCache.get(key);
  if (!cached) {
    return null;
  }
  if (Date.now() - cached.createdAt > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return cached.value;
}

function writeCache(key, value) {
  responseCache.set(key, {
    createdAt: Date.now(),
    value
  });
  if (responseCache.size > 60) {
    const oldestKey = responseCache.keys().next().value;
    responseCache.delete(oldestKey);
  }
}

exports.__test__ = {
  parseModelJson,
  createErrorResponse,
  createSuccessResponse
};
