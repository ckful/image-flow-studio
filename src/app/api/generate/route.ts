import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Asset } from "@prisma/client";
import type { ModelCard } from "@/lib/contracts";
import { resolveGenerateRequest, callProvider } from "@/lib/generation";
import {
  readPublicAsset,
  saveImageVariants,
  saveVideoFile,
  saveVideoPointer,
} from "@/lib/files";
import { parseJson, toJson } from "@/lib/json";
import { prisma } from "@/lib/prisma";
import { serializeSettings } from "@/lib/workspace";
import type { ProviderGenerationResult } from "@/lib/provider-adapters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const graphNodeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  data: z.record(z.string(), z.unknown()).default({}),
});

const graphEdgeSchema = z.object({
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

const generateSchema = z.object({
  projectId: z.string().min(1),
  nodeId: z.string().min(1),
  nodes: z.array(graphNodeSchema).optional(),
  edges: z.array(graphEdgeSchema).optional(),
});

type ReferenceInput = {
  assetId: string;
  semantic: string;
  filename: string;
  path: string;
  mime: string;
};

type GraphContext = {
  prompt: string;
  negativePrompt: string;
  params: Record<string, unknown>;
  references: ReferenceInput[];
};

type GraphSnapshot = {
  nodes: Array<{ id: string; type: string; data: unknown }>;
  edges: Array<{ id: string; source: string; target: string; data: { edgeType: string } }>;
};

type ContextNode = {
  id: string;
  type: string;
  data: unknown;
};

type ContextEdge = {
  sourceNodeId: string;
  targetNodeId: string;
  edgeType: string;
};

function mergeParam(target: Record<string, unknown>, data: Record<string, unknown>) {
  for (const key of [
    "size",
    "quality",
    "outputs",
    "duration",
    "aspectRatio",
    "resolution",
    "videoFormat",
    "seed",
    "watermark",
    "outputFormat",
    "responseFormat",
    "guidanceScale",
    "stream",
    "sequentialImageGeneration",
  ]) {
    if (data[key] !== undefined && data[key] !== null && data[key] !== "") {
      target[key] = data[key];
    }
  }
}

function assetIdsFromNode(data: Record<string, unknown>) {
  return [
    data.assetId,
    ...(Array.isArray(data.assetIds) ? data.assetIds : []),
    ...(Array.isArray(data.assets) ? data.assets : []),
  ].filter((value): value is string => typeof value === "string" && value.length > 0);
}

function fallbackImageReference(node: ContextNode, data: Record<string, unknown>, edge: ContextEdge): ReferenceInput | null {
  const path = [data.image, data.thumb, data.path].find(
    (value): value is string => typeof value === "string" && value.startsWith("/storage/"),
  );
  if (!path) {
    return null;
  }
  return {
    assetId: `node:${node.id}:${path}`,
    semantic: edge.edgeType,
    filename: String(data.title || path.split("/").pop() || "reference.webp"),
    path,
    mime: path.endsWith(".png") ? "image/png" : path.endsWith(".jpg") || path.endsWith(".jpeg") ? "image/jpeg" : "image/webp",
  };
}

function appendText(current: string, next: unknown, separator = "\n") {
  if (typeof next !== "string" || !next.trim()) {
    return current;
  }
  return current ? `${current}${separator}${next.trim()}` : next.trim();
}

async function collectGraphContext(
  projectId: string,
  nodeId: string,
  graph?: GraphSnapshot,
): Promise<GraphContext> {
  const [dbNodes, dbEdges, assets] = await Promise.all([
    prisma.workflowNode.findMany({ where: { projectId } }),
    prisma.workflowEdge.findMany({ where: { projectId } }),
    prisma.asset.findMany({ where: { projectId } }),
  ]);

  const nodes: ContextNode[] = graph?.nodes
    ? graph.nodes.map((node) => ({ id: node.id, type: node.type, data: node.data }))
    : dbNodes.map((node) => ({ id: node.id, type: node.type, data: node.data }));
  const edges: ContextEdge[] = graph?.edges
    ? graph.edges.map((edge) => ({
        sourceNodeId: edge.source,
        targetNodeId: edge.target,
        edgeType: edge.data.edgeType,
      }))
    : dbEdges.map((edge) => ({
        sourceNodeId: edge.sourceNodeId,
        targetNodeId: edge.targetNodeId,
        edgeType: edge.edgeType,
      }));

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
  const incoming = new Map<string, ContextEdge[]>();
  for (const edge of edges) {
    const list = incoming.get(edge.targetNodeId) ?? [];
    list.push(edge);
    incoming.set(edge.targetNodeId, list);
  }

  const context: GraphContext = {
    prompt: "",
    negativePrompt: "",
    params: {},
    references: [],
  };
  const referenceKeys = new Set<string>();
  const visited = new Set<string>();

  function addReferences(node: ContextNode, edge: ContextEdge) {
    const data = parseJson<Record<string, unknown>>(node.data, {});
    let foundAsset = false;
    for (const assetId of assetIdsFromNode(data)) {
      const asset = assetMap.get(assetId);
      if (!asset || !asset.enabled) {
        continue;
      }
      foundAsset = true;
      const key = `${asset.id}:${edge.edgeType}`;
      if (referenceKeys.has(key)) {
        continue;
      }
      referenceKeys.add(key);
      context.references.push({
        assetId: asset.id,
        semantic: edge.edgeType,
        filename: asset.filename,
        path: asset.path,
        mime: asset.mime,
      });
    }
    if (!foundAsset) {
      const fallback = fallbackImageReference(node, data, edge);
      if (fallback && !referenceKeys.has(fallback.assetId)) {
        referenceKeys.add(fallback.assetId);
        context.references.push(fallback);
      }
    }
  }

  function consume(node: ContextNode, edge: ContextEdge) {
    const data = parseJson<Record<string, unknown>>(node.data, {});
    const edgeType = edge.edgeType;

    if (node.type === "prompt" || edgeType === "prompt_append") {
      context.prompt = appendText(context.prompt, data.prompt);
      if (data.intent) {
        context.prompt = appendText(context.prompt, `意图：${String(data.intent)}`);
      }
      context.negativePrompt = appendText(
        context.negativePrompt,
        data.negativePrompt,
        ", ",
      );
    }

    if (node.type === "chat" && data.message) {
      context.prompt = appendText(context.prompt, `用户修改：${String(data.message)}`);
    }

    if (node.type === "params" || edgeType === "inherit") {
      mergeParam(context.params, data);
    }

    if (
      node.type === "image_asset" ||
      node.type === "result" ||
      ["reference", "style", "mask"].includes(edgeType)
    ) {
      addReferences(node, edge);
    }

    if (edgeType === "negative") {
      context.negativePrompt = appendText(
        context.negativePrompt,
        data.prompt ?? data.negativePrompt,
        ", ",
      );
    }
  }

  function visit(id: string) {
    if (visited.has(id)) {
      return;
    }
    visited.add(id);

    for (const edge of incoming.get(id) ?? []) {
      visit(edge.sourceNodeId);
      const source = nodeMap.get(edge.sourceNodeId);
      if (source) {
        consume(source, edge);
      }
    }
  }

  visit(nodeId);
  return context;
}

async function serializableReferences(references: ReferenceInput[]) {
  return Promise.all(
    references.map(async (reference) => {
      const base = {
        asset_id: reference.assetId,
        semantic: reference.semantic,
        filename: reference.filename,
        path: reference.path,
        mime: reference.mime,
      };

      if (!reference.path.startsWith("/")) {
        return base;
      }

      const bytes = await readPublicAsset(reference.path).catch(() => null);
      if (!bytes) {
        return base;
      }

      const b64 = bytes.toString("base64");
      return {
        ...base,
        b64_json: b64,
        data_url: `data:${reference.mime};base64,${b64}`,
      };
    }),
  );
}

function publicReference(reference: {
  asset_id: string;
  semantic: string;
  filename: string;
  path: string;
  mime: string;
}) {
  return {
    asset_id: reference.asset_id,
    semantic: reference.semantic,
    filename: reference.filename,
    path: reference.path,
    mime: reference.mime,
  };
}

function referenceImageInputs(
  references: Awaited<ReturnType<typeof serializableReferences>>,
) {
  return references
    .filter((reference) => reference.mime.startsWith("image/"))
    .map((reference) =>
      "data_url" in reference && typeof reference.data_url === "string"
        ? reference.data_url
        : reference.path,
    )
    .filter((value): value is string => typeof value === "string" && value.length > 0);
}

function isVolcSeedream(modelId: string) {
  return modelId.includes("seedream") || modelId.includes("seededit");
}

function supportsSequentialImages(modelId: string) {
  return (
    modelId.includes("seedream-5-0") ||
    modelId.includes("seedream-4-5") ||
    modelId.includes("seedream-4-0")
  );
}

function supportsOutputFormat(modelId: string) {
  return modelId.includes("seedream-5-0");
}

function supportsGuidanceScale(modelId: string) {
  return modelId.includes("seedream-3.0") || modelId.includes("seededit-3.0");
}

function readParam(
  nodeData: Record<string, unknown>,
  upstreamParams: Record<string, unknown>,
  key: string,
) {
  const direct = nodeData[key];
  if (direct !== undefined && direct !== null && direct !== "") {
    return direct;
  }
  const upstream = upstreamParams[key];
  return upstream !== undefined && upstream !== null && upstream !== "" ? upstream : undefined;
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function optionalBoolean(value: unknown, fallback: boolean) {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

function optionalNumber(value: unknown) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : undefined;
}

function extensionForMime(mime: string) {
  if (mime.includes("webm")) {
    return "webm";
  }
  if (mime.includes("quicktime")) {
    return "mov";
  }
  if (mime.includes("jpeg")) {
    return "jpg";
  }
  if (mime.includes("png")) {
    return "png";
  }
  if (mime.includes("webp")) {
    return "webp";
  }
  return "mp4";
}

function generatedFilename(kind: "image" | "video", id: string, extension: string) {
  return `${kind === "video" ? "vid" : "img"}-${id.slice(0, 8)}.${extension}`;
}

async function fetchResultUrl(url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`下载生成结果失败：${response.status}`);
  }
  return {
    buffer: Buffer.from(await response.arrayBuffer()),
    mime: response.headers.get("content-type") || "application/octet-stream",
  };
}

async function saveGeneratedAsset(options: {
  result: ProviderGenerationResult;
  projectId: string;
  runId: string;
  mediaType: "image" | "video";
  prompt: string;
  model: string;
  size: string;
}) {
  const assetId = randomUUID();
  const resultUrl = options.result.url;

  if (options.mediaType === "video") {
    if (options.result.buffer) {
      const variants = await saveVideoFile({
        buffer: options.result.buffer,
        id: assetId,
        mime: options.result.mime || "video/mp4",
        prompt: options.prompt,
        model: options.model,
        size: options.size,
      });
      return prisma.asset.create({
        data: {
          id: assetId,
          projectId: options.projectId,
          runId: options.runId,
          type: "video",
          filename: generatedFilename("video", assetId, extensionForMime(variants.mime)),
          ...variants,
          enabled: true,
        },
      });
    }

    if (resultUrl) {
      try {
        const downloaded = await fetchResultUrl(resultUrl);
        const variants = await saveVideoFile({
          buffer: downloaded.buffer,
          id: assetId,
          mime: downloaded.mime,
          prompt: options.prompt,
          model: options.model,
          size: options.size,
        });
        return prisma.asset.create({
          data: {
            id: assetId,
            projectId: options.projectId,
            runId: options.runId,
            type: "video",
            filename: generatedFilename("video", assetId, extensionForMime(variants.mime)),
            ...variants,
            enabled: true,
          },
        });
      } catch {
        const variants = await saveVideoPointer({
          id: assetId,
          url: resultUrl,
          prompt: options.prompt,
          model: options.model,
          mime: options.result.mime || "video/mp4",
          size: options.size,
        });
        return prisma.asset.create({
          data: {
            id: assetId,
            projectId: options.projectId,
            runId: options.runId,
            type: "video",
            filename: generatedFilename("video", assetId, "mp4"),
            ...variants,
            enabled: true,
          },
        });
      }
    }

    throw new Error("视频接口没有返回可保存的视频。");
  }

  if (options.result.buffer) {
    const variants = await saveImageVariants(options.result.buffer, assetId);
    return prisma.asset.create({
      data: {
        id: assetId,
        projectId: options.projectId,
        runId: options.runId,
        type: "image",
        filename: generatedFilename("image", assetId, "webp"),
        ...variants,
        enabled: true,
      },
    });
  }

  if (!resultUrl) {
    throw new Error("图片接口没有返回可保存的图片。");
  }

  const downloaded = await fetchResultUrl(resultUrl);
  const variants = await saveImageVariants(downloaded.buffer, assetId);
  return prisma.asset.create({
    data: {
      id: assetId,
      projectId: options.projectId,
      runId: options.runId,
      type: "image",
      filename: generatedFilename("image", assetId, "webp"),
      ...variants,
      enabled: true,
    },
  });
}

export async function POST(request: Request) {
  const body = generateSchema.parse(await request.json());

  const setting = await prisma.setting.findFirstOrThrow();
  const serialized = serializeSettings(setting);
  const cardList: ModelCard[] = serialized.modelCards ?? [];

  const node = await prisma.workflowNode.findFirstOrThrow({
    where: { id: body.nodeId, projectId: body.projectId },
  });
  const nodeData = parseJson<Record<string, unknown>>(node.data, {});
  const graphSnapshot =
    body.nodes && body.edges ? { nodes: body.nodes, edges: body.edges } : undefined;
  const context = await collectGraphContext(body.projectId, body.nodeId, graphSnapshot);

  let resolved: ReturnType<typeof resolveGenerateRequest>;

  try {
    resolved = resolveGenerateRequest(
      nodeData,
      cardList,
      context.prompt,
      context.negativePrompt,
      context.params,
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "解析参数失败";
    await prisma.run.create({
      data: {
        projectId: body.projectId,
        nodeId: body.nodeId,
        status: "failed",
        error: message,
        requestJson: toJson({}),
      },
    });
    return Response.json({ status: "failed", error: message }, { status: 400 });
  }

  const references = await serializableReferences(context.references);
  const run = await prisma.run.create({
    data: {
      projectId: body.projectId,
      nodeId: body.nodeId,
      status: "running",
      requestJson: toJson({
        model: resolved.card.modelId,
        mediaType: resolved.mediaType,
        size: resolved.size,
        quality: resolved.quality,
        duration: resolved.duration,
        aspectRatio: resolved.aspectRatio,
        resolution: resolved.resolution,
        sequentialImageGeneration: nodeData.sequentialImageGeneration ?? resolved.card.sequentialImageGeneration,
        prompt: resolved.prompt,
        negativePrompt: resolved.negativePrompt,
        references: references.map(publicReference),
      }),
    },
  });

  await prisma.workflowNode.update({
    where: { id: body.nodeId },
    data: { status: "generating" },
  });

  try {
    const imageInputs = referenceImageInputs(references);
    const isVolcImage = resolved.mediaType === "image" && resolved.card.provider === "volcengine";
    const requestPrompt =
      isVolcImage && resolved.negativePrompt
        ? `${resolved.prompt}\n请避免：${resolved.negativePrompt}`
        : resolved.prompt;
    const requestedOutputs = Math.max(
      1,
      Math.min(15, Number(resolved.params.outputs ?? nodeData.outputs ?? 1) || 1),
    );
    const sequentialMode =
      String(
        nodeData.sequentialImageGeneration ||
          resolved.params.sequentialImageGeneration ||
          resolved.card.sequentialImageGeneration ||
          (requestedOutputs > 1 ? "auto" : "disabled"),
      ) === "auto"
        ? "auto"
        : "disabled";
    const genBody: Record<string, unknown> = {
      model: resolved.card.modelId,
      prompt: requestPrompt,
    };

    if (resolved.mediaType === "image") {
      const isSeedream = resolved.card.provider === "volcengine" && isVolcSeedream(resolved.card.modelId);
      const canUseSequential = supportsSequentialImages(resolved.card.modelId);
      if (imageInputs.length > 14) {
        throw new Error("图生图参考图最多支持 14 张。");
      }
      const maxAllowedImages = Math.max(1, 15 - imageInputs.length);
      const outputCount =
        sequentialMode === "auto"
          ? Math.max(
              1,
              Math.min(requestedOutputs > 1 ? requestedOutputs : maxAllowedImages, maxAllowedImages),
            )
          : 1;

      if (!isSeedream && resolved.card.provider !== "volcengine") {
        genBody.n = outputCount;
      }
      genBody.size = resolved.size;
      if (resolved.quality && resolved.card.provider !== "volcengine") {
        genBody.quality = resolved.quality;
      }
      if (canUseSequential) {
        genBody.sequential_image_generation = sequentialMode;
      }
      if (canUseSequential && sequentialMode === "auto") {
        genBody.sequential_image_generation_options = { max_images: outputCount };
      }
      if (isVolcImage) {
        const responseFormat = optionalString(readParam(nodeData, resolved.params, "responseFormat"));
        const outputFormat = optionalString(readParam(nodeData, resolved.params, "outputFormat"));
        const guidanceScale = optionalNumber(readParam(nodeData, resolved.params, "guidanceScale"));
        const seed = optionalNumber(readParam(nodeData, resolved.params, "seed"));

        genBody.response_format = responseFormat === "b64_json" ? "b64_json" : "url";
        genBody.watermark = optionalBoolean(readParam(nodeData, resolved.params, "watermark"), false);
        genBody.stream = false;
        genBody.enable_thinking = false;
        if (outputFormat && supportsOutputFormat(resolved.card.modelId) && ["png", "jpeg"].includes(outputFormat)) {
          genBody.output_format = outputFormat;
        }
        if (guidanceScale !== undefined && supportsGuidanceScale(resolved.card.modelId)) {
          genBody.guidance_scale = Math.min(10, Math.max(1, guidanceScale));
        }
        if (seed !== undefined && supportsGuidanceScale(resolved.card.modelId)) {
          genBody.seed = Math.min(2147483647, Math.max(-1, Math.trunc(seed)));
        }
      }
    }

    if (resolved.negativePrompt && !isVolcImage) {
      genBody.negative_prompt = resolved.negativePrompt;
    }
    if (imageInputs.length > 0) {
      genBody.image = isVolcImage ? imageInputs : imageInputs.length === 1 ? imageInputs[0] : imageInputs;
    }
    if (resolved.mediaType === "video") {
      genBody.duration = resolved.duration;
      genBody.aspect_ratio = resolved.aspectRatio;
      genBody.resolution = resolved.resolution;
      genBody.video_format = resolved.videoFormat;
    }

    const results = await callProvider(setting, resolved.card, genBody);
    const assets: Asset[] = [];

    for (const result of results) {
      assets.push(
        await saveGeneratedAsset({
          result,
          projectId: body.projectId,
          runId: run.id,
          mediaType: resolved.mediaType,
          prompt: resolved.prompt,
          model: resolved.card.modelId,
          size: resolved.mediaType === "video" ? "1024x576" : resolved.size,
        }),
      );
    }

    await prisma.run.update({
      where: { id: run.id },
      data: {
        status: "completed",
        responseJson: toJson({
          assets: assets.map((asset) => asset.id),
          results,
        }),
      },
    });
    await prisma.workflowNode.update({
      where: { id: body.nodeId },
      data: { status: "completed" },
    });

    return Response.json({
      runId: run.id,
      status: "completed",
      assets: assets.map((asset) => ({ id: asset.id })),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "未知错误";
    await prisma.run.update({
      where: { id: run.id },
      data: {
        status: "failed",
        error: message,
      },
    });
    await prisma.workflowNode.update({
      where: { id: body.nodeId },
      data: { status: "failed" },
    });
    return Response.json({ runId: run.id, status: "failed", error: message }, { status: 400 });
  }
}
