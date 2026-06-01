import { prisma } from "@/lib/prisma";
import { serializeRun } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const run = await prisma.run.findUniqueOrThrow({ where: { id } });
  return Response.json(serializeRun(run));
}
