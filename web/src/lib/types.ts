export type Project = {
  id: string;
  title: string;
  genre: string;
  premise: string;
  visualStyle: string;
  outline: string;
  characters: string;
  script: string;
  storyboard: string;
  coverImage: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectInput = Pick<Project, "title" | "genre" | "premise" | "visualStyle">;

export type ProjectUpdate = Partial<
  Pick<Project, "title" | "genre" | "premise" | "visualStyle" | "outline" | "characters" | "script" | "storyboard">
>;

export type GenerationKind = "outline" | "characters" | "script" | "storyboard" | "image";
export type GenerationStatus = "queued" | "running" | "succeeded" | "failed";

export type GenerationTask = {
  id: string;
  projectId: string;
  kind: GenerationKind;
  status: GenerationStatus;
  progress: number;
  outputText: string | null;
  result: { imageUrl?: string; prompt?: string } | null;
  error: string | null;
  model: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
};
