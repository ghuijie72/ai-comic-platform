"use client";

import { useState, type FormEvent } from "react";

type Project = {
  id: number;
  title: string;
  genre: string;
  episodes: number;
  updated: string;
  status: string;
  theme: "violet" | "amber" | "blue" | "mint";
  isSample: boolean;
};

const initialProjects: Project[] = [
  {
    id: 1,
    title: "雾山来信",
    genre: "奇幻 · 悬疑",
    episodes: 12,
    updated: "今天 14:32",
    status: "分镜待审核",
    theme: "violet",
    isSample: true,
  },
  {
    id: 2,
    title: "便利店夜话",
    genre: "都市 · 治愈",
    episodes: 6,
    updated: "昨天 20:16",
    status: "创作中",
    theme: "amber",
    isSample: true,
  },
  {
    id: 3,
    title: "第七码头",
    genre: "科幻 · 冒险",
    episodes: 8,
    updated: "12 月 3 日",
    status: "草稿",
    theme: "blue",
    isSample: true,
  },
];

const workflow = [
  { number: "01", title: "灵感设定", detail: "题材、世界观与角色" },
  { number: "02", title: "剧本分镜", detail: "大纲、对白与镜头" },
  { number: "03", title: "画面生成", detail: "角色一致的漫画画面" },
  { number: "04", title: "成片导出", detail: "配音、字幕与视频" },
];

const sampleCaptions: Record<number, string> = {
  1: "THE LETTER",
  2: "AFTER HOURS",
  3: "SEVENTH PORT",
};

export default function Home() {
  const [projects, setProjects] = useState(initialProjects);
  const [query, setQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const visibleProjects = projects.filter((project) =>
    `${project.title} ${project.genre}`.toLowerCase().includes(query.toLowerCase()),
  );

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const rawTitle = formData.get("title");
    const genre = String(formData.get("genre"));

    if (typeof rawTitle !== "string") return;
    const title = rawTitle.trim();
    if (!title) return;

    setProjects((current) => [
      {
        id: Date.now(),
        title,
        genre,
        episodes: 0,
        updated: "刚刚",
        status: "新建草稿",
        theme: "mint",
        isSample: false,
      },
      ...current,
    ]);
    setQuery("");
    setIsDialogOpen(false);
    setNotice("已添加本地草稿；当前为原型数据，刷新页面后不会保留。");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#home" aria-label="画境创作台首页">
          <span className="brand-mark" aria-hidden="true">漫</span>
          <span className="brand-name">画境<span>STUDIO</span></span>
        </a>

        <div className="workspace-switcher">
          <span className="workspace-avatar">G</span>
          <span className="workspace-copy"><strong>个人工作室</strong><small>创作者空间</small></span>
          <span className="chevron" aria-hidden="true">⌄</span>
        </div>

        <nav className="main-nav" aria-label="主导航">
          <a className="nav-link active" href="#home"><span>◫</span>创作总览</a>
          <a className="nav-link" href="#projects"><span>▤</span>我的漫剧</a>
          <a className="nav-link" href="#workflow"><span>✳</span>创作流程</a>
          <a className="nav-link" href="#assets"><span>▧</span>素材空间</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <span className="plan-icon" aria-hidden="true">✦</span>
            <strong>AI 创作引擎</strong>
            <p>AI 服务尚未连接，当前展示的是交互原型。</p>
            <span className="connection-state"><i />等待配置</span>
          </div>
          <button className="profile-button" type="button">
            <span className="profile-avatar">G</span>
            <span className="profile-copy"><strong>创作者</strong><small>个人账户</small></span>
            <span className="chevron" aria-hidden="true">···</span>
          </button>
        </div>
      </aside>

      <section className="main-panel" id="home">
        <header className="topbar">
          <div className="breadcrumb">工作室 <span>/</span> 创作总览</div>
          <div className="topbar-actions">
            <span className="prototype-badge"><i />原型预览</span>
            <button className="icon-button" type="button" aria-label="通知">♧<span className="notification-dot" /></button>
            <span className="top-avatar">G</span>
          </div>
        </header>

        <div className="dashboard-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" />AI COMIC CREATION STUDIO</p>
              <h1>把脑海里的故事，<em>画出来。</em></h1>
              <p className="welcome-subtitle">从一个灵感开始，创作属于你的下一部漫剧。</p>
            </div>
            <button className="button button-primary" type="button" onClick={() => setIsDialogOpen(true)}>
              <span aria-hidden="true">＋</span> 新建漫剧
            </button>
          </section>

          <section className="stats-row" aria-label="创作概览">
            <article className="stat-card">
              <span className="stat-icon purple" aria-hidden="true">▤</span>
              <div><span className="stat-label">我的漫剧</span><strong>{String(projects.length).padStart(2, "0")}<small> 部</small></strong></div>
              <span className="stat-note">含示例项目</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon peach" aria-hidden="true">▦</span>
              <div><span className="stat-label">已规划分集</span><strong>{String(projects.reduce((sum, project) => sum + project.episodes, 0)).padStart(2, "0")}<small> 集</small></strong></div>
              <span className="stat-note">原型演示数据</span>
            </article>
            <article className="stat-card status-stat">
              <span className="stat-icon green" aria-hidden="true">✳</span>
              <div><span className="stat-label">AI 生成服务</span><strong className="waiting-value">待接入</strong></div>
              <span className="stat-note">配置模型后启用</span>
            </article>
          </section>

          {notice && (
            <div className="prototype-notice" role="status">
              <span aria-hidden="true">ⓘ</span>{notice}
              <button type="button" aria-label="关闭提示" onClick={() => setNotice("")}>×</button>
            </div>
          )}

          <section className="section-block" id="projects">
            <div className="section-heading">
              <div>
                <div className="title-with-count"><h2>最近的创作</h2><span className="count-badge">{projects.length}</span></div>
                <p>继续你的故事，或开启一个新的灵感。</p>
              </div>
              <div className="project-tools">
                <label className="search-box">
                  <span aria-hidden="true">⌕</span>
                  <input
                    aria-label="搜索漫剧"
                    placeholder="搜索漫剧"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
                <button className="button button-quiet" type="button" onClick={() => setIsDialogOpen(true)}>＋ 新建项目</button>
              </div>
            </div>

            {visibleProjects.length > 0 ? (
              <div className="project-grid">
                {visibleProjects.map((project, index) => (
                  <article className="project-card" key={project.id}>
                    <div className={`project-art art-${project.theme}`}>
                      <div className="art-grain" />
                      {project.isSample && <span className="sample-label">示例</span>}
                      <div className="art-orbit orbit-one" />
                      <div className="art-orbit orbit-two" />
                      <div className="art-subject">
                        <span className="subject-halo" />
                        <span className="subject-head" />
                        <span className="subject-body" />
                      </div>
                      <span className="art-caption">{project.isSample ? sampleCaptions[project.id] : "NEW STORY"}</span>
                      <span className="art-number">0{index + 1}</span>
                    </div>
                    <div className="project-card-body">
                      <div className="project-title-line">
                        <div><h3>{project.title}</h3><span className="project-genre">{project.genre}</span></div>
                        <button className="more-button" type="button" aria-label={`更多：${project.title}`}>···</button>
                      </div>
                      <div className="project-meta">
                        <span>{project.episodes ? `${project.episodes} 集` : "尚无分集"}</span>
                        <span className="meta-separator">·</span>
                        <span>{project.updated}</span>
                      </div>
                      <div className="project-card-footer">
                        <span className={`status-pill status-${project.theme}`}><i />{project.status}</span>
                        <span className="card-arrow" aria-hidden="true">↗</span>
                      </div>
                    </div>
                  </article>
                ))}
                <button className="new-project-card" type="button" onClick={() => setIsDialogOpen(true)}>
                  <span className="new-project-icon">＋</span>
                  <strong>开始一个新故事</strong>
                  <span>让灵感有一个开始</span>
                </button>
              </div>
            ) : (
              <div className="empty-state">
                <span aria-hidden="true">⌕</span>
                <strong>没有找到匹配的漫剧</strong>
                <p>试试其他关键词，或新建一个项目。</p>
                <button className="button button-quiet" type="button" onClick={() => setQuery("")}>清除搜索</button>
              </div>
            )}
          </section>

          <section className="section-block workflow-section" id="workflow">
            <div className="section-heading workflow-heading">
              <div>
                <div className="title-with-count"><h2>从灵感到成片</h2><span className="workflow-tag">创作流程预览</span></div>
                <p>四个步骤，搭建一部漫剧的完整创作链路。</p>
              </div>
              <span className="workflow-aside">YOUR STORY, FRAME BY FRAME <span aria-hidden="true">↗</span></span>
            </div>
            <div className="workflow-grid">
              {workflow.map((step, index) => (
                <article className="workflow-step" key={step.number}>
                  <span className="step-number">{step.number}</span>
                  <div className="step-copy"><strong>{step.title}</strong><span>{step.detail}</span></div>
                  {index < workflow.length - 1 && <span className="step-arrow" aria-hidden="true">→</span>}
                </article>
              ))}
            </div>
          </section>

          <section className="service-note" id="assets">
            <span className="service-note-icon" aria-hidden="true">✦</span>
            <div><strong>创作底座正在搭建中</strong><p>当前版本仅包含工作台 UI 原型。AI 模型、SQLite 持久化、素材存储和生成任务将在后续阶段接入。</p></div>
            <span className="service-note-label">MVP · PHASE 01</span>
          </section>

          <footer className="page-footer"><span>画境 STUDIO</span><span>让每个故事，都有自己的画面。</span><span>技术方案评审中</span></footer>
        </div>
      </section>

      {isDialogOpen && (
        <div className="dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsDialogOpen(false);
        }}>
          <section className="project-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <div className="dialog-header">
              <div><span className="dialog-kicker">NEW STORY · 01</span><h2 id="dialog-title">给故事一个名字</h2><p>先从基础设定开始，细节之后还可以继续完善。</p></div>
              <button className="dialog-close" type="button" aria-label="关闭" onClick={() => setIsDialogOpen(false)}>×</button>
            </div>
            <form onSubmit={createProject}>
              <label className="form-field">漫剧名称<input autoFocus maxLength={60} name="title" placeholder="例如：月光邮局" required /></label>
              <label className="form-field">题材类型
                <select name="genre" defaultValue="奇幻 · 冒险">
                  <option>奇幻 · 冒险</option><option>都市 · 治愈</option><option>科幻 · 悬疑</option><option>古风 · 言情</option><option>其他</option>
                </select>
              </label>
              <div className="dialog-footnote"><span>✦</span> 新建内容暂存在当前页面，不会写入数据库。</div>
              <div className="dialog-actions">
                <button className="button button-quiet" type="button" onClick={() => setIsDialogOpen(false)}>取消</button>
                <button className="button button-primary" type="submit">创建草稿 <span aria-hidden="true">↗</span></button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
