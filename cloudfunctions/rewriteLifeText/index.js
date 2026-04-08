const http = require("http");
const https = require("https");
const cloud = require("wx-server-sdk");
const { buildMessages } = require("./prompt-template");

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

exports.main = async (event) => {
  const action = event && event.action;
  if (action === "healthCheck") {
    return handleHealthCheck();
  }
  if (action === "generateRewrite") {
    return handleGenerateRewrite(event.payload || {});
  }
  return {
    ok: false,
    reason: "unknown_action"
  };
};

function handleHealthCheck() {
  const config = getConfig();
  if (!config.apiKey || !config.endpoint || !config.model) {
    return {
      ok: false,
      reason: `missing_rewrite_config:${collectMissingConfig(config).join(",")}`
    };
  }
  return {
    ok: true,
    provider: "cloud_proxy",
    endpoint: maskEndpoint(config.endpoint),
    model: config.model
  };
}

async function handleGenerateRewrite(payload) {
  try {
    const config = getConfig();
    if (!config.apiKey || !config.endpoint || !config.model) {
      return {
        ok: false,
        reason: `missing_rewrite_config:${collectMissingConfig(config).join(",")}`
      };
    }

    const request = sanitizePayload(payload);
    if (!request.ok) {
      return {
        ok: false,
        reason: request.reason
      };
    }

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
      return {
        ok: false,
        reason: parsed.reason
      };
    }

    return {
      ok: true,
      data: parsed.value
    };
  } catch (error) {
    return {
      ok: false,
      reason: error && error.message ? error.message : "rewrite_failed"
    };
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
    timeoutMs: toNumber(process.env.REWRITE_TIMEOUT_MS, 20000),
    temperature: toNumber(process.env.REWRITE_TEMPERATURE, 0.8),
    maxTokens: toNumber(process.env.REWRITE_MAX_TOKENS, 320)
  };
}

function sanitizePayload(payload) {
  const safe = payload && typeof payload === "object" ? payload : {};
  if (!safe.slot || !safe.baseText) {
    return {
      ok: false,
      reason: "invalid_payload"
    };
  }

  return {
    ok: true,
    value: {
      slot: String(safe.slot),
      title: limit(safe.title, 80),
      baseText: limit(safe.baseText, 1200),
      shareLine: limit(safe.shareLine, 120),
      style: safe.style && typeof safe.style === "object" ? safe.style : {},
      context: safe.context && typeof safe.context === "object" ? trimContext(safe.context) : {}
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
      text: limit(parsed.text, 420)
    };
    if (!normalized.text) {
      return {
        ok: false,
        reason: "missing_rewrite_text"
      };
    }
    if (slot === "ending" && parsed.shareLine) {
      normalized.shareLine = limit(parsed.shareLine, 60);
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
