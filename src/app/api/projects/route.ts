import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ensureWorkspace, serializeProject } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const projectSchema = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(500).optional(),
});

export async function GET() {
  const { user } = await ensureWorkspace();
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return Response.json(projects.map(serializeProject));
}

export async function POST(request: Request) {
  const { user } = await ensureWorkspace();
  const body = projectSchema.parse(await request.json());
  const project = await prisma.project.create({
    data: {
      userId: user.id,
      name: body.name,
      description: body.description ?? null,
    },
  });

  return Response.json(serializeProject(project), { status: 201 });
}
