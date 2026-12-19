import { getDatabase } from "@/lib/database";
import { getGeneration } from "@/lib/generations";

export async function GET(_request: Request, context: RouteContext<"/api/generations/[id]">) {
  const { id } = await context.params;
  const task = getGeneration(getDatabase(), id);
  if (!task) return Response.json({ error: "找不到这个生成任务。" }, { status: 404 });
  return Response.json(task);
}
