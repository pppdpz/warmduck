# 🦆 WarmDuck（暖鸭）

> **Speak Warm, Score High.**  
> 一个简约暖色、免登录开练的雅思 AI 伴学 Web 应用——允许中英夹杂说出你的想法，3 秒诊断评分并逐句爆改成 Band 6.5 / 7.5+ 地道表达，一键沉淀为个人记忆闪卡与打卡战报。

## ✨ 核心功能

- **零门槛免登录开练**：内置当季高频雅思口语 Part 1 / Part 2 真题，也支持自定义题目；支持浏览器语音输入与中英混输。
- **3 种 AI 伴学人设**：☕ 温柔学姐 / 🔥 毒舌搭子 / 🎩 严谨考官，拒绝冷冰冰的报错。
- **双档逐句爆改 + 高亮短语**：按官方四维（词汇 / 语法 / 连贯 / 地道度）给出预估分，生成 Band 6.5 稳妥版与 Band 7.5+ Native 版，支持英音朗读跟读。
- **专属翻转闪卡本**：将高分替换词一键收入 `localStorage` 本地闪卡库，支持 3D 翻转复习与掌握状态标记。
- **一键导出打卡战报图**：生成暖色系高清 PNG 战报图，适配小红书 / 即刻 / 朋友圈打卡。

## 🚀 本地运行

1. 安装依赖：
```bash
npm install
```

2. 配置 `.env.local`（参考 `.env.example`）：
```env
LLM_BASE_URL=https://your-openai-compatible-provider.com/v1
LLM_API_KEY=your_api_key_here
LLM_MODEL=your-chat-model-id
```

3. 启动开发服务器：
```bash
npm run dev
```
打开 `http://localhost:3000` 即可体验。

## ☁️ 部署到 Vercel

1. 将本目录推送到你的 GitHub 仓库（`.env.local` 已在 `.gitignore` 中忽略，不会泄露 Key）。
2. 在 [Vercel](https://vercel.com) 导入该仓库，在 **Environment Variables** 中添加 `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`。
3. 点击 Deploy，绑定自定义域名即可分享给朋友或写入简历。
