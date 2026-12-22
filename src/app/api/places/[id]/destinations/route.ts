import { idSchema, respond } from "@/lib/api";
import { getDestinations } from "@/lib/hrtc/client";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return respond(req, { cacheControl: "public, max-age=300, s-maxage=300, stale-while-revalidate=600" }, async () =>
    getDestinations(idSchema.parse(id)));
}
