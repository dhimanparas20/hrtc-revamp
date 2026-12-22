import { idSchema, respond } from "@/lib/api";
import { getDestinations } from "@/lib/hrtc/client";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return respond(req, { cacheControl: "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400" }, async () =>
    getDestinations(idSchema.parse(id)));
}
