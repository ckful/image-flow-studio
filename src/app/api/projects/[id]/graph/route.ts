import { z } from "zod";
import { toJson } from "@/lib/json";
import { prisma } from "@/lib/prisma";
import { serializeEdge, serializeNode } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const nodeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  position: z.object({ x: z.number(), y: z.number() }),
  data: z.record(z.string(), z.unknown()).default({}),
  status: z.string().optional(),
});

const edgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  data: z
    .object({
      edgeType: z.string().default("reference"),
    })
    .catchall(z.unknown())
    .default({ edgeType: "reference" }),
});

const graphSchema = z.object({
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const [nodes, edges] = await Promise.all([
    prisma.workflowNode.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.workflowEdge.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return Response.json({
    nodes: nodes.map(serializeNode),
    edges: edges.map(serializeEdge),
  });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = graphSchema.parse(await request.json());
  const incomingNodeIds = body.nodes.map((node) => node.id);

  await prisma.$transaction(async (tx) => {
    await tx.workflowNode.deleteMany({
      where: incomingNodeIds.length > 0
        ? {
            projectId: id,
            id: { notIn: incomingNodeIds },
          }
        : { projectId: id },
    });

    for (const node of body.nodes) {
      await tx.workflowNode.upsert({
        where: { id: node.id },
        update: {
          type: node.type,
          positionX: node.position.x,
          positionY: node.position.y,
          data: toJson(node.data),
          status: node.status ?? "idle",
        },
        create: {
          id: node.id,
          projectId: id,
          type: node.type,
          positionX: node.position.x,
          positionY: node.position.y,
          data: toJson(node.data),
          status: node.status ?? "idle",
        },
      });
    }

    await tx.workflowEdge.deleteMany({ where: { projectId: id } });
    if (body.edges.length > 0) {
      await tx.workflowEdge.createMany({
        data: body.edges.map((edge) => ({
          id: edge.id,
          projectId: id,
          sourceNodeId: edge.source,
          targetNodeId: edge.target,
          edgeType: edge.data.edgeType,
          data: toJson(edge.data),
        })),
      });
    }
  });

  const [nodes, edges] = await Promise.all([
    prisma.workflowNode.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.workflowEdge.findMany({
      where: { projectId: id },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return Response.json({
    nodes: nodes.map(serializeNode),
    edges: edges.map(serializeEdge),
  });
}
