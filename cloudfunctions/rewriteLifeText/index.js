const http = require("http");
const https = require("https");
const cloud = require("wx-server-sdk");
const { buildMessages } = require("./prompt-template");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const MAX_TEXT_LENGTH = 1200;
const MAX_SHARE_LINE_LENGTH = 80;
const MAX_OPTION_LENGTH = 20;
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
  const startedAt = Date.now();
  const config = getConfig();
  try {
    if (!config.apiKey || !config.endpoint || !config.model) {
      console.warn("[rewriteLifeText] missing_config", {
        missing: collectMissingConfig(config)
      });
      return createErrorResponse("missing_rewrite_config", null, false);
    }

    const request = sanitizePayload(payload);
    if (!request.ok) {
      console.warn("[rewriteLifeText] invalid_payload", {
        reason: request.reason,
        payloadKeys: payload && typeof payload === "object" ? Object.keys(payload) : []
      });
      return createErrorResponse("invalid_payload", null, false);
    }

    console.log("[rewriteLifeText] upstream_request", {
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

    const parsed = parseModelJson(responseText);
    if (!parsed.ok) {
      console.warn("[rewriteLifeText] invalid_model_json", {
        reason: parsed.reason,
        preview: limit(responseText, 220)
      });
      return createErrorResponse(parsed.reason, null);
    }

    const successResponse = createSuccessResponse(parsed.value);
    console.log("[rewriteLifeText] upstream_success", {
      timeoutMs: config.timeoutMs,
      elapsedMs: Date.now() - startedAt,
      npcMessageCount: successResponse.npc_messages.length,
      choiceCount: successResponse.quick_replies.length
    });
    return successResponse;
  } catch (error) {
    const errorCode = inferErrorCode(error);
    console.error("[rewriteLifeText] upstream_error", {
      timeoutMs: config.timeoutMs,
      elapsedMs: Date.now() - startedAt,
      code: errorCode,
      message: error && error.message ? error.message : "unknown_error"
    });
    return createErrorResponse(errorCode, null);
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
    timeoutMs: toNumber(process.env.REWRITE_TIMEOUT_MS, 12000),  // 默认 12 秒，留余量让云函数在 20s 限制内返回错误
    temperature: toNumber(process.env.REWRITE_TEMPERATURE, 1.0),  // 规范要求 1.0，保证重玩差异
    maxTokens: toNumber(process.env.REWRITE_MAX_TOKENS, 150)      // 规范要求 150
  };
}

function sanitizePayload(payload) {
  const safe = payload && typeof payload === "object" ? payload : {};

  // 新的聊天格式：需要 script 和 chatHistory
  if (!safe.script || !Array.isArray(safe.chatHistory)) {
    return {
      ok: false,
      reason: "invalid_payload"
    };
  }

  return {
    ok: true,
    value: {
      script: trimContext(safe.script),
      chatHistory: Array.isArray(safe.chatHistory)
        ? safe.chatHistory.slice(-10).map(msg => ({
            role: msg.role,
            text: limit(msg.text, 200)
          }))
        : [],
      playerInput: limit(safe.playerInput, 200),
      round: toNumber(safe.round, 1),
      relationship: toNumber(safe.relationship, 0.5),
      tension: toNumber(safe.tension, 0.2)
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
    }
  };

  return new Promise((resolve, reject) => {
    let settled = false;

    // 用 setTimeout 实现真正的总时长超时，避免 http.request timeout 只覆盖 socket 空闲的问题
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req.destroy();
      reject(new Error("upstream_timeout"));
    }, config.timeoutMs);

    const req = transport.request(options, (res) => {
      let raw = "";
      res.on("data", (chunk) => {
        raw += chunk;
      });
      res.on("end", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`upstream_http_${res.statusCode}:${limit(raw, 220)}`));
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
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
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

function parseModelJson(text) {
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

    // 新的聊天格式：npc_messages, emotion, quick_replies, relationship_change, is_key_moment
    const normalized = {
      npc_messages: Array.isArray(parsed.npc_messages)
        ? parsed.npc_messages.map(msg => limit(msg, 200)).slice(0, 4)
        : [],
      emotion: limit(parsed.emotion, 20) || "平静",
      quick_replies: Array.isArray(parsed.quick_replies)
        ? parsed.quick_replies.map(opt => limit(opt, 15)).slice(0, 3)
        : ["继续", "换个说法", "不说了"],
      relationship_change: toNumber(parsed.relationship_change, 0),
      is_key_moment: Boolean(parsed.is_key_moment)
    };

    if (!normalized.npc_messages || normalized.npc_messages.length === 0) {
      return {
        ok: false,
        reason: "missing_npc_messages"
      };
    }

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
    npc_messages: Array.isArray(response && response.npc_messages) ? response.npc_messages : [],
    emotion: String(response && response.emotion ? response.emotion : "平静").trim(),
    quick_replies: Array.isArray(response && response.quick_replies) ? response.quick_replies.slice(0, 3) : [],
    relationship_change: toNumber(response && response.relationship_change, 0),
    is_key_moment: Boolean(response && response.is_key_moment)
  };
}

function createErrorResponse(code, slot, retryable) {
  return {
    ok: false,
    npc_messages: [],
    emotion: "平静",
    quick_replies: [],
    relationship_change: 0,
    is_key_moment: false,
    errorCode: code || "cloud_request_failed",
    errorMessage: getErrorMessage(code),
    retryable: retryable !== false,
    slot: slot || "chat"
  };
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
    case "missing_story_text":
      return "AI 这次没有返回有效内容，请重试一次。";
    case "upstream_timeout":
      return "AI 生成超时了，请重试一次。";
    case "unknown_action":
      return "云函数动作未识别，请更新小程序和云函数版本。";
    default:
      return "AI 服务暂时不稳定，请重试一次。";
  }
}

exports.__test__ = {
  parseModelJson,
  createErrorResponse,
  createSuccessResponse
};
