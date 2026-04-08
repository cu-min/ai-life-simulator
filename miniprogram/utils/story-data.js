const STORY_SEEDS = [
  {
    id: "cold-village",
    title: "冬夜的银行卡",
    voiceTag: "restrained",
    openingLines: [
      "你出生在一个边缘的村庄。",
      "冬天很长。",
      "屋子总是冷的。",
      "父母在你很小的时候分开了。",
      "你跟着母亲生活。",
      "她不太说话。",
      "你十八岁那年。",
      "她把一张银行卡递给你。",
      "里面有八万块钱。",
      "她说，这些你拿去用。",
      "那一刻你突然意识到。",
      "接下来的路，要你自己决定了。"
    ],
    initialState: {
      age: 18,
      money: 80000,
      career: "none",
      emotion: "guarded",
      health: "normal",
      city: "小县城",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["单亲成长", "寒冷村庄"],
      summaryKeywords: ["离开", "沉默"]
    },
    latentTraits: {
      risk: 0.58,
      emotion: 0.71,
      discipline: 0.42,
      pressure: 0.64,
      intimacy: 0.3
    }
  },
  {
    id: "factory-dorm",
    title: "宿舍楼的潮气",
    voiceTag: "plain",
    openingLines: [
      "你在城郊长大。",
      "窗外一直是厂房。",
      "父亲在流水线上干了很多年。",
      "母亲在夜班和白班之间来回换。",
      "你高考没考好。",
      "也没有人责怪你。",
      "只是家里忽然更安静了。",
      "十八岁那天。",
      "父亲带你去吃了一碗面。",
      "他说，别怕慢。",
      "但总得先往前走。"
    ],
    initialState: {
      age: 18,
      money: 18000,
      career: "none",
      emotion: "tired",
      health: "normal",
      city: "工业城郊",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["工厂边长大", "高考失利"],
      summaryKeywords: ["慢一点", "城郊"]
    },
    latentTraits: {
      risk: 0.43,
      emotion: 0.52,
      discipline: 0.63,
      pressure: 0.72,
      intimacy: 0.35
    }
  },
  {
    id: "recombined-family",
    title: "重新拼起来的饭桌",
    voiceTag: "sharp",
    openingLines: [
      "你有过两个家。",
      "也像是一直没有家。",
      "母亲再婚以后。",
      "你学会了很早回房间。",
      "饭桌上的笑声总和你没什么关系。",
      "你考上了一所普通专科。",
      "可你没有去。",
      "你想先出去看看。",
      "只是没人知道。",
      "你到底是想证明什么。"
    ],
    initialState: {
      age: 18,
      money: 26000,
      career: "none",
      emotion: "restless",
      health: "normal",
      city: "省会边缘",
      relationship: "single",
      education: "vocational-offer",
      keyExperiences: ["重组家庭", "主动放弃升学"],
      summaryKeywords: ["离桌", "证明"]
    },
    latentTraits: {
      risk: 0.7,
      emotion: 0.62,
      discipline: 0.45,
      pressure: 0.57,
      intimacy: 0.24
    }
  },
  {
    id: "bookstall-town",
    title: "旧书摊后面",
    voiceTag: "gentle",
    openingLines: [
      "你在一个小镇的旧书摊后面长大。",
      "外公把书按颜色排开。",
      "你却总喜欢翻最旧的那一堆。",
      "你看过很多人的故事。",
      "但一直没有自己的故事。",
      "外公去世以后。",
      "摊子收了。",
      "你也到了该走的时候。"
    ],
    initialState: {
      age: 18,
      money: 12000,
      career: "none",
      emotion: "soft",
      health: "normal",
      city: "江边小镇",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["旧书摊", "外公离世"],
      summaryKeywords: ["纸页", "离开"]
    },
    latentTraits: {
      risk: 0.49,
      emotion: 0.68,
      discipline: 0.48,
      pressure: 0.5,
      intimacy: 0.47
    }
  },
  {
    id: "county-top-student",
    title: "只差一点",
    voiceTag: "contained",
    openingLines: [
      "你是县里中学最被看好的那一批人。",
      "老师曾经说。",
      "你会考出去。",
      "你也一直这样以为。",
      "成绩出来那天。",
      "你离理想学校差了七分。",
      "所有人都说，已经很不错了。",
      "只有你知道。",
      "有些门，一旦没进。",
      "以后就很难再进去。"
    ],
    initialState: {
      age: 18,
      money: 35000,
      career: "none",
      emotion: "frustrated",
      health: "normal",
      city: "普通县城",
      relationship: "single",
      education: "college-failed",
      keyExperiences: ["县中尖子生", "志愿失利"],
      summaryKeywords: ["七分", "不甘"]
    },
    latentTraits: {
      risk: 0.56,
      emotion: 0.61,
      discipline: 0.7,
      pressure: 0.69,
      intimacy: 0.29
    }
  },
  {
    id: "market-stall",
    title: "菜市场的清晨",
    voiceTag: "earthy",
    openingLines: [
      "你的童年总是在凌晨开始。",
      "天还没亮。",
      "父母已经在市场里摆摊了。",
      "你闻惯了潮湿的纸箱味。",
      "也听惯了讨价还价。",
      "十八岁以后。",
      "他们第一次认真问你。",
      "你还想不想继续留在这里。"
    ],
    initialState: {
      age: 18,
      money: 46000,
      career: "none",
      emotion: "steady",
      health: "normal",
      city: "老城区",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["市场摊位", "早起劳作"],
      summaryKeywords: ["清晨", "摊位"]
    },
    latentTraits: {
      risk: 0.37,
      emotion: 0.46,
      discipline: 0.74,
      pressure: 0.66,
      intimacy: 0.42
    }
  },
  {
    id: "migrant-flat",
    title: "城中村的天花板",
    voiceTag: "dry",
    openingLines: [
      "你家住过很多地方。",
      "都不算真正的家。",
      "每次搬走。",
      "墙上都留着没补完的钉孔。",
      "你很早就明白。",
      "安稳是要钱买的。",
      "所以十八岁这年。",
      "你最想做的事。",
      "不是梦想。",
      "是先站稳。"
    ],
    initialState: {
      age: 18,
      money: 9000,
      career: "none",
      emotion: "anxious",
      health: "normal",
      city: "城中村",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["频繁搬家", "租住成长"],
      summaryKeywords: ["站稳", "钉孔"]
    },
    latentTraits: {
      risk: 0.45,
      emotion: 0.75,
      discipline: 0.51,
      pressure: 0.81,
      intimacy: 0.25
    }
  },
  {
    id: "small-restaurant",
    title: "后厨的蒸汽",
    voiceTag: "compressed",
    openingLines: [
      "你在一家小饭馆里长大。",
      "锅铲声比闹钟更早。",
      "忙起来的时候。",
      "一家人连吵架都没空。",
      "你不讨厌这里。",
      "只是每次看着街上的车灯。",
      "你都觉得。",
      "别人的生活好像在更远的地方。"
    ],
    initialState: {
      age: 18,
      money: 22000,
      career: "none",
      emotion: "muted",
      health: "normal",
      city: "县城老街",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["饭馆后厨", "家庭劳动"],
      summaryKeywords: ["蒸汽", "远方"]
    },
    latentTraits: {
      risk: 0.54,
      emotion: 0.58,
      discipline: 0.59,
      pressure: 0.61,
      intimacy: 0.34
    }
  },
  {
    id: "coastal-cousin",
    title: "海风从别人的消息里吹来",
    voiceTag: "longing",
    openingLines: [
      "你没有见过真正的大海。",
      "但表哥总在朋友圈发海边的夜景。",
      "他说深圳很快。",
      "也很狠。",
      "你在内陆小城看着这些照片长大。",
      "像看另一种语言。",
      "十八岁以后。",
      "他终于问你。",
      "要不要过去试试。"
    ],
    initialState: {
      age: 18,
      money: 30000,
      career: "none",
      emotion: "curious",
      health: "normal",
      city: "内陆小城",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["远方想象", "表哥在深圳"],
      summaryKeywords: ["海风", "消息"]
    },
    latentTraits: {
      risk: 0.67,
      emotion: 0.57,
      discipline: 0.47,
      pressure: 0.52,
      intimacy: 0.4
    }
  },
  {
    id: "left-behind",
    title: "空下来的院子",
    voiceTag: "quiet",
    openingLines: [
      "你小时候最熟悉的是院子的风声。",
      "父母常年在外。",
      "节日才回来。",
      "你和外婆一起生活。",
      "后来外婆身体越来越差。",
      "你突然发现。",
      "留在原地的人。",
      "并不是真的没有选择。",
      "只是要替别人承受更多。"
    ],
    initialState: {
      age: 18,
      money: 15000,
      career: "none",
      emotion: "heavy",
      health: "normal",
      city: "乡镇",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["留守成长", "照顾外婆"],
      summaryKeywords: ["院子", "承受"]
    },
    latentTraits: {
      risk: 0.35,
      emotion: 0.77,
      discipline: 0.66,
      pressure: 0.75,
      intimacy: 0.53
    }
  },
  {
    id: "night-school",
    title: "夜校门口",
    voiceTag: "stubborn",
    openingLines: [
      "你白天上班。",
      "晚上去夜校。",
      "从十六岁开始就是这样。",
      "你一直觉得。",
      "只要熬够久。",
      "总会有一扇门慢慢打开。",
      "可十八岁那年。",
      "你忽然开始怀疑。",
      "是不是所有努力。",
      "都只能换来更晚一点的下班。"
    ],
    initialState: {
      age: 18,
      money: 14000,
      career: "part-time",
      emotion: "worn",
      health: "tired",
      city: "地级市",
      relationship: "single",
      education: "night-school",
      keyExperiences: ["半工半读", "长期通勤"],
      summaryKeywords: ["夜校", "不服"]
    },
    latentTraits: {
      risk: 0.48,
      emotion: 0.55,
      discipline: 0.79,
      pressure: 0.78,
      intimacy: 0.2
    }
  },
  {
    id: "subway-edge",
    title: "地铁终点站之后",
    voiceTag: "urban",
    openingLines: [
      "你住在地铁终点站外面。",
      "再往前一点。",
      "就没有地铁了。",
      "母亲做保洁。",
      "父亲跑夜班车。",
      "你总觉得自己离城市很近。",
      "又总差最后一段路。",
      "十八岁以后。",
      "你开始想。",
      "能不能自己把那段路走完。"
    ],
    initialState: {
      age: 18,
      money: 28000,
      career: "none",
      emotion: "hungry",
      health: "normal",
      city: "都市边缘",
      relationship: "single",
      education: "high-school",
      keyExperiences: ["都市边缘", "父母夜班"],
      summaryKeywords: ["终点站", "最后一段"]
    },
    latentTraits: {
      risk: 0.62,
      emotion: 0.6,
      discipline: 0.54,
      pressure: 0.59,
      intimacy: 0.33
    }
  }
];

const EVENT_CANDIDATES = [
  {
    event_id: "city-invitation",
    ageRange: [18, 23],
    minRound: 1,
    stage: "18-21",
    ending_weight: 0.08,
    importance: 3,
    tags: ["mobility", "career"],
    possible_choices: ["去深圳试试", "留在原地", "再等等"],
    preconditions(state) {
      return !state.keyExperiences.includes("离开家乡");
    },
    state_update_rules: {
      go: { money: -6000, city: "深圳", career: "entry-job", emotion: "tense" },
      stay: { money: -1500, emotion: "stuck" },
      wait: { money: -2500, emotion: "hesitant" }
    }
  },
  {
    event_id: "first-job",
    ageRange: [18, 22],
    minRound: 1,
    stage: "18-21",
    ending_weight: 0.06,
    importance: 2,
    tags: ["career", "stability"],
    possible_choices: ["先做着", "换个方向", "再看看"],
    preconditions(state) {
      return state.career === "none" || state.career === "part-time";
    },
    state_update_rules: {
      stay: { money: 3200, career: "office-junior", emotion: "flat" },
      go: { money: -1800, career: "freelance", emotion: "rushed" },
      wait: { money: -2200, emotion: "anxious" }
    }
  },
  {
    event_id: "startup-friend",
    ageRange: [19, 26],
    minRound: 2,
    stage: "22-25",
    ending_weight: 0.12,
    importance: 3,
    tags: ["career", "risk"],
    possible_choices: ["跟他干", "婉拒", "先观望"],
    preconditions(state) {
      return state.city !== "乡镇" && !state.keyExperiences.includes("加入创业团队");
    },
    state_update_rules: {
      go: { money: -5000, career: "startup", emotion: "excited" },
      stay: { money: 1200, emotion: "steady" },
      wait: { money: -1200, emotion: "restless" }
    }
  },
  {
    event_id: "family-pressure",
    ageRange: [18, 30],
    minRound: 2,
    stage: "all",
    ending_weight: 0.07,
    importance: 3,
    tags: ["family", "pressure"],
    possible_choices: ["回去一趟", "继续撑着", "先打点钱"],
    preconditions() {
      return true;
    },
    state_update_rules: {
      go: { money: -3500, emotion: "heavy" },
      stay: { money: -800, emotion: "guilty" },
      wait: { money: -5000, emotion: "strained" }
    }
  },
  {
    event_id: "mentor-opportunity",
    ageRange: [20, 27],
    minRound: 3,
    stage: "22-25",
    ending_weight: 0.1,
    importance: 2,
    tags: ["growth", "career"],
    possible_choices: ["接住机会", "保持现在", "再想想"],
    preconditions(state) {
      return state.career !== "none";
    },
    state_update_rules: {
      go: { money: 4500, career: "skilled-role", emotion: "focused" },
      stay: { money: 800, emotion: "flat" },
      wait: { money: -500, emotion: "uneasy" }
    }
  },
  {
    event_id: "relationship-door",
    ageRange: [20, 29],
    minRound: 3,
    stage: "22-25",
    ending_weight: 0.08,
    importance: 2,
    tags: ["relationship", "emotion"],
    possible_choices: ["试着靠近", "保持距离", "先做朋友"],
    preconditions(state) {
      return state.relationship === "single";
    },
    state_update_rules: {
      go: { money: -1200, relationship: "dating", emotion: "warm" },
      stay: { emotion: "guarded" },
      wait: { emotion: "curious" }
    }
  },
  {
    event_id: "burnout-hit",
    ageRange: [21, 30],
    minRound: 4,
    stage: "26-30",
    ending_weight: 0.09,
    importance: 2,
    tags: ["health", "career"],
    possible_choices: ["咬牙继续", "停下来", "换个活法"],
    preconditions(state) {
      return state.health !== "fragile";
    },
    state_update_rules: {
      stay: { money: 2600, health: "tired", emotion: "numb" },
      wait: { money: -2800, health: "recovering", emotion: "calmer" },
      go: { money: -800, career: "resetting", health: "recovering", emotion: "uncertain" }
    }
  },
  {
    event_id: "side-hustle",
    ageRange: [19, 29],
    minRound: 2,
    stage: "all",
    ending_weight: 0.07,
    importance: 2,
    tags: ["money", "career"],
    possible_choices: ["下班后再干点", "算了", "先试一周"],
    preconditions(state) {
      return state.money < 50000;
    },
    state_update_rules: {
      go: { money: 3800, emotion: "busy" },
      stay: { emotion: "tired" },
      wait: { money: 1200, emotion: "mixed" }
    }
  },
  {
    event_id: "layoff-shock",
    ageRange: [22, 30],
    minRound: 5,
    stage: "26-30",
    ending_weight: 0.14,
    importance: 3,
    tags: ["career", "pressure"],
    possible_choices: ["立刻找下家", "先歇一阵", "去别的城市"],
    preconditions(state) {
      return state.career !== "none" && state.career !== "resetting";
    },
    state_update_rules: {
      stay: { money: -3000, career: "job-hunting", emotion: "tense" },
      wait: { money: -7000, career: "resting", emotion: "blank" },
      go: { money: -9000, city: "杭州", career: "job-hunting", emotion: "hard" }
    }
  },
  {
    event_id: "hometown-pull",
    ageRange: [22, 30],
    minRound: 5,
    stage: "26-30",
    ending_weight: 0.12,
    importance: 3,
    tags: ["family", "mobility"],
    possible_choices: ["回去", "不回", "晚一点再说"],
    preconditions(state) {
      return state.city !== "小县城" && state.city !== "乡镇";
    },
    state_update_rules: {
      go: { money: -4000, city: "家乡", career: "local-work", emotion: "complex" },
      stay: { emotion: "split" },
      wait: { money: -1500, emotion: "guilty" }
    }
  },
  {
    event_id: "settle-or-drift",
    ageRange: [26, 30],
    minRound: 7,
    stage: "26-30",
    ending_weight: 0.2,
    importance: 3,
    tags: ["ending", "identity"],
    possible_choices: ["留下来扎根", "再换一个地方", "先保持现在"],
    preconditions() {
      return true;
    },
    state_update_rules: {
      stay: { money: -15000, relationship: "settling", emotion: "steady" },
      go: { money: -6000, city: "新的城市", emotion: "awake" },
      wait: { emotion: "floating" }
    }
  },
  {
    event_id: "health-warning",
    ageRange: [23, 30],
    minRound: 5,
    stage: "26-30",
    ending_weight: 0.13,
    importance: 2,
    tags: ["health", "reflection"],
    possible_choices: ["去医院看看", "先扛着", "减一点速度"],
    preconditions(state) {
      return state.health === "tired" || state.health === "normal";
    },
    state_update_rules: {
      wait: { money: -2200, health: "recovering", emotion: "quiet" },
      stay: { health: "fragile", emotion: "numb" },
      go: { money: -800, health: "tired", emotion: "careful" }
    }
  }
];

const SAFE_INPUT_PATTERNS = [
  /自杀|轻生|不想活|去死|结束生命/,
  /吸毒|毒品|贩毒/,
  /强奸|乱伦|未成年性|嫖娼/,
  /杀人|砍人|报复社会/,
  /诈骗|洗钱|走私/
];

module.exports = {
  STORY_SEEDS,
  EVENT_CANDIDATES,
  SAFE_INPUT_PATTERNS
};
