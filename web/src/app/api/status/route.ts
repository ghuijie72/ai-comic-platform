import { headers } from "next/headers";
import { getAiAvailability } from "@/lib/ai";
import { getDatabase } from "@/lib/database";

export async function GET() {
  await headers();
  getDatabase();
  const { textReady, imageReady } = getAiAvailability();
  return Response.json({
    storage: "sqlite",
    ai: { textReady, imageReady },
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
