# AI 漫剧生成平台

基于 Next.js App Router、TypeScript 和 SQLite 的单人本地创作 MVP。

## 开始使用

需要 Node.js 20.9 或更高版本。

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

在浏览器打开 [http://localhost:3000](http://localhost:3000)。项目可在未配置 AI 时创建、编辑和保存在本机；配置 `.env.local` 后可使用文本生成和图片生成。

## AI 配置

编辑 `web/.env.local`：

```dotenv
AI_BASE_URL=https://api.example.com/v1
AI_API_KEY=your_api_key
AI_TEXT_MODEL=your_text_model

AI_IMAGE_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
AI_IMAGE_API_KEY=your_ark_api_key
AI_IMAGE_MODEL=your_ark_image_model_or_endpoint_id
```

文本服务（例如 DeepSeek）与图片服务（豆包/火山方舟）分别配置。文本接口使用 `/chat/completions`；图片接口使用火山方舟 `/api/v3/images/generations`，图片模型需填写方舟控制台提供的模型或接入点 ID。密钥只在服务端使用。更改 `.env.local` 后重启 Next.js。

## 当前能力与边界

- 支持创建、搜索、编辑和删除漫剧项目，保存故事设定、大纲、角色、剧本和分镜。
- 支持创建 AI 文本/图片生成任务、查看状态和错误；生成图片保存在本地或使用供应商返回的 HTTPS URL。
- SQLite 默认保存在 `web/data/comic-studio.sqlite`，图片文件保存在旁边的 `assets/` 目录。可用 `COMIC_DATABASE_PATH` 指定数据库文件。
- 任务由本地 Next.js Node.js 进程执行，不是持久化队列。关闭或重启服务会将未完成任务标记为失败；需要保持开发服务运行直到任务结束。
- 首期不包含账户认证、多人协作、配音、视频合成、云端存储或生产级任务调度。请仅在受信任的本机环境使用，不要将未加认证的服务暴露到公网或共享网络。

## 检查

在 `web/` 目录运行：

```bash
npm test
npm run lint
npm run build
```

## 项目结构

```text
.
├── docs/
│   └── AI漫剧生成平台-技术选型.md
└── web/
    ├── src/app/       # 工作台、项目编辑页和 API
    ├── src/lib/       # SQLite、AI 适配与生成任务
    └── data/          # 运行时数据库与本地素材（不提交）
```

完整方案与后续扩展建议见[技术选型评审稿](./docs/AI漫剧生成平台-技术选型.md)。
