import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type {
  GenerationKind,
  GenerationStatus,
  GenerationTask,
} from "@/lib/types";

type GenerationRow = {
  id: string;
  project_id: string;
  kind: GenerationKind;
  status: GenerationStatus;
  progress: number;
  output_text: string | null;
  result_json: string | null;
  error: string | null;
  model: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
};

function toTask(row: GenerationRow): GenerationTask {
  let result: GenerationTask["result"] = null;
  if (row.result_json) {
    try {
      result = JSON.parse(row.result_json) as GenerationTask["result"];
    } catch (error) {
      console.error("Could not decode generation result", error);
    }
  }

  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind,
    status: row.status,
    progress: row.progress,
    outputText: row.output_text,
    result,
    error: row.error,
    model: row.model,
    createdAt: row.created_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

const taskSelect = `SELECT id, project_id, kind, status, progress, output_text, result_json,
  error, model, created_at, started_at, completed_at FROM generation_tasks`;

export function createGeneration(
  db: Database.Database,
  projectId: string,
  kind: GenerationKind,
  model: string,
): GenerationTask {
  const now = new Date().toISOString();
  const row: GenerationRow = {
    id: randomUUID(),
    project_id: projectId,
    kind,
    status: "queued",
    progress: 0,
    output_text: null,
    result_json: null,
    error: null,
    model,
    created_at: now,
    started_at: null,
    completed_at: null,
  };
  db.prepare(
    `INSERT INTO generation_tasks (id, project_id, kind, status, model, created_at)
     VALUES (@id, @project_id, @kind, @status, @model, @created_at)`,
  ).run(row);
  return toTask(row);
}

export function listGenerations(
  db: Database.Database,
  projectId: string,
  limit = 30,
): GenerationTask[] {
  const rows = db
    .prepare(`${taskSelect} WHERE project_id = ? ORDER BY created_at DESC LIMIT ?`)
    .all(projectId, limit) as GenerationRow[];
  return rows.map(toTask);
}

export function getGeneration(db: Database.Database, id: string): GenerationTask | null {
  const row = db.prepare(`${taskSelect} WHERE id = ?`).get(id) as GenerationRow | undefined;
  return row ? toTask(row) : null;
}

export function updateGeneration(
  db: Database.Database,
  id: string,
  update: {
    status?: GenerationStatus;
    progress?: number;
    outputText?: string;
    result?: GenerationTask["result"];
    error?: string | null;
    startedAt?: string;
    completedAt?: string;
  },
): void {
  const columns: Record<keyof typeof update, string> = {
    status: "status",
    progress: "progress",
    outputText: "output_text",
    result: "result_json",
    error: "error",
    startedAt: "started_at",
    completedAt: "completed_at",
  };
  const fields = Object.entries(update) as [keyof typeof update, unknown][];
  if (fields.length === 0) return;
  const assignments = fields.map(([key]) => `${columns[key]} = @${key}`).join(", ");
  const values = Object.fromEntries(
    fields.map(([key, value]) => [key, key === "result" ? JSON.stringify(value) : value]),
  );
  db.prepare(`UPDATE generation_tasks SET ${assignments} WHERE id = @id`).run({
    ...values,
    id,
  });
}
