import { ENGINE_VERSION } from "@/engine/types";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({
    status: "ok",
    version: ENGINE_VERSION,
    revision: process.env.RENDER_GIT_COMMIT?.slice(0, 12),
  }, { headers: { "Cache-Control": "no-store" } });
}
