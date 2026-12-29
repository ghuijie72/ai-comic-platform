import { getAiAvailability } from "@/lib/ai";
import { getDatabase } from "@/lib/database";
import { createGeneration, listGenerations } from "@/lib/generations";
import { getProject } from "@/lib/projects";
import { runGenerationTask } from "@/lib/generation-worker";
import type { GenerationKind } from "@/lib/types";

const validKinds: GenerationKind[] = [
  "outline",
  "characters",
  "script",
  "storyboard",
  "image",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET(
  _request: Request,
  context: RouteContext<"/api/projects/[id]/generations">,
) {
  const { id } = await context.params;
  const db = getDatabase();
  if (!getProject(db, id)) {
    return Response.json({ error: "找不到这个漫剧项目。" }, { status: 404 });
  }
  return Response.json(listGenerations(db, id));
}

export async function POST(
  request: Request,
  context: RouteContext<"/api/projects/[id]/generations">,
) {
  const { id } = await context.params;
  const db = getDatabase();
  if (!getProject(db, id)) {
    return Response.json({ error: "找不到这个漫剧项目。" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容必须是有效的 JSON。" }, { status: 400 });
  }
  if (!isRecord(body) || typeof body.kind !== "string" || !validKinds.includes(body.kind as GenerationKind)) {
    return Response.json({ error: "请选择有效的生成类型。" }, { status: 400 });
  }

  const kind = body.kind as GenerationKind;
  const prompt = kind === "image" && typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (kind === "image" && (!prompt || prompt.length > 4_000)) {
    return Response.json({ error: "图片提示词不能为空且不能超过 4,000 个字符。" }, { status: 400 });
  }

  const ai = getAiAvailability();
  const ready = kind === "image" ? ai.imageReady : ai.textReady;
  if (!ready) {
    const required = kind === "image"
      ? "AI_IMAGE_BASE_URL、AI_IMAGE_API_KEY 和 AI_IMAGE_MODEL"
      : "AI_BASE_URL、AI_API_KEY 和 AI_TEXT_MODEL";
    return Response.json(
      { error: `AI 服务尚未配置。请在 web/.env.local 设置 ${required} 后重启服务。` },
      { status: 503 },
    );
  }

  const model = kind === "image" ? ai.imageModel : ai.textModel;
  if (!model) {
    return Response.json({ error: "未配置对应的 AI 模型。" }, { status: 503 });
  }

  const task = db.transaction(() => {
    const activeTask = db
      .prepare(
        `SELECT id FROM generation_tasks
         WHERE project_id = ? AND status IN ('queued', 'running') LIMIT 1`,
      )
      .get(id);
    if (activeTask) return null;

    const created = createGeneration(db, id, kind, model);
    if (kind === "image") {
      db.prepare("UPDATE generation_tasks SET result_json = ? WHERE id = ?").run(
        JSON.stringify({ prompt }),
        created.id,
      );
    }
    return created;
  })();
  if (!task) {
    return Response.json(
      { error: "该项目已有生成任务正在执行，请等待完成后再开始新的任务。" },
      { status: 409 },
    );
  }

  setTimeout(() => {
    void runGenerationTask(task.id).catch((error: unknown) => {
      console.error("Generation worker failed", error);
    });
  }, 0);

  return Response.json(task, { status: 202 });
}
