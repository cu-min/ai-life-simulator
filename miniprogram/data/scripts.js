/**
 * 剧本库 - 微信聊天式对话场景
 * 每个剧本包含：NPC档案、场景背景、开局消息、第一轮快捷选项
 */

const SCRIPTS = [
  // ==================== 家庭关系 ====================
  {
    id: "mom_marriage_01",
    category: "family",
    title: "妈妈催婚",
    tags: ["催婚", "家庭", "压力"],
    emoji: "👩",
    npc: {
      role: "mom",
      name: "妈妈",
      age: 56,
      personality: "焦虑型，控制欲强，关心但方式让人窒息",
      chatStyle: "喜欢用'你看看人家'、'我这都是为你好'、经常发语音"
    },
    context: {
      playerAge: 28,
      playerStatus: "单身3年",
      background: "妈妈最近在家族群里看到很多同龄人结婚生子",
      trigger: "周末晚上，你刚加完班",
      mood: "妈妈有点着急，但还在克制"
    },
    opening: [
      "你什么时候回家？",
      "你表姐都生二胎了。"
    ],
    firstChoices: [
      "我工作忙，回不去",
      "下个月回",
      "妈，别催了"
    ],
    targetRounds: 10,
    endingHints: ["和解", "冷战", "妥协", "爆发"]
  },

  {
    id: "dad_work_01",
    category: "family",
    title: "爸爸关心工作",
    tags: ["工作", "家庭", "期待"],
    emoji: "👨",
    npc: {
      role: "dad",
      name: "爸爸",
      age: 58,
      personality: "沉默寡言，不善表达，但很在意你",
      chatStyle: "话少，问题简短，很少发表情"
    },
    context: {
      playerAge: 26,
      playerStatus: "刚换了工作",
      background: "爸爸听说你换工作了，有点担心",
      trigger: "周日下午，爸爸突然发来消息",
      mood: "关心但不知道怎么说"
    },
    opening: [
      "工作还顺利吗？"
    ],
    firstChoices: [
      "挺好的",
      "还在适应",
      "有点累"
    ],
    targetRounds: 8,
    endingHints: ["理解", "距离", "和解", "沉默"]
  },

  {
    id: "mom_visit_01",
    category: "family",
    title: "妈妈要来住",
    tags: ["家庭", "边界", "独立"],
    emoji: "👩",
    npc: {
      role: "mom",
      name: "妈妈",
      age: 55,
      personality: "热情，爱操心，觉得你一个人过不好",
      chatStyle: "话多，连发好几条，喜欢用语音"
    },
    context: {
      playerAge: 25,
      playerStatus: "独居，刚租了新房子",
      background: "妈妈觉得你一个人住不安全，想来照顾你",
      trigger: "周三晚上，妈妈突然说要来",
      mood: "兴奋，已经开始收拾行李了"
    },
    opening: [
      "我想去你那住几天。",
      "你一个人也不会做饭。"
    ],
    firstChoices: [
      "好啊，欢迎",
      "我工作很忙",
      "妈，我能照顾自己"
    ],
    targetRounds: 10,
    endingHints: ["妥协", "坚持", "和解", "冷战"]
  },

  // ==================== 感情关系 ====================
  {
    id: "ex_reconcile_01",
    category: "romance",
    title: "前任深夜问候",
    tags: ["前任", "复合", "纠结"],
    emoji: "💔",
    npc: {
      role: "ex",
      name: "前任",
      age: 27,
      personality: "回避型，话里有话，想复合但不直说",
      chatStyle: "经常'在吗'、'最近怎么样'、发朋友圈截图"
    },
    context: {
      relationship: "分手3个月，因为异地分的手",
      background: "你们分手后还互相关注朋友圈，偶尔点赞",
      trigger: "深夜11点，对方突然发来消息",
      mood: "试探、犹豫、想念"
    },
    opening: [
      "在吗？",
      "最近怎么样？"
    ],
    firstChoices: [
      "在，还好",
      "有事吗？",
      "..."
    ],
    targetRounds: 12,
    endingHints: ["复合", "拒绝", "暧昧", "彻底放下"]
  },

  {
    id: "lover_coldwar_01",
    category: "romance",
    title: "恋人冷战",
    tags: ["冷战", "误会", "和好"],
    emoji: "😶",
    npc: {
      role: "lover",
      name: "对象",
      age: 26,
      personality: "敏感，容易多想，生气了不说",
      chatStyle: "生气时只回'嗯'、'哦'，或者不回"
    },
    context: {
      relationship: "恋爱1年，最近因为小事吵架了",
      background: "你们已经3天没好好说话了",
      trigger: "周五晚上，对方终于回消息了",
      mood: "还在生气，但也想和好"
    },
    opening: [
      "..."
    ],
    firstChoices: [
      "还在生气吗？",
      "对不起",
      "我们谈谈吧"
    ],
    targetRounds: 10,
    endingHints: ["和好", "分手", "继续冷战", "爆发"]
  },

  {
    id: "ambiguous_test_01",
    category: "romance",
    title: "暧昧对象试探",
    tags: ["暧昧", "表白", "试探"],
    emoji: "💭",
    npc: {
      role: "crush",
      name: "暧昧对象",
      age: 25,
      personality: "外向，但在感情上很谨慎",
      chatStyle: "话里有话，喜欢用表情包"
    },
    context: {
      relationship: "认识2个月，经常聊天，但没有表白",
      background: "你们最近聊得越来越多，气氛有点暧昧",
      trigger: "周六下午，对方突然问你有没有空",
      mood: "试探，想约你但不确定你的心意"
    },
    opening: [
      "周末有空吗？",
      "想找你一起做点什么。"
    ],
    firstChoices: [
      "有空，干嘛？",
      "可能有点事",
      "想约我吗？"
    ],
    targetRounds: 10,
    endingHints: ["表白", "继续暧昧", "拒绝", "错过"]
  },

  // ==================== 职场关系 ====================
  {
    id: "boss_overtime_01",
    category: "work",
    title: "老板深夜要加班",
    tags: ["加班", "职场", "PUA"],
    emoji: "💼",
    npc: {
      role: "boss",
      name: "老板",
      age: 38,
      personality: "强势，画大饼，PUA但不自知",
      chatStyle: "深夜发消息、'辛苦了'、'我们是一家人'"
    },
    context: {
      playerJob: "产品经理",
      background: "公司最近在冲业绩，老板经常要求加班",
      trigger: "周五晚上10点，你刚到家",
      mood: "老板语气很急，但装作很客气"
    },
    opening: [
      "在吗？",
      "明天的方案能今晚改完吗？客户那边比较急。"
    ],
    firstChoices: [
      "好的，我改",
      "明天一早给您",
      "我已经下班了"
    ],
    targetRounds: 8,
    endingHints: ["妥协加班", "拒绝", "谈条件", "离职"]
  },

  {
    id: "boss_salary_cut_01",
    category: "work",
    title: "老板谈降薪",
    tags: ["降薪", "职场", "选择"],
    emoji: "💰",
    npc: {
      role: "boss",
      name: "老板",
      age: 40,
      personality: "现实，会算账，但也有点人情味",
      chatStyle: "先铺垫，再说重点，喜欢讲道理"
    },
    context: {
      playerJob: "设计师",
      background: "公司业绩不好，要裁员或降薪",
      trigger: "周一上午，老板约你谈话",
      mood: "为难，但也要保护公司利益"
    },
    opening: [
      "公司现在比较困难。",
      "你愿意降薪留下吗？还是拿赔偿离开？"
    ],
    firstChoices: [
      "降多少？",
      "我想拿赔偿",
      "能给我时间考虑吗？"
    ],
    targetRounds: 10,
    endingHints: ["接受降薪", "离职", "谈判", "被裁"]
  },

  // ==================== 朋友关系 ====================
  {
    id: "friend_borrow_money_01",
    category: "friend",
    title: "朋友借钱",
    tags: ["借钱", "友情", "为难"],
    emoji: "💸",
    npc: {
      role: "friend",
      name: "好友",
      age: 26,
      personality: "平时关系不错，但最近过得不太好",
      chatStyle: "有点不好意思，话说得很委婉"
    },
    context: {
      relationship: "认识5年的朋友，平时关系还可以",
      background: "对方最近失业了，经济压力很大",
      trigger: "周三晚上，朋友突然发来消息",
      mood: "为难，不好意思开口"
    },
    opening: [
      "在吗？",
      "能帮我个忙吗？"
    ],
    firstChoices: [
      "什么忙？",
      "说吧",
      "我最近也挺忙的"
    ],
    targetRounds: 10,
    endingHints: ["借钱", "拒绝", "帮忙", "疏远"]
  },

  {
    id: "friend_complain_01",
    category: "friend",
    title: "朋友深夜倾诉",
    tags: ["倾诉", "友情", "陪伴"],
    emoji: "😢",
    npc: {
      role: "friend",
      name: "闺蜜",
      age: 25,
      personality: "感性，容易情绪化，需要人陪",
      chatStyle: "话很多，连发好几条，喜欢用表情"
    },
    context: {
      relationship: "关系很好的闺蜜",
      background: "她刚和男朋友分手了，很难过",
      trigger: "深夜12点，她突然发来一堆消息",
      mood: "崩溃，需要人倾听"
    },
    opening: [
      "我们分手了。",
      "我真的好难受。",
      "你现在方便吗？"
    ],
    firstChoices: [
      "怎么了？",
      "别难过",
      "我在，你说"
    ],
    targetRounds: 12,
    endingHints: ["陪伴", "安慰", "疏远", "和解"]
  }
];

// 剧本分类
const CATEGORIES = [
  { id: "family", name: "家庭关系", emoji: "🏠", color: "#FF6B6B" },
  { id: "romance", name: "感情关系", emoji: "💕", color: "#FF8ED4" },
  { id: "work", name: "职场关系", emoji: "💼", color: "#4ECDC4" },
  { id: "friend", name: "朋友关系", emoji: "👥", color: "#95E1D3" }
];

// 根据分类获取剧本
function getScriptsByCategory(category) {
  return SCRIPTS.filter(script => script.category === category);
}

// 根据ID获取剧本
function getScriptById(id) {
  return SCRIPTS.find(script => script.id === id);
}

// 获取推荐剧本（可以根据热度、新增等排序）
function getRecommendedScripts(limit = 3) {
  // 这里简单返回前几个，后续可以根据数据统计优化
  return SCRIPTS.slice(0, limit);
}

module.exports = {
  SCRIPTS,
  CATEGORIES,
  getScriptsByCategory,
  getScriptById,
  getRecommendedScripts
};
