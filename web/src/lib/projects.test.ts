import { afterEach, describe, expect, it } from "vitest";
import { createDatabase } from "./database";
import { createGeneration, getGeneration, updateGeneration } from "./generations";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  ProjectHasActiveGenerationError,
  updateProject,
} from "./projects";
import type Database from "better-sqlite3";

let db: Database.Database | undefined;

afterEach(() => {
  db?.close();
  db = undefined;
});

describe("project storage", () => {
  it("persists created projects and applies partial updates", () => {
    db = createDatabase(":memory:");
    const project = createProject(db, {
      title: "月光邮局",
      genre: "奇幻 · 冒险",
      premise: "一封信改变了小镇的时间。",
      visualStyle: "水彩质感",
    });

    expect(getProject(db, project.id)).toMatchObject({
      id: project.id,
      title: "月光邮局",
      genre: "奇幻 · 冒险",
      premise: "一封信改变了小镇的时间。",
      visualStyle: "水彩质感",
      outline: "",
      coverImage: null,
    });

    const updated = updateProject(db, project.id, { outline: "第一集：迟到的信。" });
    expect(updated?.outline).toBe("第一集：迟到的信。");
    expect(updated?.title).toBe("月光邮局");
    expect(listProjects(db)).toHaveLength(1);
  });

  it("returns null when updating a missing project", () => {
    db = createDatabase(":memory:");
    expect(updateProject(db, "missing", { title: "Not found" })).toBeNull();
  });

  it("deletes a project and cascades its tasks and asset metadata", () => {
    db = createDatabase(":memory:");
    const project = createProject(db, {
      title: "待删除",
      genre: "奇幻",
      premise: "",
      visualStyle: "",
    });
    const task = createGeneration(db, project.id, "image", "image-model");
    updateGeneration(db, task.id, { status: "succeeded", completedAt: new Date().toISOString() });
    const assetId = "00000000-0000-4000-8000-000000000001";
    db.prepare(
      `INSERT INTO assets (id, project_id, task_id, storage_key, mime_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(assetId, project.id, task.id, `${assetId}.png`, "image/png", new Date().toISOString());

    expect(deleteProject(db, project.id)).toEqual([`${assetId}.png`]);
    expect(getProject(db, project.id)).toBeNull();
    expect(getGeneration(db, task.id)).toBeNull();
    expect(db.prepare("SELECT COUNT(*) AS count FROM assets").get()).toEqual({ count: 0 });
  });

  it("does not delete a project while a generation is active", () => {
    const database = createDatabase(":memory:");
    db = database;
    const project = createProject(database, {
      title: "正在生成",
      genre: "奇幻",
      premise: "",
      visualStyle: "",
    });
    createGeneration(database, project.id, "outline", "text-model");

    expect(() => deleteProject(database, project.id)).toThrow(ProjectHasActiveGenerationError);
    expect(getProject(database, project.id)).not.toBeNull();
  });
});
