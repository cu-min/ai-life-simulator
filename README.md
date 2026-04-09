# 人生随机

微信小程序原型，当前只保留一条真实运行链路：

- 小程序页面：`miniprogram/pages/index/`
- 主引擎入口：`miniprogram/utils/story-engine.js`
- 实际实现：`miniprogram/utils/story-engine-vnext.js`
- 云函数：`cloudfunctions/rewriteLifeText/`

## 当前架构

1. 小程序首页创建一段人生
2. `story-engine` 在本地推进状态、回退、结局进度
3. 小程序通过 `wx.cloud.callFunction` 调用 `rewriteLifeText`
4. 云函数转发到 OpenAI-compatible 接口
5. 云函数返回统一结构：

```json
{
  "ok": true,
  "text": "...",
  "choices": ["...", "...", "..."],
  "state_update": {},
  "shareLine": "..."
}
```

失败时会返回同样的结构，但 `ok` 为 `false`，并携带：

- `errorCode`
- `errorMessage`
- `retryable`

小程序端不会再把 `"AI 文案生成中，请稍候"` 当作成功结果展示。

## 这次修复了什么

- 去掉旧的 rewrite 层主链路，避免两套 AI 接法并存
- 小程序与云函数统一使用 `generateStoryTurn`
- 云函数兼容旧动作名 `generateRewrite`，避免部署前后短暂错位
- 云函数不再在失败时返回占位文案伪装成功
- 页面新增明确失败提示和重试入口
- 云函数默认超时改为 `12000ms`
- 小程序默认超时改为 `15000ms`

## 云函数环境变量

请在微信开发者工具里为 `rewriteLifeText` 配置：

- `REWRITE_BASE_URL`
  - 填当前云环境可稳定访问的 OpenAI-compatible 中转地址
  - 建议直接写完整接口地址，例如：
  - `https://your-compatible-host/v1/chat/completions`
- `REWRITE_API_KEY`
- `REWRITE_MODEL`
- `REWRITE_TIMEOUT_MS`
  - 可选，默认 `12000`
- `REWRITE_TEMPERATURE`
  - 可选，默认 `0.55`
- `REWRITE_MAX_TOKENS`
  - 可选，默认 `220`

如果你继续把上游配成 `https://api.openai.com/`，但当前云环境访问不稳定，页面仍会进入明确失败态并提示重试，而不是一直停在占位文案。

## 本地测试

```bash
npm test
```

覆盖内容：

- 主引擎成功链路
- 云函数协议与失败码
- 页面失败态和重试态

## 开发提示

- 微信开发者工具导入项目根目录：`S:\project\life-again`
- 小程序根目录选择：`miniprogram`
- 修改云函数后，需要单独重新上传/部署 `rewriteLifeText`
- 只重新编译小程序，不会更新云函数代码

## 目录说明

- `miniprogram/pages/index/`：首页与交互
- `miniprogram/utils/story-engine.js`：唯一对外入口
- `miniprogram/utils/story-engine-vnext.js`：当前真实运行实现
- `cloudfunctions/rewriteLifeText/`：AI 云函数
- `tests/`：当前保留链路的测试
