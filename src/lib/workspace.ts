import type {
  ModelCard,
  StudioAsset,
  StudioEdge,
  StudioProject,
  StudioRun,
  StudioSettings,
  WorkflowSnapshot,
  WorkspacePayload,
} from "@/lib/contracts";
import {
  apiDefaultParams as defaultApiParams,
  enrichModelCard,
} from "@/lib/contracts";
import { parseJson, toJson } from "@/lib/json";
import { prisma } from "@/lib/prisma";

const ownerUsername = "owner";

const starterNodes = [
  {
    id: "node-prompt-root",
    type: "prompt",
    positionX: 80,
    positionY: 80,
    data: {
      title: "主提示词",
      prompt: "一张电影感的未来城市概念图，层次丰富，光影清晰",
      negativePrompt: "低清晰度，畸形文字，过度噪点",
      intent: "先确定构图、氛围和主体，再逐步加入参考图。",
    },
  },
  {
    id: "node-params-root",
    type: "params",
    positionX: 80,
    positionY: 320,
    data: {
      title: "默认参数",
      size: "1024x1024",
      quality: "standard",
      outputs: 1,
      seed: "",
      transparent: false,
    },
  },
  {
    id: "node-chat-root",
    type: "chat",
    positionX: 410,
    positionY: 40,
    data: {
      title: "修改意图",
      message: "保留主体轮廓，强化夜景霓虹和空间纵深。",
    },
  },
  {
    id: "node-generate-root",
    type: "generate",
    positionX: 440,
    positionY: 240,
    data: {
      title: "图像生成",
      prompt: "",
      lockSubject: true,
      outputs: 1,
      provider: "volcengine",
      modelId: "",
      mediaType: "image",
    },
  },
] as const;

const starterEdges = [
  {
    id: "edge-prompt-generate",
    sourceNodeId: "node-prompt-root",
    targetNodeId: "node-generate-root",
    edgeType: "prompt_append",
    data: { note: "主提示词进入生成请求" },
  },
  {
    id: "edge-params-generate",
    sourceNodeId: "node-params-root",
    targetNodeId: "node-generate-root",
    edgeType: "inherit",
    data: { note: "继承默认参数" },
  },
  {
    id: "edge-chat-generate",
    sourceNodeId: "node-chat-root",
    targetNodeId: "node-generate-root",
    edgeType: "prompt_append",
    data: { note: "自然语言修改进入请求" },
  },
] as const;

export async function ensureWorkspace() {
  const user = await prisma.user.upsert({
    where: { username: ownerUsername },
    update: {},
    create: { username: ownerUsername },
  });

  const settings = await prisma.setting.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      defaultParams: toJson({
        ...defaultApiParams,
      }),
    },
  });

  let project = await prisma.project.findFirst({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });
  let createdProject = false;

  if (!project) {
    project = await prisma.project.create({
      data: {
        userId: user.id,
        name: "私人 AI 生图工作台",
        description: "节点式素材、提示词、参数与结果追踪。",
        defaultSettings: toJson({ mode: "expert" }),
      },
    });
    createdProject = true;
  }

  const nodeCount = await prisma.workflowNode.count({
    where: { projectId: project.id },
  });

  if (createdProject && nodeCount === 0) {
    await prisma.workflowNode.createMany({
      data: starterNodes.map((node) => ({
        ...node,
        projectId: project.id,
        status: "idle",
        data: toJson(node.data),
      })),
    });

    await prisma.workflowEdge.createMany({
      data: starterEdges.map((edge) => ({
        ...edge,
        projectId: project.id,
        data: toJson(edge.data),
      })),
    });
  }

  return { user, settings, project };
}

export function serializeSettings(
  settings: Awaited<ReturnType<typeof prisma.setting.findFirstOrThrow>>,
): StudioSettings {
  return {
    volcApiKeyPreview: settings.volcApiKeyPreview ?? null,
    customApiBaseUrl: settings.customApiBaseUrl,
    customApiKeyPreview: settings.customApiKeyPreview ?? null,
    defaultSize: settings.defaultSize,
    defaultQuality: settings.defaultQuality,
    defaultOutputs: settings.defaultOutputs,
    dailyQuota: settings.dailyQuota,
    defaultParams: {
      ...defaultApiParams,
      ...parseJson<Record<string, unknown>>(settings.defaultParams, {}),
    },
    modelCards: settings.modelCards
      ? parseJson<ModelCard[]>(settings.modelCards, []).map(enrichModelCard)
      : [],
    workflows: settings.workflows
      ? parseJson<WorkflowSnapshot[]>(settings.workflows, [])
      : [],
  };
}

export function serializeProject(
  project: Awaited<ReturnType<typeof prisma.project.findFirstOrThrow>>,
): StudioProject {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export function serializeAsset(
  asset: Awaited<ReturnType<typeof prisma.asset.findFirstOrThrow>>,
): StudioAsset {
  return {
    id: asset.id,
    projectId: asset.projectId,
    runId: asset.runId,
    type: asset.type,
    filename: asset.filename,
    path: asset.path,
    thumbPath: asset.thumbPath,
    mime: asset.mime,
    width: asset.width,
    height: asset.height,
    size: asset.size,
    enabled: asset.enabled,
    favorite: asset.favorite,
    metadata: parseJson<Record<string, unknown>>(asset.metadata, {}),
    createdAt: asset.createdAt.toISOString(),
  };
}

export function serializeNode(
  node: Awaited<ReturnType<typeof prisma.workflowNode.findFirstOrThrow>>,
) {
  return {
    id: node.id,
    type: node.type,
    position: { x: node.positionX, y: node.positionY },
    data: parseJson<Record<string, unknown>>(node.data, {}),
    status: node.status,
  };
}

export function serializeEdge(
  edge: Awaited<ReturnType<typeof prisma.workflowEdge.findFirstOrThrow>>,
): StudioEdge {
  return {
    id: edge.id,
    source: edge.sourceNodeId,
    target: edge.targetNodeId,
    type: "semantic",
    data: {
      edgeType: edge.edgeType as StudioEdge["data"]["edgeType"],
      ...parseJson<Record<string, unknown>>(edge.data, {}),
    },
  };
}

export function serializeRun(
  run: Awaited<ReturnType<typeof prisma.run.findFirstOrThrow>>,
): StudioRun {
  return {
    id: run.id,
    projectId: run.projectId,
    nodeId: run.nodeId,
    status: run.status,
    requestJson: parseJson<Record<string, unknown>>(run.requestJson, {}),
    responseJson: parseJson<Record<string, unknown> | null>(
      run.responseJson,
      null,
    ),
    cost: run.cost,
    error: run.error,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
  };
}

export async function getWorkspacePayload(): Promise<WorkspacePayload> {
  const { settings, project } = await ensureWorkspace();
  const [assets, nodes, edges, runs] = await Promise.all([
    prisma.asset.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.workflowNode.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.workflowEdge.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.run.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return {
    settings: serializeSettings(settings),
    project: serializeProject(project),
    assets: assets.map(serializeAsset),
    nodes: nodes.map(serializeNode),
    edges: edges.map(serializeEdge),
    runs: runs.map(serializeRun),
  };
}
