import { getDatabase } from "@/lib/database";
import { createProject, listProjects } from "@/lib/projects";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET() {
  return Response.json(listProjects(getDatabase()));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容必须是有效的 JSON。" }, { status: 400 });
  }

  if (!isRecord(body)) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const genre = typeof body.genre === "string" ? body.genre.trim() : "";
  const premise = typeof body.premise === "string" ? body.premise.trim() : "";
  const visualStyle = typeof body.visualStyle === "string" ? body.visualStyle.trim() : "";

  if (!title || title.length > 60) {
    return Response.json({ error: "漫剧名称不能为空且不能超过 60 个字符。" }, { status: 400 });
  }
  if (!genre || genre.length > 80) {
    return Response.json({ error: "请填写有效的题材类型。" }, { status: 400 });
  }
  if (premise.length > 15_000 || visualStyle.length > 2_000) {
    return Response.json({ error: "创作设定过长，请缩短后重试。" }, { status: 400 });
  }

  const project = createProject(getDatabase(), { title, genre, premise, visualStyle });
  return Response.json(project, { status: 201 });
}
