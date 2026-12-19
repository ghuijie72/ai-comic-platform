"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { Project } from "@/lib/types";

type AiStatus = {
  textReady: boolean;
  imageReady: boolean;
  textModel: string | null;
  imageModel: string | null;
};

async function responseJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? "请求失败，请稍后重试。");
  return body;
}

function formatUpdatedAt(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

const themes = ["violet", "amber", "blue", "mint"] as const;

export default function Home() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [query, setQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const [projectResponse, statusResponse] = await Promise.all([
          fetch("/api/projects", { signal: controller.signal }),
          fetch("/api/status", { signal: controller.signal }),
        ]);
        const [projectList, status] = await Promise.all([
          responseJson<Project[]>(projectResponse),
          responseJson<{ ai: AiStatus }>(statusResponse),
        ]);
        setProjects(projectList);
        setAi(status.ai);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error ? loadError.message : "无法读取项目数据。");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  const visibleProjects = projects.filter((project) =>
    `${project.title} ${project.genre}`.toLowerCase().includes(query.toLowerCase()),
  );
  const textReady = ai?.textReady ?? false;
  const imageReady = ai?.imageReady ?? false;

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");
    setIsCreating(true);
    const formData = new FormData(event.currentTarget);
    const payload = {
      title: String(formData.get("title") ?? "").trim(),
      genre: String(formData.get("genre") ?? "").trim(),
      premise: String(formData.get("premise") ?? "").trim(),
      visualStyle: String(formData.get("visualStyle") ?? "").trim(),
    };

    try {
      const project = await responseJson<Project>(
        await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      setProjects((current) => [project, ...current]);
      setIsDialogOpen(false);
      router.push(`/projects/${project.id}`);
    } catch (createError) {
      setCreateError(createError instanceof Error ? createError.message : "创建项目失败。");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="画境创作台首页">
          <span className="brand-mark" aria-hidden="true">漫</span>
          <span className="brand-name">画境<span>STUDIO</span></span>
        </Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">G</span>
          <span className="workspace-copy"><strong>个人工作室</strong><small>本地创作空间</small></span>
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
            <p>{textReady ? `文本模型：${ai?.textModel}` : "文本模型未配置；可先创建和编辑项目。"}</p>
            <span className={`connection-state ${textReady ? "connection-ready" : ""}`}>
              <i />{textReady ? "已连接" : "等待配置"}
            </span>
          </div>
          <div className="profile-button">
            <span className="profile-avatar">G</span>
            <span className="profile-copy"><strong>创作者</strong><small>单人 MVP</small></span>
          </div>
        </div>
      </aside>

      <section className="main-panel" id="home">
        <header className="topbar">
          <div className="breadcrumb">工作室 <span>/</span> 创作总览</div>
          <div className="topbar-actions">
            <span className="prototype-badge"><i />SQLite 本地保存</span>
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
              <span className="stat-note">SQLite 持久化</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon peach" aria-hidden="true">▦</span>
              <div><span className="stat-label">已有剧本</span><strong>{String(projects.filter((project) => project.script).length).padStart(2, "0")}<small> 部</small></strong></div>
              <span className="stat-note">可继续编辑</span>
            </article>
            <article className="stat-card status-stat">
              <span className="stat-icon green" aria-hidden="true">✳</span>
              <div><span className="stat-label">AI 生成服务</span><strong className={textReady ? "connected-value" : "waiting-value"}>{textReady ? "已配置" : "待配置"}</strong></div>
              <span className="stat-note">{imageReady ? "文本与图片可用" : "按需配置模型"}</span>
            </article>
          </section>

          {error && <div className="error-banner" role="alert">{error}</div>}

          <section className="section-block" id="projects">
            <div className="section-heading">
              <div>
                <div className="title-with-count"><h2>我的创作</h2><span className="count-badge">{projects.length}</span></div>
                <p>项目会保存在本机 SQLite 数据库中。</p>
              </div>
              <div className="project-tools">
                <label className="search-box">
                  <span aria-hidden="true">⌕</span>
                  <input aria-label="搜索漫剧" placeholder="搜索漫剧" value={query} onChange={(event) => setQuery(event.target.value)} />
                </label>
                <button className="button button-quiet" type="button" onClick={() => setIsDialogOpen(true)}>＋ 新建项目</button>
              </div>
            </div>

            {isLoading ? (
              <div className="empty-state"><strong>正在读取项目…</strong></div>
            ) : visibleProjects.length > 0 ? (
              <div className="project-grid">
                {visibleProjects.map((project, index) => {
                  const theme = themes[index % themes.length];
                  const hasContent = Boolean(project.outline || project.script || project.storyboard);
                  return (
                    <Link className="project-card" href={`/projects/${project.id}`} key={project.id}>
                      <div className={`project-art art-${theme}`}>
                        {project.coverImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="project-cover" src={project.coverImage} alt={`${project.title} 封面`} />
                        ) : (
                          <>
                            <div className="art-grain" />
                            <div className="art-orbit orbit-one" />
                            <div className="art-orbit orbit-two" />
                            <div className="art-subject"><span className="subject-halo" /><span className="subject-head" /><span className="subject-body" /></div>
                          </>
                        )}
                        <span className="art-caption">COMIC PROJECT</span>
                        <span className="art-number">{String(index + 1).padStart(2, "0")}</span>
                      </div>
                      <div className="project-card-body">
                        <div className="project-title-line">
                          <div><h3>{project.title}</h3><span className="project-genre">{project.genre}</span></div>
                          <span className="more-button" aria-hidden="true">↗</span>
                        </div>
                        <div className="project-meta"><span>{project.script ? "剧本已创建" : "尚无剧本"}</span><span className="meta-separator">·</span><span>更新于 {formatUpdatedAt(project.updatedAt)}</span></div>
                        <div className="project-card-footer">
                          <span className={`status-pill status-${theme}`}><i />{hasContent ? "创作中" : "草稿"}</span>
                          <span className="card-arrow" aria-hidden="true">打开项目</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
                <button className="new-project-card" type="button" onClick={() => setIsDialogOpen(true)}>
                  <span className="new-project-icon">＋</span><strong>开始一个新故事</strong><span>让灵感有一个开始</span>
                </button>
              </div>
            ) : (
              <div className="empty-state">
                <span aria-hidden="true">{query ? "⌕" : "✦"}</span>
                <strong>{query ? "没有找到匹配的漫剧" : "还没有漫剧项目"}</strong>
                <p>{query ? "试试其他关键词，或新建一个项目。" : "创建项目后，可编辑设定并生成大纲、角色和分镜。"}</p>
                {query ? (
                  <button className="button button-quiet" type="button" onClick={() => setQuery("")}>清除搜索</button>
                ) : (
                  <button className="button button-primary" type="button" onClick={() => setIsDialogOpen(true)}>新建第一个项目</button>
                )}
              </div>
            )}
          </section>

          <section className="section-block workflow-section" id="workflow">
            <div className="section-heading workflow-heading">
              <div><div className="title-with-count"><h2>从灵感到分镜</h2><span className="workflow-tag">当前可用</span></div><p>先完成文本创作和单张图片生成，后续阶段再扩展成片导出。</p></div>
              <span className="workflow-aside">YOUR STORY, FRAME BY FRAME <span aria-hidden="true">↗</span></span>
            </div>
            <div className="workflow-grid">
              {[
                ["01", "灵感设定", "项目设定与视觉风格"],
                ["02", "故事大纲", "AI 生成，可手动修改"],
                ["03", "剧本分镜", "生成并持续编辑"],
                ["04", "画面生成", "单张分镜图片"],
              ].map(([number, title, detail], index) => (
                <article className="workflow-step" key={number}>
                  <span className="step-number">{number}</span><div className="step-copy"><strong>{title}</strong><span>{detail}</span></div>
                  {index < 3 && <span className="step-arrow" aria-hidden="true">→</span>}
                </article>
              ))}
            </div>
          </section>

          <section className="service-note" id="assets">
            <span className="service-note-icon" aria-hidden="true">✦</span>
            <div><strong>首期能力边界</strong><p>已支持本地项目保存、AI 文本生成及单张分镜图生成。账户协作、配音、视频合成与云端部署暂未包含。</p></div>
            <span className="service-note-label">MVP · PHASE 01</span>
          </section>
          <footer className="page-footer"><span>画境 STUDIO</span><span>让每个故事，都有自己的画面。</span><span>本地单人创作</span></footer>
        </div>
      </section>

      {isDialogOpen && (
        <div className="dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isCreating) setIsDialogOpen(false);
        }}>
          <section className="project-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            <div className="dialog-header">
              <div><span className="dialog-kicker">NEW STORY · 01</span><h2 id="dialog-title">给故事一个名字</h2><p>设定会保存到本地数据库，之后可随时修改。</p></div>
              <button className="dialog-close" type="button" aria-label="关闭" onClick={() => setIsDialogOpen(false)} disabled={isCreating}>×</button>
            </div>
            <form onSubmit={createProject}>
              <label className="form-field">漫剧名称<input autoFocus maxLength={60} name="title" placeholder="例如：月光邮局" required /></label>
              <label className="form-field">题材类型
                <select name="genre" defaultValue="奇幻 · 冒险"><option>奇幻 · 冒险</option><option>都市 · 治愈</option><option>科幻 · 悬疑</option><option>古风 · 言情</option><option>其他</option></select>
              </label>
              <label className="form-field">故事灵感（可选）<textarea name="premise" maxLength={15000} rows={3} placeholder="用几句话描述故事的核心设定…" /></label>
              <label className="form-field">画面风格（可选）<input name="visualStyle" maxLength={2000} placeholder="例如：水彩质感、电影光影" /></label>
              {createError && <p className="form-error" role="alert">{createError}</p>}
              <div className="dialog-footnote"><span>✦</span> 项目数据保存在本机，不会自动上传。</div>
              <div className="dialog-actions">
                <button className="button button-quiet" type="button" onClick={() => setIsDialogOpen(false)} disabled={isCreating}>取消</button>
                <button className="button button-primary" type="submit" disabled={isCreating}>{isCreating ? "正在创建…" : "创建并开始"} <span aria-hidden="true">↗</span></button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
