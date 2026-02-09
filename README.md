# Bliss Diary — 幸福日记

用一段不超过 5 分钟的语音，梳理一天的经历与感受，并整理成高效能与幸福感的日记。

## 功能概览

- **首次使用**：输入你的昵称，选择小怪兽的颜色。
- **语音录入**：点击 🎤 开始录音（支持浏览器语音识别转文字，最多 5 分钟）。
- **今日复盘**：自动整理为「今日关键事件」「情绪能量站」「高光 / 感恩 / 认知升级」「明日 1% 改进」。
- **情绪文案**：根据内容匹配温暖、鼓励性的情绪安抚与重构（积极心理学视角）。
- **历史日记**：按日期查看、按关键词 / 情绪 / 日期范围筛选，支持编辑与删除。
- **周复盘 / 月复盘**：查看一段时间内的高光、感恩与情绪分布。

## 本地运行

直接用浏览器打开 `index.html` 即可，无需服务器。数据保存在本机 `localStorage`。

若通过「打开文件」方式使用，部分浏览器可能限制麦克风或语音识别，建议用本地静态服务器：

```bash
# 若已安装 Python 3
python -m http.server 8080

# 或 Node.js
npx serve .
```

然后访问 `http://localhost:8080`（或终端提示的地址）。

## 接入真实 AI（可选）

当前复盘逻辑在 `ai-processor.js` 中为**本地规则 + 模板**实现。若希望用大模型做「深度聆听与整理」「情绪重构」等，可：

1. 在 `ai-processor.js` 的 `processVoiceToRecap` 中，将 `rawText` 和 `userName` 发给你的 API（如 OpenAI）。
2. 让 API 按你需要的结构返回：`keyEvents`、`emotionLabels`、`emotionReframe`、`highlights`、`gratitude`、`learning`、`tomorrowAction`。
3. 保持返回格式与现有 `RecapResult` 一致，即可无缝替换，无需改 `app.js`。

## 文件说明

- `index.html` — 页面结构（onboarding、主界面、历史/周月复盘/详情/设置弹层）
- `styles.css` — 温暖简洁的 UI 与动画
- `app.js` — 流程与交互：录音、存储、CRUD、周/月复盘、小怪兽
- `ai-processor.js` — 语音文本处理与复盘生成（可替换为真实 AI）

## 技术说明

- 语音转文字依赖浏览器 **Web Speech API**（如 Chrome/Edge 的语音识别），不支持时会提示手动输入文字。
- 录音使用 **MediaRecorder**，便于后续扩展为「上传音频到服务端转写」。
- 数据仅存于本机，不涉及后端与账号系统。

祝你记录顺利，每天进步 1%。🧸💖
