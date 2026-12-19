import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { Project, ProjectInput, ProjectUpdate } from "@/lib/types";

type ProjectRow = {
  id: string;
  title: string;
  genre: string;
  premise: string;
  visual_style: string;
  outline: string;
  characters: string;
  script: string;
  storyboard: string;
  cover_image: string | null;
  created_at: string;
  updated_at: string;
};

const projectSelect = `SELECT id, title, genre, premise, visual_style, outline, characters,
  script, storyboard, cover_image, created_at, updated_at FROM projects`;

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    title: row.title,
    genre: row.genre,
    premise: row.premise,
    visualStyle: row.visual_style,
    outline: row.outline,
    characters: row.characters,
    script: row.script,
    storyboard: row.storyboard,
    coverImage: row.cover_image,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listProjects(db: Database.Database): Project[] {
  const rows = db
    .prepare(`${projectSelect} ORDER BY updated_at DESC`)
    .all() as ProjectRow[];
  return rows.map(toProject);
}

export function getProject(db: Database.Database, id: string): Project | null {
  const row = db.prepare(`${projectSelect} WHERE id = ?`).get(id) as ProjectRow | undefined;
  return row ? toProject(row) : null;
}

export function createProject(db: Database.Database, input: ProjectInput): Project {
  const project: Project = {
    id: randomUUID(),
    ...input,
    outline: "",
    characters: "",
    script: "",
    storyboard: "",
    coverImage: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.prepare(
    `INSERT INTO projects (id, title, genre, premise, visual_style, created_at, updated_at)
     VALUES (@id, @title, @genre, @premise, @visualStyle, @createdAt, @updatedAt)`,
  ).run({
    id: project.id,
    title: project.title,
    genre: project.genre,
    premise: project.premise,
    visualStyle: project.visualStyle,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  });
  return project;
}

const updateColumns: Record<keyof ProjectUpdate, string> = {
  title: "title",
  genre: "genre",
  premise: "premise",
  visualStyle: "visual_style",
  outline: "outline",
  characters: "characters",
  script: "script",
  storyboard: "storyboard",
};

export function updateProject(
  db: Database.Database,
  id: string,
  update: ProjectUpdate,
): Project | null {
  const fields = Object.entries(update) as [keyof ProjectUpdate, string][];
  if (fields.length > 0) {
    const assignments = fields.map(([key]) => `${updateColumns[key]} = @${key}`).join(", ");
    const values = Object.fromEntries(fields);
    db.prepare(
      `UPDATE projects SET ${assignments}, updated_at = @updatedAt WHERE id = @id`,
    ).run({ ...values, id, updatedAt: new Date().toISOString() });
  }
  return getProject(db, id);
}

export function setProjectCover(
  db: Database.Database,
  id: string,
  coverImage: string,
): void {
  db.prepare("UPDATE projects SET cover_image = ?, updated_at = ? WHERE id = ?").run(
    coverImage,
    new Date().toISOString(),
    id,
  );
}

export class ProjectHasActiveGenerationError extends Error {
  constructor() {
    super("A project with an active generation cannot be deleted.");
    this.name = "ProjectHasActiveGenerationError";
  }
}

export function deleteProject(db: Database.Database, id: string): string[] | null {
  return db.transaction(() => {
    const exists = db.prepare("SELECT 1 FROM projects WHERE id = ?").get(id);
    if (!exists) return null;
    const activeTask = db
      .prepare(
        `SELECT 1 FROM generation_tasks
         WHERE project_id = ? AND status IN ('queued', 'running') LIMIT 1`,
      )
      .get(id);
    if (activeTask) throw new ProjectHasActiveGenerationError();
    const assets = db
      .prepare("SELECT storage_key FROM assets WHERE project_id = ?")
      .all(id) as { storage_key: string }[];
    if (assets.some((asset) => !/^[0-9a-f-]{36}\.png$/i.test(asset.storage_key))) {
      throw new Error("Project contains an unsafe asset storage key.");
    }
    db.prepare("DELETE FROM projects WHERE id = ?").run(id);
    return assets.map((asset) => asset.storage_key);
  })();
}
