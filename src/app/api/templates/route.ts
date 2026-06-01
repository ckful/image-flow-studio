import { z } from "zod";
import { toJson, parseJson } from "@/lib/json";
import { prisma } from "@/lib/prisma";
import { ensureWorkspace } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const templateSchema = z.object({
  projectId: z.string().optional(),
  name: z.string().min(1).max(80),
  graph: z.record(z.string(), z.unknown()),
  previewAssetId: z.string().optional(),
});

export async function GET() {
  const { user } = await ensureWorkspace();
  const templates = await prisma.template.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return Response.json(
    templates.map((template) => ({
      id: template.id,
      name: template.name,
      projectId: template.projectId,
      previewAssetId: template.previewAssetId,
      graph: parseJson<Record<string, unknown>>(template.graphJson, {}),
      createdAt: template.createdAt.toISOString(),
    })),
  );
}

export async function POST(request: Request) {
  const { user } = await ensureWorkspace();
  const body = templateSchema.parse(await request.json());
  const template = await prisma.template.create({
    data: {
      userId: user.id,
      projectId: body.projectId ?? null,
      name: body.name,
      graphJson: toJson(body.graph),
      previewAssetId: body.previewAssetId ?? null,
    },
  });

  return Response.json(
    {
      id: template.id,
      name: template.name,
      projectId: template.projectId,
      previewAssetId: template.previewAssetId,
      graph: parseJson<Record<string, unknown>>(template.graphJson, {}),
      createdAt: template.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
