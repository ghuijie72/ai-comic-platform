"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GenerationKind, GenerationTask, Project, ProjectUpdate } from "@/lib/types";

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

const textSections: { field: "premise" | "visualStyle" | "outline" | "characters" | "script" | "storyboard"; label: string; kind?: GenerationKind; placeholder: string }[] = [
  { field: "premise", label: "故事设定", placeholder: "描述故事发生的世界、核心冲突和主角目标…" },
  { field: "visualStyle", label: "视觉风格", placeholder: "例如：水彩质感、电影光影、暖色调…" },
  { field: "outline", label: "故事大纲", kind: "outline", placeholder: "生成或撰写故事大纲…" },
  { field: "characters", label: "角色设定", kind: "characters", placeholder: "生成或撰写角色外形、性格与目标…" },
  { field: "script", label: "第一集剧本", kind: "script", placeholder: "生成或撰写场景、动作与对白…" },
  { field: "storyboard", label: "分镜脚本", kind: "storyboard", placeholder: "生成或撰写镜头构图、动作与画面提示词…" },
];

const generationLabels: Record<GenerationKind, string> = {
  outline: "故事大纲",
  characters: "角色设定",
  script: "第一集剧本",
  storyboard: "分镜脚本",
  image: "分镜图片",
};

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export default function ProjectEditor({ projectId }: { projectId: string }) {
  const router = useRouter();
  const isDirty = useRef(false);
  const [project, setProject] = useState<Project | null>(null);
  const [draft, setDraft] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<GenerationTask[]>([]);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [imagePrompt, setImagePrompt] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeKind, setActiveKind] = useState<GenerationKind | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const hasActiveTask = tasks.some((task) => task.status === "queued" || task.status === "running");

  const refresh = useCallback(async () => {
    const [projectResponse, taskResponse, statusResponse] = await Promise.all([
      fetch(`/api/projects/${projectId}`),
      fetch(`/api/projects/${projectId}/generations`),
      fetch("/api/status"),
    ]);
    const [nextProject, nextTasks, status] = await Promise.all([
      responseJson<Project>(projectResponse),
      responseJson<GenerationTask[]>(taskResponse),
      responseJson<{ ai: AiStatus }>(statusResponse),
    ]);
    setProject(nextProject);
    setDraft((current) => current && isDirty.current ? current : nextProject);
    setTasks(nextTasks);
    setAi(status.ai);
  }, [projectId]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        await refresh();
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "无法读取项目。");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    if (!hasActiveTask) return;
    const timer = window.setInterval(() => {
      void refresh().catch((refreshError: unknown) => {
        setError(refreshError instanceof Error ? refreshError.message : "无法更新生成任务状态。");
      });
    }, 1800);
    return () => window.clearInterval(timer);
  }, [hasActiveTask, refresh]);

  async function persistDraft(value: Project): Promise<Project> {
    const update: ProjectUpdate = {
      title: value.title,
      genre: value.genre,
      premise: value.premise,
      visualStyle: value.visualStyle,
      outline: value.outline,
      characters: value.characters,
      script: value.script,
      storyboard: value.storyboard,
    };
    return responseJson<Project>(
      await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      }),
    );
  }

  async function saveProject() {
    if (!draft) return;
    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await persistDraft(draft);
      setProject(updated);
      setDraft(updated);
      isDirty.current = false;
      setNotice("已保存到本地数据库。");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败。");
    } finally {
      setIsSaving(false);
    }
  }

  async function generate(kind: GenerationKind) {
    setActiveKind(kind);
    setError("");
    setNotice("");
    try {
      if (isDirty.current && draft) {
        const updated = await persistDraft(draft);
        setProject(updated);
        setDraft(updated);
        isDirty.current = false;
      }
      const task = await responseJson<GenerationTask>(
        await fetch(`/api/projects/${projectId}/generations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, ...(kind === "image" ? { prompt: imagePrompt } : {}) }),
        }),
      );
      setTasks((current) => [task, ...current.filter((item) => item.id !== task.id)]);
      setNotice(`${generationLabels[kind]}任务已创建。生成过程中请保持本地服务运行。`);
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "无法创建生成任务。");
    } finally {
      setActiveKind(null);
    }
  }

  async function removeProject() {
    if (!window.confirm(`确定删除“${project?.title ?? "这个项目"}”及其本地生成图片吗？此操作无法撤销。`)) return;
    setError("");
    try {
      await responseJson<{ deleted: boolean }>(
        await fetch(`/api/projects/${projectId}`, { method: "DELETE" }),
      );
      router.push("/");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除项目失败。");
    }
  }

  function updateDraft(field: keyof ProjectUpdate, value: string) {
    isDirty.current = true;
    setDraft((current) => current ? { ...current, [field]: value } : current);
  }

  if (isLoading) {
    return <main className="project-loading">正在读取项目…</main>;
  }
  if (!project || !draft) {
    return <main className="project-loading"><p role="alert">{error || "找不到这个漫剧项目。"}</p><Link className="button button-quiet" href="/">返回项目列表</Link></main>;
  }

  return (
    <main className="project-workspace">
      <header className="editor-topbar">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">漫</span>
          <span className="brand-name">画境<span>STUDIO</span></span>
        </Link>
        <div className="editor-topbar-actions">
          <span className="editor-storage">保存在本机 · {formatTime(project.updatedAt)}</span>
          <button className="button button-danger" type="button" onClick={() => void removeProject()} disabled={hasActiveTask || activeKind !== null || isSaving}>
            删除项目
          </button>
          <button className="button button-primary" type="button" onClick={saveProject} disabled={isSaving}>
            {isSaving ? "正在保存…" : "保存修改"}
          </button>
        </div>
      </header>

      <div className="editor-content">
        <Link className="back-link" href="/">← 返回创作总览</Link>
        <header className="editor-heading">
          <div>
            <p className="eyebrow"><span className="eyebrow-line" />PROJECT WORKSPACE</p>
            <input className="project-title-input" aria-label="漫剧名称" value={draft.title} maxLength={60} onChange={(event) => updateDraft("title", event.target.value)} />
            <input className="project-genre-input" aria-label="题材类型" value={draft.genre} maxLength={80} onChange={(event) => updateDraft("genre", event.target.value)} />
          </div>
          <div className="ai-connection">
            <span className={`connection-dot ${ai?.textReady ? "is-ready" : ""}`} />
            {ai?.textReady ? `文本模型已配置：${ai.textModel}` : "文本模型未配置"}
            <span className="connection-divider">·</span>
            {ai?.imageReady ? "图片模型已配置" : "图片模型未配置"}
          </div>
        </header>

        {error && <div className="error-banner" role="alert">{error}</div>}
        {notice && <div className="success-banner" role="status">{notice}</div>}

        <div className="editor-layout">
          <section className="editor-main" aria-label="项目创作内容">
            {textSections.map((section) => {
              const { kind } = section;
              return (
                <article className="editor-section" key={section.field}>
                  <div className="editor-section-heading">
                    <label htmlFor={`field-${section.field}`}>{section.label}</label>
                    {kind && (
                      <button className="button button-quiet generate-button" type="button" onClick={() => void generate(kind)} disabled={activeKind !== null || hasActiveTask}>
                        {activeKind === kind ? "创建中…" : `✦ AI 生成${section.label}`}
                      </button>
                    )}
                  </div>
                  <textarea
                    id={`field-${section.field}`}
                    rows={section.field === "premise" || section.field === "visualStyle" ? 3 : 7}
                    value={draft[section.field]}
                    placeholder={section.placeholder}
                    onChange={(event) => updateDraft(section.field, event.target.value)}
                  />
                </article>
              );
            })}
          </section>

          <aside className="editor-aside">
            <section className="aside-card image-card">
              <div className="aside-card-heading"><h2>分镜画面</h2><span>图片生成</span></div>
              {project.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="generated-image" src={project.coverImage} alt={`${project.title} 生成的分镜画面`} referrerPolicy="no-referrer" />
              ) : (
                <div className="image-placeholder"><span>▧</span><strong>还没有生成图片</strong><small>输入画面提示词后创建图片任务</small></div>
              )}
              <label className="form-field image-prompt-field">画面提示词
                <textarea rows={4} maxLength={4000} value={imagePrompt} onChange={(event) => setImagePrompt(event.target.value)} placeholder="描述构图、角色动作、环境和光线…" />
              </label>
              <button className="button button-primary image-generate-button" type="button" onClick={() => void generate("image")} disabled={activeKind !== null || hasActiveTask || !imagePrompt.trim()}>
                {activeKind === "image" ? "正在创建…" : "✦ 生成分镜图片"}
              </button>
            </section>

            <section className="aside-card task-card">
              <div className="aside-card-heading"><h2>生成记录</h2><span>{tasks.length}</span></div>
              {tasks.length ? (
                <ul className="task-list">
                  {tasks.slice(0, 8).map((task) => (
                    <li className="task-item" key={task.id}>
                      <span className={`task-indicator task-${task.status}`} />
                      <div className="task-copy">
                        <strong>{generationLabels[task.kind]}</strong>
                        <small>{task.status === "queued" ? "排队中" : task.status === "running" ? `生成中 ${task.progress}%` : task.status === "succeeded" ? "已完成" : "生成失败"} · {formatTime(task.createdAt)}</small>
                        {task.error && <p className="task-error">{task.error}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="task-empty">创建的 AI 任务及状态会显示在这里。</p>}
            </section>
          </aside>
        </div>
        <footer className="editor-footer">本地单人 MVP · 当前生成任务在本地服务进程内运行，请勿关闭服务。</footer>
      </div>
    </main>
  );
}
