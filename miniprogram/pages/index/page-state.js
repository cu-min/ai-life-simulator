function getAiErrorMessage(error, fallbackMessage) {
  if (error && typeof error.userMessage === "string" && error.userMessage.trim()) {
    return error.userMessage.trim();
  }

  if (error && typeof error.message === "string" && error.message.trim()) {
    const message = error.message.trim();
    if (/请|超时|云开发|AI|配置|返回|重试/.test(message)) {
      return message;
    }
  }

  const code = error && (error.code || error.errorCode);
  switch (code) {
    case "missing_rewrite_config":
      return "AI 服务还没配置好，请先检查云函数环境变量。";
    case "cloud_unavailable":
      return "云开发能力当前不可用，请检查当前云环境。";
    case "client_timeout":
    case "upstream_timeout":
      return "AI 生成超时了，请重试一次。";
    case "invalid_model_json":
    case "invalid_response_payload":
    case "empty_story_text":
      return "AI 返回格式不对，请稍后重试。";
    default:
      return fallbackMessage || "这段内容暂时没生成出来，请重试一次。";
  }
}

function clearAsyncFeedback() {
  return {
    errorNotice: "",
    retryAction: "",
    retryLabel: ""
  };
}

function buildOpeningErrorState(error) {
  return {
    screen: "opening",
    openingTitle: "十八岁的开头",
    openingText: "这段开头暂时没生成出来。",
    isGenerating: false,
    errorNotice: getAiErrorMessage(error, "这段开头暂时没生成出来，请重试一次。"),
    retryAction: "opening",
    retryLabel: "重新生成"
  };
}

function buildContinueErrorState(error, currentOpeningText) {
  return {
    screen: "opening",
    openingTitle: "十八岁的开头",
    openingText: currentOpeningText || "十八岁的开头还停在这里。",
    isGenerating: false,
    errorNotice: getAiErrorMessage(error, "这一段人生还没接上，请重试一次。"),
    retryAction: "continue",
    retryLabel: "重新继续"
  };
}

function buildPlayingErrorState(error, previousState) {
  const restoreState = previousState || {};
  return Object.assign({}, restoreState, {
    screen: "playing",
    isGenerating: false,
    errorNotice: getAiErrorMessage(error, "这一段内容暂时没生成出来，请重试一次。"),
    retryAction: "event",
    retryLabel: "重试生成本段"
  });
}

module.exports = {
  clearAsyncFeedback,
  buildOpeningErrorState,
  buildContinueErrorState,
  buildPlayingErrorState
};
