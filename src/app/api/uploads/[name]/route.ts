import { getCurrentUser } from "@/lib/session";
import { readImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Serves an image attached to a help reply. Names are random UUIDs, and only signed-in users may fetch. */
export async function GET(_req: Request, ctx: RouteContext<"/api/uploads/[name]">) {
  const { name } = await ctx.params;
  if (!(await getCurrentUser())) return new Response("unauthorized", { status: 401 });
  const image = await readImage(name);
  if (!image) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
