import { headers } from "next/headers";
import { getAiAvailability } from "@/lib/ai";
import { getDatabase } from "@/lib/database";

export async function GET() {
  await headers();
  getDatabase();
  return Response.json({
    storage: "sqlite",
    ai: getAiAvailability(),
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
