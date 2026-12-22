import { z } from "zod";
import { dateSchema, idSchema, respond, timeSchema } from "@/lib/api";
import { getSeats } from "@/lib/hrtc/client";

const query = z.object({
  from: idSchema, to: idSchema, date: dateSchema,
  serviceId: idSchema, routeId: idSchema, categoryId: idSchema,
  departure: timeSchema, arrival: timeSchema,
  arrivalDay: z.coerce.number().int().min(0).max(5),
  boardId: idSchema.optional(), dropId: idSchema.optional(), concessionId: idSchema.optional(),
});

export function GET(req: Request) {
  return respond(req, { cacheControl: "no-store" }, async () => {
    const { boardId, dropId, concessionId, ...q } = query.parse(Object.fromEntries(new URL(req.url).searchParams));
    return getSeats(q, boardId, dropId, concessionId);
  });
}
