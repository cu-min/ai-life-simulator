const { SAFE_INPUT_PATTERNS } = require("./story-data");

const MAX_ROUNDS = 20;
const MIN_ENDING_AGE = 28;
const AI_PENDING_TEXT = "AI 文案生成中，请稍候";
const DEFAULT_SHARE_LINE = "人生无法选择开局，但你可以决定走向。";
const GENERIC_CHOICES = ["去外面看看", "先把日子稳住", "再观察一下"];
const AI_ERROR_MESSAGES = {
  missing_rewrite_config: "AI 服务还没配置好，请先检查云函数环境变量。",
  cloud_unavailable: "云开发能力当前不可用，请检查当前云环境。",
  client_timeout: "AI 生成超时了，请重试一次。",
  upstream_timeout: "AI 生成超时了，请重试一次。",
  invalid_model_json: "AI 返回格式不对，请稍后重试。",
  invalid_response_payload: "AI 返回格式不对，请稍后重试。",
  empty_story_text: "AI 这次没有返回有效内容，请重试一次。",
  cloud_request_failed: "AI 服务暂时不稳定，请重试一次。",
  unknown_action: "AI 服务当前没有接上，请稍后重试。"
};

const GENDERS = ["male", "female"];
const BIRTHPLACES = [
  { label: "农村", weight: 0.4 },
  { label: "小城镇", weight: 0.3 },
  { label: "省会", weight: 0.2 },
  { label: "一线城市", weight: 0.1 }
];
const FAMILY_CLASSES = [
  { label: "贫困", weight: 0.25 },
  { label: "普通", weight: 0.45 },
  { label: "小康", weight: 0.2 },
  { label: "富裕", weight: 0.08 },
  { label: "豪门", weight: 0.02 }
];
const MBTI_TYPES = [
  "INTJ", "INTP", "ENTJ", "ENTP",
  "INFJ", "INFP", "ENFJ", "ENFP",
  "ISTJ", "ISFJ", "ESTJ", "ESFJ",
  "ISTP", "ISFP", "ESTP", "ESFP"
];
const PARENTS_STATUS = [
  { label: "完整", weight: 0.44 },
  { label: "离异", weight: 0.22 },
  { label: "单亲", weight: 0.2 },
  { label: "缺失", weight: 0.14 }
];
const TRAUMA_POOL = ["父亲缺席", "争吵不断", "长期拮据", "过早懂事", "被忽视", "情绪压抑"];
const EMOTIONS = ["迷茫", "紧绷", "迟疑", "疲惫", "平静", "不甘"];
const FRIEND_NAMES = ["张浩", "李晴", "周宁", "许晨", "林玥", "何川", "孙然", "陈野"];
const VALUE_KEYS = [
  "money_oriented",
  "freedom_oriented",
  "family_oriented",
  "ambition",
  "moral_baseline"
];
const PERSONALITY_KEYS = [
  "risk_appetite",
  "discipline",
  "resilience",
  "empathy",
  "introversion"
];
const SKILL_KEYS = ["professional", "social", "financial", "expression"];
const SHIFT_DELTA_LIMIT = 0.02;
const SKILL_DELTA_LIMIT = 0.08;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function uniquePush(list, item) {
  if (item && !list.includes(item)) {
    list.push(item);
  }
}

function createMeta(meta) {
  return {
    totalRuns: meta && typeof meta.totalRuns === "number" ? meta.totalRuns : 0,
    freeRollbackConsumed: meta ? Boolean(meta.freeRollbackConsumed) : false
  };
}

function hashString(input) {
  let hash = 2166136261;
  const text = String(input || "");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash +=
      (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return hash >>> 0;
}

function nextRandom(run) {
  run.rngSeed = (run.rngSeed * 1664525 + 1013904223) >>> 0;
  return run.rngSeed / 4294967296;
}

function sample(run, items) {
  return items[Math.floor(nextRandom(run) * items.length)];
}

function weightedSample(run, items) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let cursor = nextRandom(run) * total;
  for (let i = 0; i < items.length; i += 1) {
    cursor -= items[i].weight;
    if (cursor <= 0) {
      return items[i].label;
    }
  }
  return items[items.length - 1].label;
}

function randomInt(run, min, max) {
  return Math.floor(nextRandom(run) * (max - min + 1)) + min;
}

function normalRandom(run, mean, std, min, max) {
  let u = 0;
  let v = 0;
  while (u === 0) {
    u = nextRandom(run);
  }
  while (v === 0) {
    v = nextRandom(run);
  }
  const gaussian = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return clamp(mean + gaussian * std, min, max);
}

function round2(value) {
  return Number(value.toFixed(2));
}

function screenUserInput(text) {
  const source = String(text || "").trim();
  if (!source) {
    return { ok: true, sanitizedText: "" };
  }
  for (let i = 0; i < SAFE_INPUT_PATTERNS.length; i += 1) {
    if (SAFE_INPUT_PATTERNS[i].test(source)) {
      return {
        ok: false,
        sanitizedText: "",
        warning: "你脑子里很乱。你没有把那些更危险的话继续说出口。夜色压了一会儿。你还是把念头拉回了眼前的生活。"
      };
    }
  }
  return { ok: true, sanitizedText: source };
}

function pickIntentFromText(text) {
  const source = String(text || "").trim();
  if (!source) {
    return {
      action_intent: "wait",
      risk_attitude: "neutral",
      emotion_tone: "hesitant",
      confidence: 0.15
    };
  }

  const patterns = [
    { re: /去|离开|冲|闯|换个城市|出去|搬|辞职|试一次|南下/, action_intent: "go", risk_attitude: "aggressive" },
    { re: /留下|先做|稳一点|不折腾|算了|就这样|留在这里|苟住/, action_intent: "stay", risk_attitude: "conservative" },
    { re: /等等|再看看|观望|缓缓|先这样|拖一拖|想想|绕开/, action_intent: "wait", risk_attitude: "neutral" },
    { re: /试一下|试试|碰碰运气|先试一试|先接触/, action_intent: "probe", risk_attitude: "neutral" },
    { re: /逃|跑|受不了|离这儿远点/, action_intent: "escape", risk_attitude: "aggressive" },
    { re: /求稳|稳定|别冒险|安全/, action_intent: "seek_stable", risk_attitude: "conservative" }
  ];
  const emotions = [
    { re: /焦虑|慌|怕|没底/, emotion_tone: "anxious" },
    { re: /冲|狠狠干|赌|拼一把/, emotion_tone: "impulsive" },
    { re: /平静|想清楚|慢一点/, emotion_tone: "calm" },
    { re: /不服|偏要|倔|硬撑/, emotion_tone: "stubborn" },
    { re: /犹豫|拿不准|不知道|再想想/, emotion_tone: "hesitant" }
  ];

  let action = "wait";
  let risk = "neutral";
  let actionConfidence = 0.32;
  for (let i = 0; i < patterns.length; i += 1) {
    if (patterns[i].re.test(source)) {
      action = patterns[i].action_intent;
      risk = patterns[i].risk_attitude;
      actionConfidence = 0.86;
      break;
    }
  }

  let tone = "hesitant";
  for (let i = 0; i < emotions.length; i += 1) {
    if (emotions[i].re.test(source)) {
      tone = emotions[i].emotion_tone;
      break;
    }
  }

  return {
    action_intent: action,
    risk_attitude: risk,
    emotion_tone: tone,
    confidence: source.length <= 3 ? Math.min(actionConfidence, 0.4) : actionConfidence
  };
}

function getChoiceIntent(choiceLabel) {
  const text = String(choiceLabel || "");
  const mapping = [
    { re: /去|试|闯|换|走|赌|南下/, action_intent: "go", risk_attitude: "aggressive" },
    { re: /留|稳|算了|停|慢|顾眼前/, action_intent: "stay", risk_attitude: "conservative" },
    { re: /等|想|先看看|再说|观察|绕/, action_intent: "wait", risk_attitude: "neutral" }
  ];
  for (let i = 0; i < mapping.length; i += 1) {
    if (mapping[i].re.test(text)) {
      return {
        action_intent: mapping[i].action_intent,
        risk_attitude: mapping[i].risk_attitude,
        emotion_tone: "calm",
        confidence: 0.66
      };
    }
  }
  return {
    action_intent: "wait",
    risk_attitude: "neutral",
    emotion_tone: "hesitant",
    confidence: 0.35
  };
}

function mergeIntents(primary, secondary) {
  if ((primary.confidence || 0) >= 0.6) {
    return primary;
  }
  if ((secondary.confidence || 0) > (primary.confidence || 0)) {
    return secondary;
  }
  return primary;
}

function parseIntent(text, choiceLabel) {
  const screened = screenUserInput(text);
  const baseIntent = pickIntentFromText(screened.sanitizedText);
  const choiceIntent = getChoiceIntent(choiceLabel);
  const result = mergeIntents(baseIntent, choiceIntent);
  result.safety = {
    blocked: !screened.ok,
    warning: screened.warning || ""
  };
  return result;
}

function normalizeAction(intent) {
  if (intent.action_intent === "go" || intent.action_intent === "escape") {
    return "go";
  }
  if (intent.action_intent === "stay" || intent.action_intent === "seek_stable") {
    return "stay";
  }
  return "wait";
}

function createEngine(metaInput, options) {
  const meta = createMeta(metaInput);
  const runId = `run-${meta.totalRuns + 1}-${Date.now()}`;
  const run = {
    runId,
    runIndex: meta.totalRuns + 1,
    rngSeed: (options && options.seed) || hashString(runId),
    characterState: null,
    currentState: null,
    latentTraits: null,
    backgroundProfile: null,
    narrativeProjection: null,
    openingNode: null,
    currentNode: null,
    history: [],
    rollbackEntries: [],
    summaryTrail: [],
    historyDigest: [],
    roundCount: 0,
    endingProgress: 0,
    phase: "opening",
    branchDepth: 0,
    paidRollbackCount: 0,
    pendingSafetyWarning: "",
    lastIntent: null,
    lastAction: "wait",
    lastStateUpdate: createEmptyStateUpdate(),
    lastSummaryDelta: [],
    endingSummary: null
  };

  run.characterState = generateCharacterState(run);
  syncRunAliases(run);
  run.narrativeProjection = deriveProjection(run.characterState);
  run.openingNode = {
    node_id: `${run.runId}-opening`,
    type: "opening",
    text: AI_PENDING_TEXT,
    title: "十八岁的开头",
    nextOptions: []
  };

  return {
    meta: {
      totalRuns: meta.totalRuns + 1,
      freeRollbackConsumed: meta.freeRollbackConsumed
    },
    run
  };
}

function generateCharacterState(run) {
  const born = generateBornLayer(run);
  const character = generateCharacterLayer(run, born);
  const dynamic = generateDynamicLayer(run, born, character);
  return {
    born,
    character,
    dynamic
  };
}

function generateBornLayer(run) {
  const gender = sample(run, GENDERS);
  const birthplace = weightedSample(run, BIRTHPLACES);
  const familyClass = weightedSample(run, FAMILY_CLASSES);
  const parentsStatus = weightedSample(run, PARENTS_STATUS);
  const relationshipQuality = buildFamilyWarmth(run, familyClass, parentsStatus);
  const economicPressure = buildEconomicPressure(run, familyClass);
  const trauma = buildTrauma(run, parentsStatus, relationshipQuality, economicPressure);

  return {
    gender,
    year: randomInt(run, 1995, 2004),
    birthplace,
    family_class: familyClass,
    talent: {
      iq: round2(normalRandom(run, 0.5, 0.15, 0.2, 0.85)),
      eq: round2(normalRandom(run, 0.52, 0.15, 0.2, 0.88)),
      appearance: round2(normalRandom(run, 0.5, 0.2, 0.15, 0.9)),
      constitution: round2(normalRandom(run, 0.58, 0.15, 0.25, 0.9)),
      luck: round2(normalRandom(run, 0.5, 0.18, 0.15, 0.85))
    },
    mbti: sample(run, MBTI_TYPES),
    family_origin: {
      parents_status: parentsStatus,
      relationship_quality: round2(relationshipQuality),
      economic_pressure: round2(economicPressure),
      trauma
    }
  };
}

function buildFamilyWarmth(run, familyClass, parentsStatus) {
  let base = familyClass === "豪门" ? 0.58 : familyClass === "富裕" ? 0.56 : familyClass === "小康" ? 0.5 : 0.44;
  if (parentsStatus === "离异") {
    base -= 0.15;
  } else if (parentsStatus === "单亲") {
    base -= 0.18;
  } else if (parentsStatus === "缺失") {
    base -= 0.24;
  }
  return clamp(base + normalRandom(run, 0, 0.08, -0.15, 0.15), 0.1, 0.9);
}

function buildEconomicPressure(run, familyClass) {
  const base =
    familyClass === "贫困"
      ? 0.84
      : familyClass === "普通"
      ? 0.62
      : familyClass === "小康"
      ? 0.42
      : familyClass === "富裕"
      ? 0.26
      : 0.14;
  return clamp(base + normalRandom(run, 0, 0.06, -0.12, 0.12), 0.05, 0.95);
}

function buildTrauma(run, parentsStatus, relationshipQuality, economicPressure) {
  const tags = [];
  if (parentsStatus === "离异" || parentsStatus === "单亲" || parentsStatus === "缺失") {
    uniquePush(tags, "父亲缺席");
  }
  if (relationshipQuality < 0.35) {
    uniquePush(tags, sample(run, ["争吵不断", "被忽视", "情绪压抑"]));
  }
  if (economicPressure > 0.7) {
    uniquePush(tags, sample(run, ["长期拮据", "过早懂事"]));
  }
  if (!tags.length) {
    uniquePush(tags, sample(run, TRAUMA_POOL));
  }
  return tags.slice(0, 3);
}

function generateCharacterLayer(run, born) {
  const freedomBase = born.family_class === "豪门" ? 0.48 : 0.72;
  const familyBase = born.family_origin.relationship_quality > 0.6 ? 0.68 : 0.38;
  const ambitionBase = born.talent.iq > 0.65 ? 0.64 : 0.5;
  const riskBase = born.family_origin.economic_pressure > 0.7 ? 0.58 : 0.44;
  const introversionBase = /I/.test(born.mbti[0]) ? 0.65 : 0.38;

  return {
    values: {
      money_oriented: round2(clamp(0.25 + born.family_origin.economic_pressure * 0.45, 0.1, 0.9)),
      freedom_oriented: round2(clamp(freedomBase + normalRandom(run, 0, 0.07, -0.12, 0.12), 0.1, 0.95)),
      family_oriented: round2(clamp(familyBase + normalRandom(run, 0, 0.07, -0.12, 0.12), 0.05, 0.95)),
      ambition: round2(clamp(ambitionBase + born.talent.luck * 0.15, 0.1, 0.95)),
      moral_baseline: round2(clamp(0.56 + born.talent.eq * 0.18, 0.2, 0.95))
    },
    personality: {
      risk_appetite: round2(clamp(riskBase + normalRandom(run, 0, 0.08, -0.14, 0.14), 0.05, 0.95)),
      discipline: round2(clamp(0.32 + born.talent.constitution * 0.15, 0.05, 0.9)),
      resilience: round2(clamp(0.42 + born.family_origin.economic_pressure * 0.22, 0.1, 0.95)),
      empathy: round2(clamp(0.42 + born.talent.eq * 0.35, 0.1, 0.95)),
      introversion: round2(clamp(introversionBase + normalRandom(run, 0, 0.06, -0.1, 0.1), 0.05, 0.95))
    },
    skills: {
      professional: round2(clamp(0.08 + born.talent.iq * 0.08, 0.02, 0.3)),
      social: round2(clamp(0.2 + born.talent.eq * 0.25, 0.05, 0.7)),
      financial: round2(clamp(0.06 + born.family_origin.economic_pressure * 0.18, 0.02, 0.45)),
      expression: round2(clamp(0.12 + born.talent.eq * 0.18, 0.03, 0.6))
    }
  };
}

function generateDynamicLayer(run, born, character) {
  const hometownCity =
    born.birthplace === "农村"
      ? "老家村里"
      : born.birthplace === "小城镇"
      ? "老家县城"
      : born.birthplace === "省会"
      ? "省会城区"
      : "一线城市";
  const seedMoney =
    born.family_class === "贫困"
      ? randomInt(run, 1000, 9000)
      : born.family_class === "普通"
      ? randomInt(run, 8000, 30000)
      : born.family_class === "小康"
      ? randomInt(run, 30000, 100000)
      : born.family_class === "富裕"
      ? randomInt(run, 100000, 250000)
      : randomInt(run, 250000, 800000);

  const motherCloseness = round2(clamp(0.35 + born.family_origin.relationship_quality * 0.45, 0.05, 0.95));
  const fatherBase =
    born.family_origin.parents_status === "完整"
      ? 0.34
      : born.family_origin.parents_status === "离异"
      ? 0.16
      : born.family_origin.parents_status === "单亲"
      ? 0.1
      : 0.05;

  return {
    age: 18,
    money: seedMoney,
    health: round2(clamp(0.45 + born.talent.constitution * 0.45, 0.2, 0.98)),
    emotion: sample(run, EMOTIONS),
    life_satisfaction: round2(clamp(0.3 + character.values.freedom_oriented * 0.18, 0.1, 0.85)),
    career: {
      status: "无业",
      industry: null,
      position: null,
      monthly_income: 0,
      career_satisfaction: 0.5
    },
    location: {
      city: hometownCity,
      living_status: "家中"
    },
    relationships: {
      family: {
        mother: {
          alive: true,
          closeness: motherCloseness,
          last_contact: "最近",
          attitude: born.family_origin.relationship_quality > 0.55 ? "担心你，但愿意听你说" : "担忧但不干涉"
        },
        father: {
          alive: true,
          closeness: round2(clamp(fatherBase + born.family_origin.relationship_quality * 0.12, 0, 0.7)),
          last_contact: born.family_origin.parents_status === "完整" ? "上周" : "很久以前",
          attitude: born.family_origin.parents_status === "完整" ? "话不多，但还在" : "疏远"
        },
        siblings: []
      },
      friends: [buildInitialFriend(run, born)],
      romance: {
        status: "单身",
        partner: null,
        love_history: [],
        attachment_style: deriveAttachmentStyle(born)
      }
    },
    key_events: [buildOpeningEvent(seedMoney, born)],
    life_tags: buildLifeTags(born),
    phase: "启程"
  };
}

function buildInitialFriend(run, born) {
  return {
    id: `f-${run.runIndex}-001`,
    name: sample(run, FRIEND_NAMES),
    type: "发小",
    closeness: round2(clamp(0.45 + normalRandom(run, 0, 0.08, -0.12, 0.12), 0.2, 0.85)),
    influence: round2(clamp(0.4 + born.talent.luck * 0.2, 0.2, 0.85)),
    status: sample(run, ["深圳创业", "在外地上班", "留在老家", "准备考公"]),
    note: "总会在某个时刻影响你的决定"
  };
}

function buildOpeningEvent(seedMoney, born) {
  return {
    age: 18,
    event: seedMoney >= 50000 ? `家里递给你一张银行卡，里面有${seedMoney}块` : "你开始认真想，接下来到底要怎么活",
    impact: seedMoney >= 50000 ? "获得启动资金，正式独立" : "你知道很多事得自己扛了",
    emotion: born.family_origin.relationship_quality > 0.55 ? "茫然" : "沉默"
  };
}

function buildLifeTags(born) {
  const tags = [];
  uniquePush(tags, `${born.birthplace}出身`);
  uniquePush(tags, born.family_origin.parents_status === "完整" ? "家庭完整" : born.family_origin.parents_status);
  uniquePush(tags, born.family_class);
  born.family_origin.trauma.forEach((tag) => uniquePush(tags, tag));
  return tags.slice(0, 4);
}

function deriveAttachmentStyle(born) {
  const quality = born.family_origin.relationship_quality;
  const parentsStatus = born.family_origin.parents_status;
  if (quality >= 0.62 && parentsStatus === "完整") {
    return "安全型";
  }
  if (quality < 0.35 && (parentsStatus === "离异" || parentsStatus === "缺失")) {
    return "焦虑型";
  }
  if (quality < 0.3) {
    return "回避型";
  }
  return "矛盾型";
}

function syncRunAliases(run) {
  run.currentState = run.characterState.dynamic;
  run.latentTraits = run.characterState.character.personality;
  run.backgroundProfile = {
    birthplace: run.characterState.born.birthplace,
    family_class: run.characterState.born.family_class,
    attachment_style: run.characterState.dynamic.relationships.romance.attachment_style,
    mbti: run.characterState.born.mbti
  };
}

function deriveProjection(characterState, lastNode) {
  const dynamic = characterState.dynamic;
  const personality = characterState.character.personality;
  const feelings = [];

  if (dynamic.money <= 0) {
    feelings.push("你身上已经没什么钱了。");
  } else if (dynamic.money < 10000) {
    feelings.push("你手里的钱快见底了。");
  } else if (dynamic.money < 50000) {
    feelings.push("你手里的钱不算多。");
  } else {
    feelings.push("你暂时还能撑一阵。");
  }

  if (dynamic.health < 0.35) {
    feelings.push("身体已经在认真提醒你了。");
  } else if (dynamic.health < 0.6) {
    feelings.push("身体有些透支。");
  }

  if (/焦虑|紧绷|慌/.test(dynamic.emotion)) {
    feelings.push("你最近一直绷着。");
  } else if (/平静|松/.test(dynamic.emotion)) {
    feelings.push("你终于有一点站稳的感觉。");
  } else if (/迷茫|迟疑/.test(dynamic.emotion)) {
    feelings.push("你还没有真正看清接下来的路。");
  }

  if (dynamic.relationships.romance.status !== "单身") {
    feelings.push("有人开始走进你的生活。");
  }
  if (personality.risk_appetite > 0.72) {
    feelings.push("很多决定看上去都像在赌。");
  }
  if (lastNode && Array.isArray(lastNode.summary_delta) && lastNode.summary_delta.length) {
    feelings.push(lastNode.summary_delta[lastNode.summary_delta.length - 1]);
  }

  return {
    feeling: feelings[0] || "你还在往前走。",
    undercurrent: feelings.slice(1, 3)
  };
}

async function hydrateOpening(engine, runtimeConfig, options) {
  const nextEngine = clone(engine);
  const run = nextEngine.run;
  const response = await requestAiTurn(
    runtimeConfig,
    buildAiPayload(run, "opening"),
    options
  );

  run.openingNode = {
    node_id: `${run.runId}-opening`,
    type: "opening",
    text: response.text,
    title: "十八岁的开头",
    nextOptions: response.choices
  };
  return nextEngine;
}

async function enterMainLoop(engine, runtimeConfig, options) {
  const nextEngine = clone(engine);
  nextEngine.run.phase = "playing";
  return buildNextNode(nextEngine, runtimeConfig, options);
}

async function advanceStory(engine, input, runtimeConfig, options) {
  const nextEngine = clone(engine);
  const run = nextEngine.run;
  const intent = parseIntent(input && input.freeformText, input && input.choiceLabel);
  const screened = screenUserInput(input && input.freeformText);

  run.pendingSafetyWarning = intent.safety.blocked ? intent.safety.warning : "";
  run.lastIntent = intent;
  run.lastAction = normalizeAction(intent);
  run.roundCount += 1;

  const payload = buildAiPayload(run, "event", {
    input: {
      choiceLabel: input && input.choiceLabel ? String(input.choiceLabel) : "",
      freeformText: screened.sanitizedText
    },
    parsedIntent: intent
  });
  const response = await requestAiTurn(runtimeConfig, payload, options);
  const applied = applyAiResponse(nextEngine, response);

  run.lastStateUpdate = clone(applied.appliedStateUpdate);
  run.lastSummaryDelta = applied.summaryDelta;
  run.summaryTrail = applied.summaryTrail;
  run.historyDigest = applied.historyDigest;
  run.narrativeProjection = deriveProjection(run.characterState, {
    summary_delta: applied.summaryDelta
  });
  syncRunAliases(run);

  if (shouldEnd(run)) {
    run.phase = "ending";
    await hydrateEnding(nextEngine, runtimeConfig, options);
    return nextEngine;
  }

  run.phase = "playing";
  return buildNextNode(nextEngine, runtimeConfig, options, response);
}

function applyAiResponse(engine, response) {
  const run = engine.run;
  const stateUpdate = normalizeStateUpdate(response && response.state_update);

  applyDynamicUpdate(run.characterState, stateUpdate, run);
  applyRelationshipUpdate(run.characterState, stateUpdate.relationship, run);
  applyCharacterGrowth(run.characterState, stateUpdate);
  applyLifeTags(run.characterState, stateUpdate);
  recordKeyEvent(run.characterState, stateUpdate);
  run.characterState.dynamic.phase = derivePhase(run.characterState, run);
  syncRunAliases(run);

  const summaryDelta = buildSummaryDelta(run.characterState, stateUpdate, run.lastIntent);
  const summaryTrail = clone(run.summaryTrail || []);
  summaryDelta.forEach((item) => uniquePush(summaryTrail, item));
  const historyDigest =
    run.roundCount % 10 === 0
      ? compressHistory(run.characterState.dynamic.key_events)
      : clone(run.historyDigest || compressHistory(run.characterState.dynamic.key_events));

  return {
    appliedStateUpdate: stateUpdate,
    summaryDelta,
    summaryTrail,
    historyDigest
  };
}

function applyDynamicUpdate(characterState, stateUpdate, run) {
  const dynamic = characterState.dynamic;
  dynamic.money = Math.round(clamp(dynamic.money + stateUpdate.money, -50000, 5000000));
  dynamic.health = round2(clamp(dynamic.health + stateUpdate.health, 0, 1));
  dynamic.life_satisfaction = round2(clamp(dynamic.life_satisfaction + stateUpdate.life_satisfaction, 0, 1));
  dynamic.age += stateUpdate.age_increment;
  dynamic.emotion = stateUpdate.emotion || dynamic.emotion;

  if (stateUpdate.career) {
    dynamic.career = Object.assign({}, dynamic.career, sanitizeCareerPatch(stateUpdate.career));
  }
  if (stateUpdate.location) {
    dynamic.location = Object.assign({}, dynamic.location, sanitizeLocationPatch(stateUpdate.location));
  }

  if ((!dynamic.career.status || dynamic.career.status === "无业") && dynamic.money < 3000) {
    dynamic.career.status = "打工";
  }
  if (dynamic.health < 0.5 && !/疲|累|病|慌/.test(dynamic.emotion)) {
    dynamic.emotion = "疲惫";
  }

  if (dynamic.age >= 26 && dynamic.career.status !== "无业") {
    run.endingProgress = clamp(run.endingProgress + 0.07, 0, 1.4);
  } else {
    run.endingProgress = clamp(run.endingProgress + 0.04, 0, 1.4);
  }
}

function sanitizeCareerPatch(patch) {
  const safe = patch && typeof patch === "object" ? patch : {};
  return {
    status: safe.status ? String(safe.status).slice(0, 12) : undefined,
    industry: safe.industry ? String(safe.industry).slice(0, 20) : undefined,
    position: safe.position ? String(safe.position).slice(0, 20) : undefined,
    monthly_income: Number.isFinite(Number(safe.monthly_income))
      ? Math.max(0, Math.min(500000, Number(safe.monthly_income)))
      : undefined,
    career_satisfaction: Number.isFinite(Number(safe.career_satisfaction))
      ? round2(clamp(Number(safe.career_satisfaction), 0, 1))
      : undefined
  };
}

function sanitizeLocationPatch(patch) {
  const safe = patch && typeof patch === "object" ? patch : {};
  return {
    city: safe.city ? String(safe.city).slice(0, 20) : undefined,
    living_status: safe.living_status ? String(safe.living_status).slice(0, 12) : undefined
  };
}

function applyRelationshipUpdate(characterState, patch, run) {
  if (!patch || typeof patch !== "object") {
    return;
  }
  const relationships = characterState.dynamic.relationships;
  if (patch.family && typeof patch.family === "object") {
    applyFamilyPatch(relationships.family, patch.family);
  }
  if (Array.isArray(patch.friends)) {
    relationships.friends = mergeFriends(run, relationships.friends, patch.friends);
  }
  if (patch.romance && typeof patch.romance === "object") {
    applyRomancePatch(relationships.romance, patch.romance, characterState.dynamic.age);
  }
}

function applyFamilyPatch(family, patch) {
  ["mother", "father"].forEach((role) => {
    if (!patch[role] || typeof patch[role] !== "object") {
      return;
    }
    const safe = patch[role];
    family[role] = Object.assign({}, family[role], {
      alive: typeof safe.alive === "boolean" ? safe.alive : family[role].alive,
      closeness: Number.isFinite(Number(safe.closeness))
        ? round2(clamp(Number(safe.closeness), 0, 1))
        : family[role].closeness,
      last_contact: safe.last_contact ? String(safe.last_contact).slice(0, 20) : family[role].last_contact,
      attitude: safe.attitude ? String(safe.attitude).slice(0, 40) : family[role].attitude
    });
  });
}

function mergeFriends(run, currentFriends, patches) {
  const friends = clone(currentFriends || []);
  patches.slice(0, 4).forEach((patch, index) => {
    if (!patch || typeof patch !== "object") {
      return;
    }
    const id = patch.id ? String(patch.id) : `f-${run.runId}-${index}`;
    const existing = friends.find((item) => item.id === id);
    const friendRecord = {
      id,
      name: patch.name ? String(patch.name).slice(0, 16) : sample(run, FRIEND_NAMES),
      type: patch.type ? String(patch.type).slice(0, 12) : "朋友",
      closeness: Number.isFinite(Number(patch.closeness))
        ? round2(clamp(Number(patch.closeness), 0, 1))
        : 0.4,
      influence: Number.isFinite(Number(patch.influence))
        ? round2(clamp(Number(patch.influence), 0, 1))
        : 0.4,
      status: patch.status ? String(patch.status).slice(0, 32) : "",
      note: patch.note ? String(patch.note).slice(0, 40) : ""
    };
    if (existing) {
      Object.assign(existing, friendRecord);
    } else {
      friends.push(friendRecord);
    }
  });
  return friends.slice(-6);
}

function applyRomancePatch(romance, patch, age) {
  const nextStatus = patch.status ? String(patch.status).slice(0, 12) : romance.status;
  if (patch.partner && typeof patch.partner === "object") {
    romance.partner = Object.assign({}, romance.partner || {}, {
      id: patch.partner.id ? String(patch.partner.id) : romance.partner && romance.partner.id ? romance.partner.id : `r-${age}`,
      name: patch.partner.name ? String(patch.partner.name).slice(0, 16) : romance.partner && romance.partner.name ? romance.partner.name : "",
      note: patch.partner.note ? String(patch.partner.note).slice(0, 40) : romance.partner && romance.partner.note ? romance.partner.note : ""
    });
  }
  if (patch.record && romance.partner) {
    romance.love_history.push({
      age,
      event: String(patch.record).slice(0, 60),
      partner: romance.partner.name || "那个人"
    });
    romance.love_history = romance.love_history.slice(-10);
  }
  romance.status = nextStatus;
}

function applyCharacterGrowth(characterState, stateUpdate) {
  if (!stateUpdate.is_major_event) {
    return;
  }
  if (stateUpdate.personality_shift) {
    applySingleShift(characterState.character.personality, stateUpdate.personality_shift, PERSONALITY_KEYS);
  }
  if (stateUpdate.value_shift) {
    applySingleShift(characterState.character.values, stateUpdate.value_shift, VALUE_KEYS);
  }
  if (stateUpdate.skill_growth) {
    applySkillGrowth(characterState.character.skills, stateUpdate.skill_growth);
  }
}

function applySingleShift(target, shift, whitelist) {
  if (!shift || typeof shift !== "object") {
    return;
  }
  const key = String(shift.key || "");
  if (!whitelist.includes(key)) {
    return;
  }
  const direction = Number(shift.direction);
  if (!Number.isFinite(direction)) {
    return;
  }
  target[key] = round2(clamp(target[key] + clamp(direction, -1, 1) * SHIFT_DELTA_LIMIT, 0, 1));
}

function applySkillGrowth(target, growth) {
  if (!growth || typeof growth !== "object") {
    return;
  }
  const key = String(growth.key || "");
  if (!SKILL_KEYS.includes(key)) {
    return;
  }
  const amount = Number(growth.amount);
  if (!Number.isFinite(amount)) {
    return;
  }
  target[key] = round2(clamp(target[key] + clamp(amount, 0, SKILL_DELTA_LIMIT), 0, 1));
}

function applyLifeTags(characterState, stateUpdate) {
  const tags = characterState.dynamic.life_tags;
  (stateUpdate.life_tags_add || []).forEach((tag) => uniquePush(tags, tag));
  (stateUpdate.life_tags_remove || []).forEach((tag) => {
    const index = tags.indexOf(tag);
    if (index >= 0) {
      tags.splice(index, 1);
    }
  });
  while (tags.length > 8) {
    tags.shift();
  }
}

function recordKeyEvent(characterState, stateUpdate) {
  if (!stateUpdate.is_key_event || !stateUpdate.event_summary) {
    return;
  }
  const dynamic = characterState.dynamic;
  dynamic.key_events.push({
    age: dynamic.age,
    event: String(stateUpdate.event_summary).slice(0, 80),
    impact: buildEventImpact(stateUpdate),
    emotion: dynamic.emotion
  });
  dynamic.key_events = dynamic.key_events.slice(-20);
}

function buildEventImpact(stateUpdate) {
  const parts = [];
  if (stateUpdate.money > 2000) {
    parts.push("钱宽一点了");
  } else if (stateUpdate.money < -2000) {
    parts.push("手头更紧了");
  }
  if (stateUpdate.relationship) {
    parts.push("关系起了变化");
  }
  if (stateUpdate.is_major_event) {
    parts.push("对你有点改写");
  }
  return parts.join("，") || "日子偏向了另一边";
}

function derivePhase(characterState, run) {
  const dynamic = characterState.dynamic;
  if (run.phase === "ending") {
    return "结局";
  }
  if (dynamic.age <= 20) {
    return "启程";
  }
  if (dynamic.health < 0.4 || dynamic.money < 3000) {
    return "挣扎";
  }
  if (dynamic.key_events.length >= 4 && dynamic.age < 26) {
    return "转折";
  }
  if (dynamic.age >= 26 && dynamic.career.status !== "无业") {
    return "沉淀";
  }
  return dynamic.age <= 24 ? "摸索" : "转折";
}

function compressHistory(keyEvents) {
  const lines = [];
  (keyEvents || []).slice(-10).forEach((event) => {
    const summary = `${event.age}岁：${event.event}`;
    uniquePush(lines, summary);
  });
  return lines.slice(-5);
}

function buildSummaryDelta(characterState, stateUpdate, intent) {
    const dynamic = characterState.dynamic;
    const lines = [];
   
    // 根据意图生成第一句（增加更多变体）
    if (intent) {
      const action = intent.action_intent;
      const city = dynamic.location.city;
      if (action === "go" || action === "escape") {
        const goLines = [
          `你开始朝${city}之外的方向偏。`,
          `你把眼睛放远了一点。`,
          `你决定往前走一步，不管后面。`,
          `你动了。不一定对，但动了。`
        ];
        lines.push(goLines[dynamic.age % goLines.length]);
      } else if (action === "stay" || action === "seek_stable") {
        const stayLines = [
          "你把脚先站稳了。",
          "你选择先不乱动。",
          "你按住了自己想冲的那股劲。",
          "你留下来，看看能不能再撑一阵。"
        ];
        lines.push(stayLines[dynamic.age % stayLines.length]);
      } else {
        const waitLines = [
          "你没有急着给出最后答案。",
          "你先观望，没有出手。",
          "你绕开了，没有正面走进去。",
          "你留了一个口子，没全押进去。"
        ];
        lines.push(waitLines[dynamic.age % waitLines.length]);
      }
    }
   
    // 第二句根据状态变化生成
    if (stateUpdate.money < -5000) {
      lines.push("这次花了不少，手头更紧了。");
    } else if (stateUpdate.money < 0) {
      lines.push("钱比之前更紧了一点。");
    } else if (stateUpdate.money > 10000) {
      lines.push("这次进账不小，稍微松了口气。");
    } else if (stateUpdate.money > 0) {
      lines.push("你终于稍微松了一口气。");
    }
   
    if (stateUpdate.relationship) {
      lines.push("你和别人之间，也起了变化。");
    }
   
    if (stateUpdate.is_major_event) {
      lines.push("这件事会在你身上留一阵。");
    }
   
    if (stateUpdate.health < -0.1) {
      lines.push("身体在抗议。");
    }
   
    return lines.slice(0, 2);
  }

function shouldEnd(run) {
  const dynamic = run.characterState.dynamic;
  if (dynamic.age >= 30) {
    return true;
  }
  if (run.roundCount >= MAX_ROUNDS) {
    return true;
  }
  return false;
}

async function buildNextNode(engine, runtimeConfig, options, responseOverride) {
  const nextEngine = clone(engine);
  const run = nextEngine.run;
  const response =
    responseOverride ||
    (await requestAiTurn(
      runtimeConfig,
      buildAiPayload(run, "event", {
        parsedIntent: run.lastIntent,
        input: {
          choiceLabel: "",
          freeformText: ""
        }
      }),
      options
    ));
  const node = {
    node_id: makeNodeId(run, `node-${run.roundCount || 0}`),
    type: "story",
    event_id: `ai-${run.roundCount || 0}`,
    text: response.text,
    choices: response.choices,
    state_update: clone(run.lastStateUpdate),
    next_age: run.characterState.dynamic.age,
    summary_delta: clone(run.lastSummaryDelta || []),
    node_importance: response.state_update.is_major_event ? 3 : 2,
    rollback_eligible: response.state_update.is_key_event || run.roundCount >= 3,
    rollback_title: `${run.characterState.dynamic.age}岁 - ${run.characterState.dynamic.phase}`,
    ending_progress: run.endingProgress,
    selected_intent: run.lastIntent || {
      action_intent: "wait",
      risk_attitude: "neutral",
      emotion_tone: "hesitant",
      confidence: 0.1
    },
    projection: deriveProjection(run.characterState, {
      summary_delta: run.lastSummaryDelta || []
    })
  };

  run.currentNode = node;
  run.narrativeProjection = node.projection;
  run.history.push(node);
  const rollbackEntry = createRollbackEntry(run, node);
  if (rollbackEntry) {
    run.rollbackEntries.push(rollbackEntry);
    run.rollbackEntries = run.rollbackEntries.slice(-8);
  }
  syncRunAliases(run);
  return nextEngine;
}

async function hydrateEnding(engine, runtimeConfig, options) {
  const run = engine.run;
  const response = await requestAiTurn(
    runtimeConfig,
    buildAiPayload(run, "ending", {
      keyNodes: run.historyDigest
    }),
    options
  );

  run.endingSummary = {
    text: response.text,
    keywords: buildEndingKeywords(run.characterState),
    share_line: response.shareLine || DEFAULT_SHARE_LINE
  };
}

function buildEndingKeywords(characterState) {
  const dynamic = characterState.dynamic;
  const keywords = [];
  dynamic.life_tags.forEach((item) => uniquePush(keywords, item));
  uniquePush(keywords, dynamic.location.city);
  uniquePush(keywords, dynamic.phase);
  if (dynamic.relationships.romance.status !== "单身") {
    uniquePush(keywords, dynamic.relationships.romance.status);
  }
  return keywords.slice(-5);
}

function createRollbackEntry(run, node) {
  if (!node.rollback_eligible) {
    return null;
  }
  return {
    nodeId: node.node_id,
    age: node.next_age,
    title: node.rollback_title,
    summary: node.summary_delta[0] || "你的人生在这里拐了一下。",
    pricePreview: getRollbackOffer(run).price,
    snapshot: clone({
      characterState: run.characterState,
      roundCount: run.roundCount,
      endingProgress: run.endingProgress,
      rngSeed: run.rngSeed,
      branchDepth: run.branchDepth,
      summaryTrail: run.summaryTrail,
      historyDigest: run.historyDigest,
      historyLength: run.history.length,
      currentNode: run.currentNode,
      endingSummary: run.endingSummary || null,
      lastStateUpdate: run.lastStateUpdate,
      lastSummaryDelta: run.lastSummaryDelta,
      lastIntent: run.lastIntent,
      lastAction: run.lastAction
    })
  };
}

function rollbackToNode(engine, nodeId) {
  const nextEngine = clone(engine);
  const run = nextEngine.run;
  const target = run.rollbackEntries.find((entry) => entry.nodeId === nodeId);
  if (!target) {
    return nextEngine;
  }

  run.characterState = clone(target.snapshot.characterState);
  run.roundCount = target.snapshot.roundCount;
  run.endingProgress = target.snapshot.endingProgress;
  run.rngSeed = (target.snapshot.rngSeed ^ hashString(`${nodeId}-${Date.now()}`)) >>> 0;
  run.branchDepth += 1;
  run.summaryTrail = clone(target.snapshot.summaryTrail);
  run.historyDigest = clone(target.snapshot.historyDigest);
  run.history = run.history.slice(0, target.snapshot.historyLength);
  run.currentNode = clone(target.snapshot.currentNode);
  run.endingSummary = clone(target.snapshot.endingSummary);
  run.lastStateUpdate = clone(target.snapshot.lastStateUpdate);
  run.lastSummaryDelta = clone(target.snapshot.lastSummaryDelta);
  run.lastIntent = clone(target.snapshot.lastIntent);
  run.lastAction = target.snapshot.lastAction;
  syncRunAliases(run);
  run.narrativeProjection = deriveProjection(run.characterState, run.currentNode);
  run.phase = "playing";
  return nextEngine;
}

function getRollbackOffer(engineOrRun, metaOverride) {
  const run = engineOrRun.run || engineOrRun;
  const meta = metaOverride || engineOrRun.meta || createMeta();
  if (!meta.freeRollbackConsumed) {
    return { free: true, price: 0, label: "首次回退免费" };
  }
  const nextPaidCount = run.paidRollbackCount + 1;
  const price = nextPaidCount === 1 ? 0.99 : nextPaidCount === 2 ? 1.99 : 2.99;
  return { free: false, price, label: `${price.toFixed(2)} 元回退一次` };
}

function consumeRollback(engine) {
  const nextEngine = clone(engine);
  const offer = getRollbackOffer(nextEngine);
  if (offer.free) {
    nextEngine.meta.freeRollbackConsumed = true;
  } else {
    nextEngine.run.paidRollbackCount += 1;
  }
  return nextEngine;
}

function exportMeta(engine) {
  return clone(engine.meta);
}

function makeNodeId(run, suffix) {
  return `${run.runId}-${suffix}-${run.history.length + 1}`;
}

function buildAiPayload(run, slot, extra) {
    const dynamic = run.characterState.dynamic;
   
    // 获取上一轮的选项（防止AI重复）
    const previousChoices =
      run.currentNode && Array.isArray(run.currentNode.choices) && run.currentNode.choices.length
        ? run.currentNode.choices
        : null;
   
    return {
      slot,
      permanentProfile: buildPermanentProfile(run.characterState),
      currentNarrative: translateStateToNarrative(run.characterState),
      keyNodes:
        extra && Array.isArray(extra.keyNodes)
          ? extra.keyNodes
          : (run.historyDigest && run.historyDigest.length
            ? run.historyDigest
            : compressHistory(dynamic.key_events)),
      userInput: {
        choiceLabel: extra && extra.input ? extra.input.choiceLabel || "" : "",
        freeformText: extra && extra.input ? extra.input.freeformText || "" : ""
      },
      parsedIntent:
        extra && extra.parsedIntent
          ? compactIntent(extra.parsedIntent)
          : compactIntent(run.lastIntent),
      phase: dynamic.phase,
      roundCount: run.roundCount,
      relationshipSummary: summarizeRelationships(dynamic.relationships),
      previousChoices  // 新增：上一轮选项
    };
  }

function buildPermanentProfile(characterState) {
  const born = characterState.born;
  const dynamic = characterState.dynamic;
  return {
    gender: born.gender === "male" ? "男" : "女",
    year: born.year,
    birthplace: born.birthplace,
    family_class: born.family_class,
    mbti: born.mbti,
    mbti_description: mbtiDescription(born.mbti),
    attachment_style: dynamic.relationships.romance.attachment_style,
    trauma_tags: born.family_origin.trauma.slice(0, 3)
  };
}

function mbtiDescription(mbti) {
  const map = {
    INFP: "敏感，理想化，容易被情绪牵动",
    INFJ: "克制，观察细，心里有很深的判断",
    INTJ: "冷静，向内，凡事先想后动",
    INTP: "想得多，表达慢，不轻易贴近别人",
    ENFP: "容易被热度带走，也容易突然失望",
    ENFJ: "在意别人，也在意自己有没有被看见",
    ENTJ: "有控制欲，想把事情推到前面去",
    ENTP: "脑子快，容易被新鲜感吸走",
    ISTJ: "稳，慢，先把日子过明白",
    ISFJ: "念旧，能扛，习惯照顾别人",
    ESTJ: "务实，直接，不太容忍混乱",
    ESFJ: "关系感强，很难彻底不在意别人",
    ISTP: "沉默，反应快，不爱被人管",
    ISFP: "柔软，躲闪，但心里有自己的秤",
    ESTP: "敢试，敢冲，也容易高估自己",
    ESFP: "情绪外露，需要被回应"
  };
  return map[mbti] || "有自己的节奏，也有自己的拧巴";
}

function translateStateToNarrative(characterState) {
  const dynamic = characterState.dynamic;
  const born = characterState.born;
  const lines = [];

  lines.push(`你今年${dynamic.age}岁。`);
  lines.push(`你出生在${born.birthplace}，长在一个${born.family_class}的家庭。`);
  lines.push(`你的性格底色更像${born.mbti}。`);

  if (dynamic.money > 500000) {
    lines.push("手里已经有了不少积蓄。");
  } else if (dynamic.money > 50000) {
    lines.push("经济还算稳定，但说不上宽裕。");
  } else if (dynamic.money > 10000) {
    lines.push("手里的钱不多了，开始有压力。");
  } else if (dynamic.money > 0) {
    lines.push("已经快撑不住了，钱快见底。");
  } else {
    lines.push("身上已经没有钱了。");
  }

  lines.push(`你最近${dynamic.emotion}。`);

  if (dynamic.career.status === "无业") {
    lines.push("你还没有真正找到方向。");
  } else if (dynamic.career.status === "打工" || dynamic.career.status === "职场") {
    lines.push(`你在${dynamic.career.industry || "某个行业"}做${dynamic.career.position || "普通工作"}。`);
  } else if (dynamic.career.status === "创业") {
    lines.push("你已经把自己推到一条更不稳的路上。");
  } else if (dynamic.career.status === "自由职业") {
    lines.push("你靠零散的活把日子接起来。");
  }

  if (dynamic.health < 0.3) {
    lines.push("身体已经出了问题，不能再硬扛。");
  } else if (dynamic.health < 0.6) {
    lines.push("身体有些透支，但还撑得住。");
  }

  const romance = dynamic.relationships.romance;
  if (romance.status === "单身") {
    lines.push("感情上还是空着的。");
  } else if (romance.status === "恋爱" && romance.partner) {
    lines.push(`你正在和${romance.partner.name}谈恋爱。`);
  } else if (romance.status === "同居") {
    lines.push("你已经开始和另一个人分享日常。");
  }

  const mother = dynamic.relationships.family.mother;
  if (mother.closeness < 0.3) {
    lines.push("你和母亲已经很久没有真正说话了。");
  } else if (mother.closeness > 0.7) {
    lines.push("你和母亲还算亲近。");
  }

  lines.push(`你现在住在${dynamic.location.city}，${dynamic.location.living_status}。`);
  lines.push(`眼下的人生阶段，更像${dynamic.phase}。`);
  return lines.join("\n");
}

function summarizeRelationships(relationships) {
  const lines = [];
  const family = relationships.family;
  const romance = relationships.romance;
  lines.push(`母亲关系：${describeCloseness(family.mother.closeness)}，${family.mother.attitude}`);
  lines.push(`父亲关系：${describeCloseness(family.father.closeness)}，${family.father.attitude}`);
  if (relationships.friends.length) {
    const friend = relationships.friends[relationships.friends.length - 1];
    lines.push(`最近的重要朋友：${friend.name}，${friend.status}`);
  }
  lines.push(`感情状态：${romance.status}，依恋风格是${romance.attachment_style}`);
  return lines;
}

function describeCloseness(value) {
  if (value >= 0.7) {
    return "亲近";
  }
  if (value >= 0.4) {
    return "还在联系";
  }
  if (value >= 0.2) {
    return "疏淡";
  }
  return "很远";
}

function compactIntent(intent) {
  const safe = intent || {};
  return {
    action_intent: safe.action_intent || "wait",
    risk_attitude: safe.risk_attitude || "neutral",
    emotion_tone: safe.emotion_tone || "hesitant"
  };
}

async function requestAiTurn(runtimeConfig, payload, options) {
  const caller = resolveCloudCaller(options);
  if (!caller) {
    throw createAiTurnError("cloud_unavailable");
  }
  try {
    const response = await withTimeout(
      caller({
        name: runtimeConfig && runtimeConfig.cloudFunctionName
          ? runtimeConfig.cloudFunctionName
          : "rewriteLifeText",
        data: {
          action: "generateStoryTurn",
          payload
        }
      }),
      runtimeConfig && runtimeConfig.rewriteTimeoutMs
        ? runtimeConfig.rewriteTimeoutMs
        : 14000
    );
    const result = response && response.result ? response.result : response || {};
    const normalized = normalizeAiTurn(result, payload.slot);
    if (!normalized.ok) {
      throw createAiTurnError(
        normalized.errorCode,
        normalized.errorMessage,
        normalized.retryable
      );
    }
    return normalized;
  } catch (error) {
    if (error && error.code) {
      throw error;
    }
    throw createAiTurnError(inferAiErrorCode(error));
  }
}

function resolveCloudCaller(options) {
  if (options && typeof options.cloudCaller === "function") {
    return options.cloudCaller;
  }
  if (typeof wx !== "undefined" && wx.cloud && typeof wx.cloud.callFunction === "function") {
    return (request) => wx.cloud.callFunction(request);
  }
  return null;
}

function normalizeAiTurn(response, slot) {
  const safe = response && typeof response === "object" ? response : {};
  if (safe.ok === false) {
    const errorCode =
      typeof safe.errorCode === "string" && safe.errorCode.trim()
        ? safe.errorCode.trim()
        : "cloud_request_failed";
    return {
      ok: false,
      errorCode,
      errorMessage: getAiErrorMessage(errorCode),
      retryable: safe.retryable !== false
    };
  }

  const text = String(safe.text || "").trim();
  if (!text || text === AI_PENDING_TEXT) {
    return {
      ok: false,
      errorCode: "empty_story_text",
      errorMessage: getAiErrorMessage("empty_story_text"),
      retryable: true
    };
  }

  return {
    ok: true,
    text,
    choices: normalizeChoices(safe.choices || safe.nextOptions, slot),
    state_update: normalizeStateUpdate(safe.state_update),
    shareLine: slot === "ending" ? String(safe.shareLine || "").trim() : ""
  };
}

function normalizeChoices(choices, slot) {
  if (slot === "opening" || slot === "ending") {
    return [];
  }
  if (!Array.isArray(choices)) {
    return clone(GENERIC_CHOICES);
  }
  const normalized = [];
  choices
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .slice(0, 5)
    .forEach((item) => uniquePush(normalized, item));
  return fillChoiceGaps(normalized.slice(0, 3));
}

function fillChoiceGaps(primary) {
  const choices = primary.slice();
  GENERIC_CHOICES.forEach((item) => {
    if (choices.length < 3) {
      uniquePush(choices, item);
    }
  });
  return choices.slice(0, 3);
}

function inferAiErrorCode(error) {
  const message = String((error && error.message) || "");
  if (/timeout/i.test(message)) {
    return "client_timeout";
  }
  if (/missing_rewrite_config/i.test(message)) {
    return "missing_rewrite_config";
  }
  return "cloud_request_failed";
}

function getAiErrorMessage(code) {
  return AI_ERROR_MESSAGES[code] || "这段内容暂时没生成出来，请重试一次。";
}

function createAiTurnError(code, userMessage, retryable) {
  const error = new Error(userMessage || getAiErrorMessage(code));
  error.code = code || "cloud_request_failed";
  error.userMessage = userMessage || getAiErrorMessage(code);
  error.retryable = retryable !== false;
  return error;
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
    emotion: safe.emotion ? String(safe.emotion).slice(0, 16) : "",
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
    event_summary: safe.event_summary ? String(safe.event_summary).slice(0, 80) : null,
    life_tags_add: Array.isArray(safe.life_tags_add)
      ? safe.life_tags_add.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 4)
      : [],
    life_tags_remove: Array.isArray(safe.life_tags_remove)
      ? safe.life_tags_remove.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 4)
      : []
  };
}

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
}

function withTimeout(promise, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("ai_story_timeout"));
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

module.exports = {
  MAX_ROUNDS,
  MIN_ENDING_AGE,
  AI_PENDING_TEXT,
  createEngine,
  hydrateOpening,
  enterMainLoop,
  advanceStory,
  rollbackToNode,
  consumeRollback,
  getRollbackOffer,
  parseIntent,
  deriveProjection,
  exportMeta,
  screenUserInput
};
