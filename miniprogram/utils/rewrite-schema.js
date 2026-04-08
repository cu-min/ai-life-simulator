const MAX_TEXT_LENGTH = 420;
const MAX_SHARE_LINE_LENGTH = 60;

const STYLE_GUARDRAILS = {
  language: "zh-CN",
  shortLines: true,
  restrained: true,
  sensory: true,
  avoid: [
    "系统提示",
    "当前状态",
    "属性面板",
    "获得了+10",
    "你现在的数值是",
    "鸡汤总结"
  ]
};

function normalizeText(text, limit) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, limit);
}

function looksSystemLike(text) {
  const source = String(text || "");
  return /系统提示|当前状态|属性|数值|state_update|healthcheck|healthCheck|money[:：]|emotion[:：]/i.test(
    source
  );
}

function getLifeStage(age) {
  if (age <= 21) {
    return "18-21";
  }
  if (age <= 25) {
    return "22-25";
  }
  return "26-30";
}

function buildOpeningRewriteRequest(run) {
  return {
    slot: "opening",
    baseText: run.openingNode.text,
    title: run.openingNode.title,
    style: STYLE_GUARDRAILS,
    context: {
      lifeIndex: run.runIndex,
      seedId: run.seed.id,
      voiceTag: run.seed.voiceTag,
      city: run.currentState.city,
      age: run.currentState.age,
      keyExperiences: run.currentState.keyExperiences.slice(0, 3)
    }
  };
}

function buildEventRewriteRequest(run) {
  return {
    slot: "event",
    baseText: run.currentNode.text,
    title: run.currentNode.rollback_title,
    style: STYLE_GUARDRAILS,
    context: {
      eventId: run.currentNode.event_id,
      age: run.currentNode.next_age,
      stage: getLifeStage(run.currentNode.next_age),
      city: run.currentState.city,
      career: run.currentState.career,
      emotion: run.currentState.emotion,
      health: run.currentState.health,
      actionIntent: run.currentNode.selected_intent.action_intent,
      emotionTone: run.currentNode.selected_intent.emotion_tone,
      summaryDelta: run.currentNode.summary_delta.slice(0, 2),
      projection: run.currentNode.projection
    }
  };
}

function buildEndingRewriteRequest(run) {
  return {
    slot: "ending",
    baseText: run.endingSummary.text,
    shareLine: run.endingSummary.share_line,
    style: STYLE_GUARDRAILS,
    context: {
      age: run.currentState.age,
      city: run.currentState.city,
      career: run.currentState.career,
      relationship: run.currentState.relationship,
      health: run.currentState.health,
      keywords: run.endingSummary.keywords.slice(0, 5),
      summaryTrail: run.summaryTrail.slice(-3)
    }
  };
}

function validateRewriteResponse(slot, response) {
  const safe = response && typeof response === "object" ? response : {};
  const text = normalizeText(safe.text, MAX_TEXT_LENGTH);

  if (!text || looksSystemLike(text)) {
    return {
      ok: false,
      reason: "invalid_text",
      value: null
    };
  }

  const normalized = {
    text
  };

  if (slot === "ending") {
    const shareLine = normalizeText(safe.shareLine, MAX_SHARE_LINE_LENGTH);
    if (shareLine && !looksSystemLike(shareLine)) {
      normalized.shareLine = shareLine;
    }
  }

  return {
    ok: true,
    reason: "",
    value: normalized
  };
}

module.exports = {
  buildOpeningRewriteRequest,
  buildEventRewriteRequest,
  buildEndingRewriteRequest,
  validateRewriteResponse,
  STYLE_GUARDRAILS
};
