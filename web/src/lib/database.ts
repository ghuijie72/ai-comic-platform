import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

const schema = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    genre TEXT NOT NULL,
    premise TEXT NOT NULL DEFAULT '',
    visual_style TEXT NOT NULL DEFAULT '',
    outline TEXT NOT NULL DEFAULT '',
    characters TEXT NOT NULL DEFAULT '',
    script TEXT NOT NULL DEFAULT '',
    storyboard TEXT NOT NULL DEFAULT '',
    cover_image TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS generation_tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('outline', 'characters', 'script', 'storyboard', 'image')),
    status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed')),
    progress INTEGER NOT NULL DEFAULT 0,
    output_text TEXT,
    result_json TEXT,
    error TEXT,
    model TEXT,
    created_at TEXT NOT NULL,
    started_at TEXT,
    completed_at TEXT
  );
  CREATE INDEX IF NOT EXISTS generation_tasks_project_created
    ON generation_tasks(project_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    task_id TEXT REFERENCES generation_tasks(id) ON DELETE SET NULL,
    storage_key TEXT NOT NULL UNIQUE,
    mime_type TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`;

type DatabaseGlobal = typeof globalThis & {
  __comicStudioDatabase?: Database.Database;
};

function openDatabase(filename: string): Database.Database {
  if (filename !== ":memory:") {
    mkdirSync(path.dirname(filename), { recursive: true });
  }

  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
  if (filename !== ":memory:") {
    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");
  }
  db.exec(schema);
  db.prepare(
    `UPDATE generation_tasks
     SET status = 'failed',
         error = '服务重启导致任务中断，请重新生成。',
         completed_at = ?
     WHERE status IN ('queued', 'running')`,
  ).run(new Date().toISOString());
  return db;
}

export function createDatabase(filename: string): Database.Database {
  return openDatabase(filename);
}

export function getDatabase(): Database.Database {
  const global = globalThis as DatabaseGlobal;
  if (!global.__comicStudioDatabase) {
    const filename =
      process.env.COMIC_DATABASE_PATH ?? path.join(process.cwd(), "data", "comic-studio.sqlite");
    global.__comicStudioDatabase = openDatabase(filename);
  }
  return global.__comicStudioDatabase;
}

export function getAssetDirectory(): string {
  return path.join(path.dirname(getDatabase().name), "assets");
}
