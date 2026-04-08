# 人生随机

微信小程序 MVP 原型，包含：

- 极简首页、开局独白、主循环、结局页
- `StorySeed / StoryState / IntentParseResult / StoryNode / RollbackEntry / EndingSummary`
- 半生成式人生引擎
- 双层文本架构：`local_only` / `ai_rewrite`
- 自由输入意图解析
- 首次回退免费、后续阶梯付费占位
- 本地 Node 测试

## 本地验证

```bash
npm test
```

测试会覆盖：

- 本地状态机逻辑不回归
- `local_only` 模式保持原样
- `ai_rewrite` 失败时自动回退到本地文案
- 改写层不会丢失结构字段

## 改写模式

项目现在支持两种文本模式：

- `local_only`
  - 只使用 `story-engine.js` 的本地文案
- `ai_rewrite`
  - 先由本地引擎推进状态和节点
  - 再由 AI rewrite 层只改写展示文本
  - AI 不参与状态更新、结局判断、回退快照

小程序首页可以直接切换模式。

## Provider 配置

运行时配置定义在：

- `miniprogram/utils/runtime-config.js`

当前内置 provider：

- `mock`
  - 本地可用，便于开发和联调
- `cloud_proxy`
  - 通过微信云函数转发到真实模型
  - 小程序端不暴露 API key
  - 未配置云函数环境变量时会自动 fallback
- `fallback`
  - 永远返回本地原文案

AI provider 抽象位于：

- `miniprogram/utils/ai-providers.js`

统一改写流程位于：

- `miniprogram/utils/rewrite-service.js`

rewrite 输入输出 schema 位于：

- `miniprogram/utils/rewrite-schema.js`

云函数入口位于：

- `cloudfunctions/rewriteLifeText/index.js`

云端 prompt 模板位于：

- `cloudfunctions/rewriteLifeText/prompt-template.js`

## 真模型最小接入

当前默认 provider 已切到 `cloud_proxy`。

真实链路是：

1. 小程序端进入 `ai_rewrite`
2. `rewrite-service` 构造 opening / event / ending rewrite 请求
3. `cloud_proxy` provider 通过 `wx.cloud.callFunction` 调用 `rewriteLifeText`
4. 云函数读取环境变量
5. 云函数把请求转发到 OpenAI-compatible 接口
6. 云函数只返回：
   - `text`
   - `shareLine`
7. 小程序端再次做 schema 校验
8. 失败则自动回退本地文案

注意：

- AI 不接管状态
- AI 不生成选项
- AI 不改年龄、金钱、结局进度、回退快照
- AI 只改写展示文本

## 云函数配置

在微信开发者工具中部署云函数 `rewriteLifeText` 后，给云函数环境变量配置：

- `REWRITE_BASE_URL`
  - 例如 OpenAI-compatible `chat/completions` 地址
- `REWRITE_API_KEY`
  - 模型服务密钥
- `REWRITE_MODEL`
  - 要调用的模型名
- `REWRITE_TIMEOUT_MS`
  - 可选，默认 `12000`
- `REWRITE_TEMPERATURE`
  - 可选，默认 `0.8`
- `REWRITE_MAX_TOKENS`
  - 可选，默认 `320`

建议：

- 把 `REWRITE_BASE_URL` 配成完整的 `https` 地址
- 使用偏稳、偏小的模型先验证改写质量
- 不要让模型返回长文，只做克制改写

## 本地测试方式

不连真实模型时：

- `provider = mock`
  - 走本地 mock 改写
- `provider = cloud_proxy`
  - 如果云函数未配置，会自动 fallback

运行：

```bash
npm test
```

## Fallback 验证

如果你想验证 AI 失败回退：

1. 将模式切到 `ai_rewrite`
2. 确保 provider 是 `cloud_proxy`
3. 重新进入一段人生
4. 如果云函数没配环境变量，页面会继续正常显示本地文案
5. 如果上游超时或报错，也会继续显示本地文案
6. 终端测试里能看到 fallback 日志输出

当前 fallback 行为：

- health check 失败 -> 回退本地
- generateRewrite 超时 -> 回退本地
- generateRewrite 报错 -> 回退本地
- AI 返回空文本或异常系统腔 -> 回退本地

## 打开方式

1. 用微信开发者工具导入项目根目录 `S:\project\life-again`
2. 小程序根目录选择 `miniprogram`
3. 使用测试号或游客模式预览

## 目录

- `miniprogram/pages/index/`：主页面与交互
- `miniprogram/utils/story-data.js`：开局种子、事件池、安全词规则
- `miniprogram/utils/story-engine.js`：状态机、叙事生成、回退与结局逻辑
- `miniprogram/utils/rewrite-schema.js`：rewrite 输入输出约束
- `miniprogram/utils/ai-providers.js`：provider 抽象与 mock/cloud/fallback 实现
- `miniprogram/utils/rewrite-service.js`：模式切换、AI 改写、fallback
- `cloudfunctions/rewriteLifeText/`：真实模型云端转发
- `tests/story-engine.test.js`：核心状态机测试
- `tests/rewrite-service.test.js`：改写层与 fallback 测试
