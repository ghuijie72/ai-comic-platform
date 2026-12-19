import { readFile } from "node:fs/promises";
import path from "node:path";
import { getAssetDirectory, getDatabase } from "@/lib/database";

export async function GET(_request: Request, context: RouteContext<"/api/assets/[id]">) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return Response.json({ error: "素材不存在。" }, { status: 404 });
  }

  const asset = getDatabase()
    .prepare("SELECT storage_key, mime_type FROM assets WHERE id = ?")
    .get(id) as { storage_key: string; mime_type: string } | undefined;
  if (!asset || path.basename(asset.storage_key) !== asset.storage_key) {
    return Response.json({ error: "素材不存在。" }, { status: 404 });
  }

  try {
    const image = await readFile(path.join(getAssetDirectory(), asset.storage_key));
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": asset.mime_type,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Could not read generated asset", error);
    return Response.json({ error: "素材文件暂时无法读取。" }, { status: 500 });
  }
}
