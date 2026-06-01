import type { MediaType, ModelCard, StudioNodeData } from "@/lib/contracts";
import { findModelCard, normalizeModelId, type ProviderId } from "@/lib/contracts";
export { callProvider } from "@/lib/provider-adapters";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export type ResolvedGenerateRequest = {
  model: string;
  size: string;
  quality: string;
  duration: number;
  aspectRatio: string;
  resolution: string;
  videoFormat: string;
  prompt: string;
  negativePrompt: string;
  params: Record<string, unknown>;
  mediaType: MediaType;
  card: ModelCard;
};

export function resolveGenerateRequest(
  nodeData: StudioNodeData,
  cardList: ModelCard[],
  upstreamPrompt: string,
  upstreamNegative: string,
  upstreamParams: Record<string, unknown>,
): ResolvedGenerateRequest {
  const cardId = nodeData.modelCardId || nodeData.modelId;
  const storedCard = cardId ? findModelCard(String(cardId), cardList) : undefined;

  if (!storedCard) {
    throw new Error("请先在生成节点中选择已保存的模型卡片。");
  }

  const nodeProvider = ((nodeData.provider as ProviderId) ||
    storedCard?.provider ||
    "volcengine") as ProviderId;
  const nodeModelId = storedCard?.modelId || normalizeModelId(String(nodeData.modelId || ""));
  const nodeApiBaseUrl = (nodeData.apiBaseUrl as string) || undefined;
  const nodeMediaType: MediaType =
    (nodeData.mediaType as MediaType) || storedCard?.mediaType || "image";

  if (!nodeModelId) {
    throw new Error("请在生成节点中填写模型 ID。");
  }

  const card: ModelCard = {
    id: storedCard?.id || nodeModelId,
    name: storedCard?.name || nodeModelId,
    provider: nodeProvider,
    modelId: nodeModelId,
    apiBaseUrl: nodeApiBaseUrl || storedCard?.apiBaseUrl,
    mediaType: nodeMediaType,
    defaultSize: storedCard?.defaultSize,
    defaultQuality: storedCard?.defaultQuality,
    defaultDuration: storedCard?.defaultDuration,
    defaultAspectRatio: storedCard?.defaultAspectRatio,
    defaultResolution: storedCard?.defaultResolution,
    sizeOptions: storedCard?.sizeOptions,
    qualityOptions: storedCard?.qualityOptions,
    customSizeAllowed: storedCard?.customSizeAllowed,
    customQualityAllowed: storedCard?.customQualityAllowed,
    sequentialImageGeneration: storedCard?.sequentialImageGeneration,
  };

  const mediaType = card.mediaType;
  const size = String(
    nodeData.size || upstreamParams.size || card.defaultSize || "1024x1024",
  );
  const quality =
    card.qualityOptions !== undefined && card.qualityOptions.length === 0
      ? ""
      : String(
          nodeData.quality ||
            upstreamParams.quality ||
            card.defaultQuality ||
            "standard",
        );
  const duration = clamp(
    Number(nodeData.duration || upstreamParams.duration || card.defaultDuration || 5),
    1,
    30,
  );
  const aspectRatio = String(
    nodeData.aspectRatio ||
      upstreamParams.aspectRatio ||
      card.defaultAspectRatio ||
      "16:9",
  );
  const resolution = String(
    nodeData.resolution ||
      upstreamParams.resolution ||
      card.defaultResolution ||
      "720p",
  );
  const videoFormat = String(nodeData.videoFormat || upstreamParams.videoFormat || "mp4");

  return {
    model: card.modelId,
    size,
    quality,
    duration,
    aspectRatio,
    resolution,
    videoFormat,
    prompt: String(nodeData.prompt || upstreamPrompt || ""),
    negativePrompt: String(nodeData.negativePrompt || upstreamNegative || ""),
    params: { ...upstreamParams },
    mediaType,
    card,
  };
}
