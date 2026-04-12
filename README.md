# 人生随机（life-again）

一款**微信小程序**：随机生成角色底牌与人生状态，用 AI 写叙事与选项；玩家在本地推进回合、必要时回退关键节点，直至抵达结局。

## 功能概览

- **开局角色生成**：出身、家庭、MBTI、天赋、心结（`heart_matter`）等会影响叙事与后续变化
- **回合叙事**：每回合 3 个短选项（≤12 字），也支持用户自由输入（带安全过滤）
- **状态更新**：金钱/健康/情绪/阶段/关系/关键事件等随回合推进演化
- **回退**：对关键节点提供回退入口（首次可免费，后续按档位计费预览）
- **结局总结**：生成结局叙事与 `shareLine`（分享用一句话）

## 目录结构

| 路径 | 作用 |
|------|------|
| `miniprogram/` | 小程序前端（开发者工具里“小程序根目录”选这里） |
| `miniprogram/pages/index/` | 主页面：开局 / 进行中 / 结局、轨迹与回退弹层 |
| `miniprogram/utils/story.js` | **核心引擎**：角色/状态机、云函数调用、历史节点、回退与结局逻辑 |
| `miniprogram/utils/runtime-config.js` | 运行时配置：超时、云函数名等 |
| `miniprogram/utils/story-data.js` | 安全过滤与素材数据（如输入拦截规则） |
| `cloudfunctions/rewriteLifeText/` | 云函数：入参校验、OpenAI 兼容接口请求、JSON 解析/裁剪、短缓存 |
| `tests/` | Node 测试：引擎主链路、云函数返回形状、页面状态逻辑 |

## 工作原理（端到端）

1. 小程序初始化引擎：`createEngine()` 生成角色与初始状态，并创建「开局节点」占位文案。
2. 小程序调用云函数：`wx.cloud.callFunction({ name: "rewriteLifeText", data: { action: "generateStoryTurn", payload } })`  
   - 兼容别名：云函数也接受 `action: "generateRewrite"`
3. 云函数组装 prompt（见 `cloudfunctions/rewriteLifeText/prompt-template.js`），请求上游 LLM，并要求返回**严格 JSON**：
   - **opening**：`{ text, choices: [], state_update: null }`
   - **event**：`{ text, choices: [A,B,C], state_update: {...} }`
   - **ending**：`{ text, shareLine, choices: [], state_update: null }`
4. 小程序引擎解析返回：
   - 成功：写入 `history`，应用 `state_update`，更新阶段/关系/关键事件
   - 失败：统一返回形状，`ok: false` 并带 `errorCode/errorMessage/retryable`，页面进入失败态并提供重试

## 快速开始（微信开发者工具）

1. 导入**项目根目录**（含 `project.config.json` 的目录）
2. 在项目设置里把**小程序根目录**指向 `miniprogram`
3. 开通并绑定云开发环境
4. 上传并部署云函数 `rewriteLifeText`
5. 配置云函数环境变量（见下一节）

提示：修改 `cloudfunctions/rewriteLifeText/` 后，需要**重新上传部署**云函数；仅编译小程序不会同步云端代码。

## 云函数环境变量（rewriteLifeText）

在微信开发者工具 → 云开发 → 云函数 `rewriteLifeText` → 配置环境变量：

| 变量 | 说明 |
|------|------|
| `REWRITE_BASE_URL` | OpenAI 兼容接口地址（可为根地址或完整 `.../v1/chat/completions`） |
| `REWRITE_API_KEY` | Bearer Token |
| `REWRITE_MODEL` | 模型名 |
| `REWRITE_TIMEOUT_MS` | 可选，默认由云函数内置值兜底 |
| `REWRITE_TEMPERATURE` | 可选 |
| `REWRITE_MAX_TOKENS` | 可选 |

如果缺少配置，云函数会返回 `missing_rewrite_config`；小程序侧会提示“AI 服务还没配置好…”而不是假装生成成功。

## 本地测试

```bash
npm test
```

会执行 `tests/run-tests.js` 挂载的用例（不需要启动微信开发者工具）。

## 常见问题（排错）

- **一直提示“AI 服务还没配置好”**：检查云函数 `rewriteLifeText` 是否已部署到当前云环境，并补齐 `REWRITE_BASE_URL / REWRITE_API_KEY / REWRITE_MODEL`
- **生成超时**：当前默认超时为小程序 `30000ms`、云函数上游 `25000ms`，并对超时错误自动重试 1 次。若仍偶发超时，可继续提高小程序侧 `rewriteTimeoutMs` 与云函数 `REWRITE_TIMEOUT_MS`
- **选项文案太长导致 UI 撑开**：引擎与云函数都对选项做了长度约束（目标 ≤12 字），优先从 prompt 侧收紧表达

## 协议与可扩展点

- **Prompt 与 JSON 协议**：`cloudfunctions/rewriteLifeText/prompt-template.js`
- **云函数解析与裁剪**：`cloudfunctions/rewriteLifeText/index.js`
- **引擎对外能力**：`miniprogram/utils/story.js`（开局、推进、回退、结局）

本 README 以“主链路可跑通”为准；更深的叙事策略/数据扩展建议直接从上述三个入口文件开始读。
