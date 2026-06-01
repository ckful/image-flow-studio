import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { serializeAsset } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = toggleSchema.parse(await request.json());
  const asset = await prisma.asset.update({
    where: { id },
    data: { enabled: body.enabled },
  });

  return Response.json(serializeAsset(asset));
}
