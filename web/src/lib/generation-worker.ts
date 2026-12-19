import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateImage, generateText } from "@/lib/ai";
import { getAssetDirectory, getDatabase } from "@/lib/database";
import { getGeneration, updateGeneration } from "@/lib/generations";
import { getProject, setProjectCover, updateProject } from "@/lib/projects";

export async function runGenerationTask(taskId: string): Promise<void> {
  const db = getDatabase();
  const task = getGeneration(db, taskId);
  if (!task || task.status !== "queued") return;
  const project = getProject(db, task.projectId);
  if (!project) {
    updateGeneration(db, task.id, {
      status: "failed",
      error: "项目不存在或已被删除。",
      completedAt: new Date().toISOString(),
    });
    return;
  }

  updateGeneration(db, task.id, {
    status: "running",
    progress: 10,
    startedAt: new Date().toISOString(),
  });

  try {
    if (task.kind === "image") {
      const prompt = task.result?.prompt ?? "";
      const generated = await generateImage(project, prompt);
      let imageUrl = generated.image.externalUrl;

      if (generated.image.base64) {
        const bytes = Buffer.from(generated.image.base64, "base64");
        if (bytes.length === 0 || bytes.length > 20_000_000) {
          throw new Error("生成图片为空或超过 20 MB 限制。");
        }
        const assetId = randomUUID();
        const storageKey = `${assetId}.png`;
        const assetDirectory = getAssetDirectory();
        await mkdir(assetDirectory, { recursive: true });
        await writeFile(path.join(assetDirectory, storageKey), bytes, { flag: "wx" });
        db.prepare(
          `INSERT INTO assets (id, project_id, task_id, storage_key, mime_type, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(
          assetId,
          project.id,
          task.id,
          storageKey,
          generated.image.mimeType ?? "image/png",
          new Date().toISOString(),
        );
        imageUrl = `/api/assets/${assetId}`;
      }

      if (!imageUrl) throw new Error("图片生成完成，但没有可显示的图片地址。");
      setProjectCover(db, project.id, imageUrl);
      updateGeneration(db, task.id, {
        status: "succeeded",
        progress: 100,
        result: { imageUrl },
        completedAt: new Date().toISOString(),
      });
      return;
    }

    const generated = await generateText(task.kind, project);
    switch (task.kind) {
      case "outline":
        updateProject(db, project.id, { outline: generated.text });
        break;
      case "characters":
        updateProject(db, project.id, { characters: generated.text });
        break;
      case "script":
        updateProject(db, project.id, { script: generated.text });
        break;
      case "storyboard":
        updateProject(db, project.id, { storyboard: generated.text });
        break;
    }
    updateGeneration(db, task.id, {
      status: "succeeded",
      progress: 100,
      outputText: generated.text,
      completedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "生成失败，请重试。";
    updateGeneration(db, task.id, {
      status: "failed",
      error: message,
      completedAt: new Date().toISOString(),
    });
  }
}
