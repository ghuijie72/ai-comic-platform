# AI 漫剧生成平台

基于 Next.js App Router 与 TypeScript 的 AI 漫剧创作平台。当前实现为可交互的工作台 UI 原型，尚未接入 AI 模型、数据库或素材存储。

## 开始使用

需要 Node.js 20.9 或更高版本。

```bash
cd web
npm install
npm run dev
```

在浏览器打开 [http://localhost:3000](http://localhost:3000)。

当前的示例项目和新建草稿都仅保存在页面内存中，刷新后会清空；界面不会伪装成已完成 AI 生成。

## 项目结构

```text
.
├── docs/
│   └── AI漫剧生成平台-技术选型.md
└── web/
    ├── src/app/       # Next.js 页面、布局与样式
    └── package.json
```

## 技术选型

目标方案与 SQLite 适用边界见[技术选型评审稿](./docs/AI漫剧生成平台-技术选型.md)。应用代码目前位于 `web/`，采用 Next.js App Router、React、TypeScript 与 Tailwind CSS。
