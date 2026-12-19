import { rm } from "node:fs/promises";
import path from "node:path";
import { getAssetDirectory, getDatabase } from "@/lib/database";
import {
  deleteProject,
  getProject,
  ProjectHasActiveGenerationError,
  updateProject,
} from "@/lib/projects";
import type { ProjectUpdate } from "@/lib/types";

const fieldLimits: Record<keyof ProjectUpdate, number> = {
  title: 60,
  genre: 80,
  premise: 15_000,
  visualStyle: 2_000,
  outline: 40_000,
  characters: 30_000,
  script: 40_000,
  storyboard: 40_000,
};
const allowedFields = new Set(Object.keys(fieldLimits));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET(_request: Request, context: RouteContext<"/api/projects/[id]">) {
  const { id } = await context.params;
  const project = getProject(getDatabase(), id);
  if (!project) return Response.json({ error: "找不到这个漫剧项目。" }, { status: 404 });
  return Response.json(project);
}

export async function PATCH(request: Request, context: RouteContext<"/api/projects/[id]">) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容必须是有效的 JSON。" }, { status: 400 });
  }
  if (!isRecord(body)) {
    return Response.json({ error: "请求内容格式不正确。" }, { status: 400 });
  }

  const update: ProjectUpdate = {};
  for (const [key, value] of Object.entries(body)) {
    if (!allowedFields.has(key)) {
      return Response.json({ error: `不支持更新字段：${key}` }, { status: 400 });
    }
    if (typeof value !== "string") {
      return Response.json({ error: `${key} 必须是文本。` }, { status: 400 });
    }
    const typedKey = key as keyof ProjectUpdate;
    const normalized = value.trim();
    if (normalized.length > fieldLimits[typedKey]) {
      return Response.json({ error: `${key} 内容过长。` }, { status: 400 });
    }
    if ((typedKey === "title" || typedKey === "genre") && !normalized) {
      return Response.json({ error: "漫剧名称和题材不能为空。" }, { status: 400 });
    }
    update[typedKey] = normalized;
  }

  const project = updateProject(getDatabase(), id, update);
  if (!project) return Response.json({ error: "找不到这个漫剧项目。" }, { status: 404 });
  return Response.json(project);
}

export async function DELETE(_request: Request, context: RouteContext<"/api/projects/[id]">) {
  const { id } = await context.params;
  let storageKeys: string[] | null;
  try {
    storageKeys = deleteProject(getDatabase(), id);
  } catch (error) {
    if (error instanceof ProjectHasActiveGenerationError) {
      return Response.json(
        { error: "项目有生成任务正在执行，完成或失败后才能删除。" },
        { status: 409 },
      );
    }
    console.error("Could not safely delete project", error);
    return Response.json({ error: "无法安全删除项目，请检查本地素材数据和服务日志。" }, { status: 500 });
  }
  if (!storageKeys) return Response.json({ error: "找不到这个漫剧项目。" }, { status: 404 });

  const results = await Promise.allSettled(
    storageKeys.map((key) => rm(path.join(getAssetDirectory(), key), { force: true })),
  );
  const failures = results.filter((result) => result.status === "rejected");
  if (failures.length > 0) {
    for (const failure of failures) {
      if (failure.status === "rejected") console.error("Could not remove project asset", failure.reason);
    }
    return Response.json(
      { error: "项目已删除，但部分本地素材未能清理，请检查服务日志。" },
      { status: 500 },
    );
  }

  return Response.json({ deleted: true });
}
