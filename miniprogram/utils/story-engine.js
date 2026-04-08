const {
  STORY_SEEDS,
  EVENT_CANDIDATES,
  SAFE_INPUT_PATTERNS
} = require("./story-data");

const MAX_ROUNDS = 12;
const MIN_ENDING_AGE = 28;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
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

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function uniquePush(list, item) {
  if (!list.includes(item)) {
    list.push(item);
  }
}

function pickSeed(run) {
  return clone(sample(run, STORY_SEEDS));
}

function getChoiceIntent(choiceLabel) {
  const text = String(choiceLabel || "");
  const mapping = [
    { re: /去|试试|换|跟他干|接住|靠近|回去/, action_intent: "go", risk_attitude: "aggressive" },
    { re: /留|做着|不回|婉拒|距离|保持/, action_intent: "stay", risk_attitude: "conservative" },
    { re: /等等|观望|看看|想想|朋友|先试/, action_intent: "wait", risk_attitude: "neutral" }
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
    { re: /去|离开|冲|闯|换个城市|出去|搬|辞职|跟他干/, action_intent: "go", risk_attitude: "aggressive" },
    { re: /留下|先做|稳一点|不折腾|算了|就这样|留在这里/, action_intent: "stay", risk_attitude: "conservative" },
    { re: /等等|再看看|观望|缓缓|先这样|先苟着|拖一拖|想想/, action_intent: "wait", risk_attitude: "neutral" },
    { re: /试一下|试试|碰碰运气|先试一试/, action_intent: "probe", risk_attitude: "neutral" },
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

  if (source.length <= 3 && actionConfidence < 0.7) {
    actionConfidence = 0.25;
  }

  return {
    action_intent: action,
    risk_attitude: risk,
    emotion_tone: tone,
    confidence: actionConfidence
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

function deriveProjection(state, latentTraits, lastNode) {
  const feelings = [];
  if (state.money < 5000) {
    feelings.push("你手里的钱快见底了。");
  } else if (state.money < 20000) {
    feelings.push("你手里的钱不算多。");
  } else if (state.money > 90000) {
    feelings.push("你终于不再那么怕月底。");
  }

  if (state.health === "fragile") {
    feelings.push("身体开始提醒你，很多事不能再硬扛。");
  } else if (state.health === "tired") {
    feelings.push("你最近总觉得累。");
  } else if (state.health === "recovering") {
    feelings.push("你慢慢把气息找回来了。");
  }

  if (state.emotion === "stuck" || state.emotion === "floating") {
    feelings.push("你开始厌倦眼前这种重复。");
  } else if (state.emotion === "tense" || state.emotion === "anxious") {
    feelings.push("你最近一直绷着。");
  } else if (state.emotion === "steady") {
    feelings.push("你终于有一点站稳的感觉。");
  } else if (state.emotion === "complex") {
    feelings.push("你心里有两股力，一直在拉扯。");
  }

  if (state.relationship === "dating") {
    feelings.push("有人开始走进你的生活。");
  } else if (state.relationship === "settling") {
    feelings.push("你忽然也开始想，什么叫安稳。");
  }

  if (latentTraits.pressure > 0.72) {
    feelings.push("很多决定看上去都像在赌。");
  }
  if (lastNode && lastNode.summary_delta && lastNode.summary_delta.length) {
    feelings.push(lastNode.summary_delta[lastNode.summary_delta.length - 1]);
  }

  return {
    feeling: feelings[0] || "你还在往前走。",
    undercurrent: feelings.slice(1, 3)
  };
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

function chooseEvent(run, intent) {
  const state = run.currentState;
  const historyIds = run.history.map((node) => node.event_id);
  const candidates = EVENT_CANDIDATES.filter((event) => {
    if (state.age < event.ageRange[0] || state.age > event.ageRange[1]) {
      return false;
    }
    if (run.roundCount < event.minRound) {
      return false;
    }
    if (event.preconditions && !event.preconditions(state, run)) {
      return false;
    }
    if (historyIds.filter((id) => id === event.event_id).length >= 2) {
      return false;
    }
    return true;
  });

  const scored = candidates.map((event) => {
    let score = 1;
    if (intent.action_intent === "go" || intent.action_intent === "escape") {
      if (event.tags.includes("mobility") || event.tags.includes("risk")) {
        score += 2;
      }
    }
    if (intent.action_intent === "stay" || intent.action_intent === "seek_stable") {
      if (event.tags.includes("stability") || event.tags.includes("family")) {
        score += 2;
      }
    }
    if (intent.action_intent === "wait" || intent.action_intent === "probe") {
      if (event.tags.includes("reflection") || event.tags.includes("growth")) {
        score += 1.5;
      }
    }
    if (state.money < 12000 && event.tags.includes("money")) {
      score += 2.5;
    }
    if ((state.health === "tired" || state.health === "fragile") && event.tags.includes("health")) {
      score += 3;
    }
    if (state.relationship === "single" && event.tags.includes("relationship")) {
      score += run.latentTraits.intimacy > 0.38 ? 2 : 0.5;
    }
    if (historyIds.includes(event.event_id)) {
      score -= 0.8;
    }
    return { event, score };
  });

  if (!scored.length) {
    return EVENT_CANDIDATES[0];
  }

  const total = scored.reduce((sum, item) => sum + Math.max(item.score, 0.2), 0);
  let cursor = nextRandom(run) * total;
  for (let i = 0; i < scored.length; i += 1) {
    cursor -= Math.max(scored[i].score, 0.2);
    if (cursor <= 0) {
      return scored[i].event;
    }
  }
  return scored[scored.length - 1].event;
}

function updateTraits(latentTraits, action, intent) {
  const next = clone(latentTraits);
  if (action === "go") {
    next.risk = clamp(next.risk + 0.04, 0, 1);
    next.pressure = clamp(next.pressure + 0.02, 0, 1);
  } else if (action === "stay") {
    next.discipline = clamp(next.discipline + 0.03, 0, 1);
    next.risk = clamp(next.risk - 0.02, 0, 1);
  } else {
    next.emotion = clamp(next.emotion + 0.02, 0, 1);
  }

  if (intent.emotion_tone === "anxious") {
    next.pressure = clamp(next.pressure + 0.04, 0, 1);
  }
  if (intent.emotion_tone === "calm") {
    next.pressure = clamp(next.pressure - 0.03, 0, 1);
  }
  if (intent.emotion_tone === "stubborn") {
    next.discipline = clamp(next.discipline + 0.02, 0, 1);
  }
  return next;
}

function applyStateUpdate(currentState, event, action) {
  const state = clone(currentState);
  const delta = clone(event.state_update_rules[action] || event.state_update_rules.wait || {});
  if (typeof delta.money === "number") {
    state.money = clamp(state.money + delta.money, -50000, 300000);
    delete delta.money;
  }
  Object.keys(delta).forEach((key) => {
    state[key] = delta[key];
  });

  state.age += state.age < 22 ? 1 : state.age < 26 ? 2 : 1;

  if (event.event_id === "city-invitation" && action === "go") {
    uniquePush(state.keyExperiences, "离开家乡");
    uniquePush(state.summaryKeywords, "南下");
  }
  if (event.event_id === "startup-friend" && action === "go") {
    uniquePush(state.keyExperiences, "加入创业团队");
    uniquePush(state.summaryKeywords, "冒险");
  }
  if (event.event_id === "mentor-opportunity" && action === "go") {
    uniquePush(state.summaryKeywords, "被看见");
  }
  if (event.event_id === "relationship-door" && action === "go") {
    uniquePush(state.summaryKeywords, "靠近某个人");
  }
  if (event.event_id === "hometown-pull" && action === "go") {
    uniquePush(state.summaryKeywords, "回头");
  }
  if (event.event_id === "settle-or-drift" && action === "stay") {
    uniquePush(state.summaryKeywords, "扎根");
  }
  if (event.event_id === "settle-or-drift" && action === "go") {
    uniquePush(state.summaryKeywords, "再出发");
  }

  return {
    nextState: state,
    appliedDelta: event.state_update_rules[action] || event.state_update_rules.wait || {}
  };
}

function composeNarrative(event, state, action, intent, run) {
  const sceneBuilders = {
    "city-invitation": () => [
      "那天晚上。",
      "你收到一条很久没联系的消息。",
      "对方说，深圳这边缺人。",
      "不保证轻松。",
      "但至少比原地更像一条路。",
      state.city === "深圳" ? "你其实已经站在这里了。" : "你盯着那两个字，看了很久。"
    ],
    "first-job": () => [
      "你终于开始认真看招聘软件。",
      "一份工作递到了你面前。",
      "工资不高。",
      "也谈不上体面。",
      "但它确实是一扇门。"
    ],
    "startup-friend": () => [
      "你在这个城市待了一阵。",
      "生活还没彻底变好。",
      "但也不算最坏。",
      "直到一个朋友来找你。",
      "他说，他们想做点事情。",
      "问你敢不敢一起。"
    ],
    "family-pressure": () => [
      "家里忽然来电话。",
      "声音压得很低。",
      "像是不想把麻烦说得太大。",
      "可你还是一下就听出来了。",
      "那边需要你。"
    ],
    "mentor-opportunity": () => [
      "有个人开始注意到你。",
      "不是因为你会说话。",
      "而是因为你一直没停。",
      "他给了你一个口子。",
      "不大。",
      "但足够让人心里一震。"
    ],
    "relationship-door": () => [
      "你认识了一个人。",
      "不是很热烈。",
      "也没有戏剧性的开始。",
      "只是跟她在一起的时候。",
      "你会暂时忘记自己一直绷着。"
    ],
    "burnout-hit": () => [
      "有一阵子你总在赶路。",
      "赶地铁。",
      "赶消息。",
      "赶那些好像永远做不完的事。",
      "某天早上。",
      "你突然觉得身体像空了一截。"
    ],
    "side-hustle": () => [
      "你开始算账。",
      "算房租。",
      "算吃饭。",
      "算自己还能撑多久。",
      "后来你发现。",
      "也许只能把夜晚再拿出来卖一次。"
    ],
    "layoff-shock": () => [
      "事情来得很快。",
      "快到连解释都显得多余。",
      "工位还在。",
      "人却已经不在名单里了。",
      "你抱着东西出来的时候。",
      "天还没黑。"
    ],
    "hometown-pull": () => [
      "你以为离开以后。",
      "很多事会慢慢变远。",
      "结果没有。",
      "家乡还是会在某个深夜突然把你拽回去。"
    ],
    "settle-or-drift": () => [
      "你已经走了不短的一段路。",
      "身边有人开始买房。",
      "有人结婚。",
      "也有人什么都没定下来。",
      "你忽然被问到。",
      "你自己到底想过哪种生活。"
    ],
    "health-warning": () => [
      "你最近总觉得哪里不对。",
      "不是大问题。",
      "却一直在提醒你。",
      "很多东西并不是只要扛住就会过去。"
    ]
  };

  const actionLines = {
    go: ["你心里那股劲，终于往前顶了一下。"],
    stay: ["你没有立刻动。你先把脚站稳。"],
    wait: ["你没有给出答案。可时间还是往前走了。"]
  };

  const moodLines = {
    anxious: "你其实有点慌。",
    impulsive: "你甚至不想再算那么细了。",
    calm: "你想尽量把事情看清楚。",
    stubborn: "你心里有股不想认输的劲。",
    hesitant: "你来回想了很多遍。"
  };

  const lines = []
    .concat(sceneBuilders[event.event_id] ? sceneBuilders[event.event_id]() : ["日子又把你推到了一个岔口。"])
    .concat(moodLines[intent.emotion_tone] || moodLines.hesitant)
    .concat(actionLines[action] || actionLines.wait);

  if (event.event_id === "city-invitation" && action === "go") {
    lines.push("车票订下来的那一刻。");
    lines.push("你第一次真的离开了原来的生活。");
  }
  if (event.event_id === "relationship-door" && action === "go") {
    lines.push("你开始愿意把很多话慢慢说出来。");
  }
  if (event.event_id === "layoff-shock" && action === "go") {
    lines.push("你没有等城市给你第二次准备。");
  }
  if (event.event_id === "health-warning" && action === "stay") {
    lines.push("你还是想先扛过去。");
  }
  if (run.branchDepth > 0) {
    lines.push("这一次。");
    lines.push("你做法和之前不太一样。");
  }

  return lines.slice(0, 10).join("\n\n");
}

function buildSummaryDelta(event, action, nextState) {
  const map = {
    "city-invitation": {
      go: ["你真的离开了那个地方。"],
      stay: ["你留了下来，但心已经开始往外走。"],
      wait: ["你把答案往后推了推。"]
    },
    "first-job": {
      go: ["你想自己找条更野的路。"],
      stay: ["你先有了一份像样的工作。"],
      wait: ["你还没有真正开始。"]
    },
    "startup-friend": {
      go: ["你把自己投进了一场更大的不确定。"],
      stay: ["你没有接住那次冒险。"],
      wait: ["你把决定拖到了下一阵风来之前。"]
    },
    "settle-or-drift": {
      go: ["你还是想继续往前走。"],
      stay: ["你开始尝试把生活安顿下来。"],
      wait: ["你暂时还不想给自己下定义。"]
    }
  };
  return (map[event.event_id] && map[event.event_id][action]) || [
    nextState.city === "家乡" ? "你又一次回头看了看来时的路。" : "你的人生稍微偏向了另一边。"
  ];
}

function shouldEnd(run, event) {
  if (run.roundCount >= MAX_ROUNDS && run.currentState.age >= MIN_ENDING_AGE) {
    return true;
  }
  if (run.currentState.age >= 30) {
    return true;
  }
  if (run.endingProgress + event.ending_weight >= 1.05 && run.currentState.age >= 27) {
    return true;
  }
  return false;
}

function makeRollbackTitle(event, state) {
  const titles = {
    "city-invitation": `${state.age}岁 - 离开原地`,
    "first-job": `${state.age}岁 - 第一份工作`,
    "startup-friend": `${state.age}岁 - 创业邀请`,
    "family-pressure": `${state.age}岁 - 家里来电话`,
    "mentor-opportunity": `${state.age}岁 - 被人看见`,
    "relationship-door": `${state.age}岁 - 遇见某个人`,
    "burnout-hit": `${state.age}岁 - 身体开始发出声音`,
    "side-hustle": `${state.age}岁 - 夜晚也开始工作`,
    "layoff-shock": `${state.age}岁 - 被生活推了一把`,
    "hometown-pull": `${state.age}岁 - 家乡又把你拉回去`,
    "settle-or-drift": `${state.age}岁 - 要不要留下`,
    "health-warning": `${state.age}岁 - 速度慢下来`
  };
  return titles[event.event_id] || `${state.age}岁 - 命运的岔口`;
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

function createRollbackEntry(run, node) {
  if (!node.rollback_eligible) {
    return null;
  }
  return {
    nodeId: node.node_id,
    age: node.next_age,
    title: node.rollback_title,
    summary: node.summary_delta[0],
    pricePreview: getRollbackOffer(run).price,
    snapshot: clone({
      currentState: run.currentState,
      latentTraits: run.latentTraits,
      roundCount: run.roundCount,
      endingProgress: run.endingProgress,
      rngSeed: run.rngSeed,
      branchDepth: run.branchDepth,
      summaryTrail: run.summaryTrail,
      historyLength: run.history.length
    })
  };
}

function createEndingSummary(run) {
  const state = run.currentState;
  const keywords = [];
  if (state.city === "家乡") {
    keywords.push("回头");
  } else if (state.city === "新的城市" || state.city === "深圳" || state.city === "杭州") {
    keywords.push("远行");
  }
  if (state.career === "startup" || state.career === "resetting") {
    keywords.push("冒险");
  }
  if (state.relationship === "dating" || state.relationship === "settling") {
    keywords.push("靠近");
  }
  if (state.money > 60000) {
    keywords.push("站稳");
  } else if (state.money < 10000) {
    keywords.push("硬撑");
  }
  if (state.health === "fragile") {
    keywords.push("代价");
  }
  state.summaryKeywords.slice(0, 3).forEach((item) => uniquePush(keywords, item));

  return {
    text: [
      "你没有成为小时候想象的那种人。",
      state.city === "家乡" ? "可你最终还是回头看见了来时的地方。" : "但你确实离开过，也走远过。",
      state.career === "startup" || state.career === "skilled-role"
        ? "你抓住过一些机会，也被它们反过来推着走。"
        : "很多时候，你只是先活下来，再慢慢想清楚自己要什么。",
      state.relationship === "settling"
        ? "后来你终于开始认真理解，什么叫陪伴。"
        : "你失去过一些人，也学会了把自己收回来。",
      "走到这里。",
      "你开始明白。",
      "人生不是一定要有答案。",
      "但每一次偏向，都会把你变成现在这个人。"
    ].join("\n\n"),
    keywords: keywords.slice(0, 5),
    share_line: state.city === "家乡"
      ? "这一局，我走远过，最后又回到了最初的地方。"
      : "这一局，我没活成标准答案，但我确实去过更大的世界。"
  };
}

function makeNodeId(run, eventId) {
  return `${run.runId}-${eventId}-${run.roundCount + 1}-${run.history.length + 1}`;
}

function createEngine(metaInput, options) {
  const meta = createMeta(metaInput);
  const runId = `run-${meta.totalRuns + 1}-${Date.now()}`;
  const baseSeed = (options && options.seed) || hashString(runId);
  const run = {
    runId,
    runIndex: meta.totalRuns + 1,
    rngSeed: baseSeed,
    seed: null,
    currentState: null,
    latentTraits: null,
    narrativeProjection: null,
    openingNode: null,
    currentNode: null,
    history: [],
    rollbackEntries: [],
    summaryTrail: [],
    roundCount: 0,
    endingProgress: 0,
    phase: "opening",
    branchDepth: 0,
    paidRollbackCount: 0,
    pendingSafetyWarning: ""
  };

  run.seed = pickSeed(run);
  run.currentState = clone(run.seed.initialState);
  run.latentTraits = clone(run.seed.latentTraits);
  run.narrativeProjection = deriveProjection(run.currentState, run.latentTraits);
  run.openingNode = {
    node_id: `${run.runId}-opening`,
    type: "opening",
    text: run.seed.openingLines.join("\n\n"),
    title: run.seed.title
  };

  return {
    meta: {
      totalRuns: meta.totalRuns + 1,
      freeRollbackConsumed: meta.freeRollbackConsumed
    },
    run
  };
}

function enterMainLoop(engine) {
  const nextEngine = clone(engine);
  nextEngine.run.phase = "playing";
  return advanceStory(nextEngine, { choiceLabel: "继续", freeformText: "" }, true);
}

function advanceStory(engine, input, isInitialTurn) {
  const nextEngine = clone(engine);
  const run = nextEngine.run;
  const intent = parseIntent(input && input.freeformText, input && input.choiceLabel);
  const action = isInitialTurn ? "wait" : normalizeAction(intent);
  const event = chooseEvent(run, intent);
  const applied = applyStateUpdate(run.currentState, event, action);

  run.currentState = applied.nextState;
  run.latentTraits = updateTraits(run.latentTraits, action, intent);
  run.roundCount += 1;
  run.endingProgress = clamp(run.endingProgress + event.ending_weight, 0, 2);
  run.pendingSafetyWarning = intent.safety && intent.safety.blocked ? intent.safety.warning : "";

  const summaryDelta = buildSummaryDelta(event, action, run.currentState);
  summaryDelta.forEach((item) => uniquePush(run.summaryTrail, item));

  const node = {
    node_id: makeNodeId(run, event.event_id),
    type: "story",
    event_id: event.event_id,
    text: composeNarrative(event, run.currentState, action, intent, run),
    choices: clone(event.possible_choices),
    state_update: applied.appliedDelta,
    next_age: run.currentState.age,
    summary_delta: summaryDelta,
    node_importance: event.importance,
    rollback_eligible: event.importance >= 3 || run.roundCount % 2 === 0,
    rollback_title: makeRollbackTitle(event, run.currentState),
    ending_progress: run.endingProgress,
    selected_intent: intent,
    projection: deriveProjection(run.currentState, run.latentTraits, { summary_delta: summaryDelta })
  };

  run.currentNode = node;
  run.narrativeProjection = node.projection;
  run.history.push(node);

  const rollbackEntry = createRollbackEntry(run, node);
  if (rollbackEntry) {
    run.rollbackEntries.push(rollbackEntry);
    run.rollbackEntries = run.rollbackEntries.slice(-8);
  }

  if (shouldEnd(run, event)) {
    run.phase = "ending";
    run.endingSummary = createEndingSummary(run);
  } else {
    run.phase = "playing";
  }

  return nextEngine;
}

function rollbackToNode(engine, nodeId) {
  const nextEngine = clone(engine);
  const run = nextEngine.run;
  const target = run.rollbackEntries.find((entry) => entry.nodeId === nodeId);
  if (!target) {
    return nextEngine;
  }
  run.currentState = clone(target.snapshot.currentState);
  run.latentTraits = clone(target.snapshot.latentTraits);
  run.roundCount = target.snapshot.roundCount;
  run.endingProgress = target.snapshot.endingProgress;
  run.rngSeed = (target.snapshot.rngSeed ^ hashString(`${nodeId}-${Date.now()}`)) >>> 0;
  run.branchDepth = target.snapshot.branchDepth + 1;
  run.summaryTrail = clone(target.snapshot.summaryTrail);
  run.history = run.history.slice(0, target.snapshot.historyLength);
  run.rollbackEntries = run.rollbackEntries.filter((entry) => run.history.some((node) => node.node_id === entry.nodeId));
  run.currentNode = run.history[run.history.length - 1] || null;
  run.narrativeProjection = deriveProjection(run.currentState, run.latentTraits, run.currentNode);
  run.phase = "playing";
  return nextEngine;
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

module.exports = {
  MAX_ROUNDS,
  MIN_ENDING_AGE,
  createEngine,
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
