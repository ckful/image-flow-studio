export type MediaType = "image" | "video";
export type SequentialImageGeneration = "disabled" | "auto";

export type ModelCard = {
  id: string;
  name: string;
  provider: ProviderId;
  modelId: string;
  apiBaseUrl?: string;
  mediaType: MediaType;
  defaultSize?: string;
  defaultQuality?: string;
  defaultDuration?: number;
  defaultAspectRatio?: string;
  defaultResolution?: string;
  sizeOptions?: string[];
  qualityOptions?: string[];
  customSizeAllowed?: boolean;
  customQualityAllowed?: boolean;
  sequentialImageGeneration?: SequentialImageGeneration;
};

export type WorkflowSnapshot = {
  id: string;
  name: string;
  nodes: StudioNode[];
  edges: StudioEdge[];
  createdAt: string;
};

export type ProviderId = "volcengine" | "custom";

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  defaultBaseUrl: string;
};

export const PROVIDER_LIST: ProviderInfo[] = [
  {
    id: "volcengine",
    name: "火山引擎",
    defaultBaseUrl: "https://ark.cn-beijing.volces.com/api/v3",
  },
  {
    id: "custom",
    name: "自定义中转站",
    defaultBaseUrl: "https://api.openai.com/v1",
  },
];

export function getProviderInfo(id: ProviderId): ProviderInfo {
  return (
    PROVIDER_LIST.find((p) => p.id === id) ?? PROVIDER_LIST[1]
  );
}

export function getModelsForProvider(
  provider: ProviderId,
  cardList: ModelCard[],
): ModelCard[] {
  return cardList.filter((c) => c.provider === provider);
}

export function getModelsByMediaType(
  cards: ModelCard[],
  mediaType: MediaType,
): ModelCard[] {
  return cards.filter((c) => c.mediaType === mediaType);
}

const modelIdAliases: Record<string, string> = {
  "doubao-seedream-5": "doubao-seedream-5-0-260128",
  "doubao-seedream-5.0": "doubao-seedream-5-0-260128",
  "doubao-seedream-5-0": "doubao-seedream-5-0-260128",
  "doubao-seedream-5.0-lite": "doubao-seedream-5-0-260128",
  "doubao-seedream-5-0-lite": "doubao-seedream-5-0-260128",
  "doubao-seedream-4.5": "doubao-seedream-4-5-251128",
  "doubao-seedream-4-5": "doubao-seedream-4-5-251128",
  "doubao-seedream-4.0": "doubao-seedream-4-0-250828",
  "doubao-seedream-4-0": "doubao-seedream-4-0-250828",
};

export function normalizeModelId(modelId: string) {
  const trimmed = modelId.trim();
  return modelIdAliases[trimmed.toLowerCase()] ?? trimmed;
}

export function findModelCard(
  modelId: string,
  cards: ModelCard[],
): ModelCard | undefined {
  const normalized = normalizeModelId(modelId);
  return cards.find(
    (c) =>
      c.id === modelId ||
      c.modelId === modelId ||
      normalizeModelId(c.modelId) === normalized,
  );
}

export type ModelPreset = {
  name: string;
  modelId: string;
  mediaType: MediaType;
  defaultSize?: string;
  defaultQuality?: string;
  defaultDuration?: number;
  defaultAspectRatio?: string;
  defaultResolution?: string;
  sizeOptions?: string[];
  qualityOptions?: string[];
  customSizeAllowed?: boolean;
  customQualityAllowed?: boolean;
  sequentialImageGeneration?: SequentialImageGeneration;
  description?: string;
};

export const VOLCENGINE_PRESETS: ModelPreset[] = [
  {
    name: "Seedream 5.0 Lite",
    modelId: "doubao-seedream-5-0-260128",
    mediaType: "image",
    defaultSize: "2K",
    sizeOptions: ["2K", "3K", "4K"],
    qualityOptions: [],
    customSizeAllowed: true,
    customQualityAllowed: true,
    sequentialImageGeneration: "disabled",
    description: "轻量新版，支持文生图、单图/多图生图和组图",
  },
  {
    name: "Seedream 4.5",
    modelId: "doubao-seedream-4-5-251128",
    mediaType: "image",
    defaultSize: "2K",
    sizeOptions: ["2K", "4K"],
    qualityOptions: [],
    customSizeAllowed: true,
    customQualityAllowed: true,
    sequentialImageGeneration: "disabled",
    description: "最新模型，支持组图、多图融合、流式输出，画面质量最高",
  },
  {
    name: "Seedream 4.0",
    modelId: "doubao-seedream-4-0-250828",
    mediaType: "image",
    defaultSize: "2K",
    sizeOptions: ["1K", "2K", "4K"],
    qualityOptions: [],
    customSizeAllowed: true,
    customQualityAllowed: true,
    sequentialImageGeneration: "disabled",
    description: "支持组图、多图参考，稳定高效",
  },
  {
    name: "Seedream 3.0 (文生图)",
    modelId: "doubao-seedream-3.0-t2i",
    mediaType: "image",
    defaultSize: "1024x1024",
    sizeOptions: ["512x512", "1024x1024", "2048x2048"],
    qualityOptions: [],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "纯文生图，轻量快速",
  },
  {
    name: "Seedit 3.0 (图编辑)",
    modelId: "doubao-seededit-3.0-i2i",
    mediaType: "image",
    defaultSize: "adaptive",
    sizeOptions: ["adaptive", "1024x1024", "2048x2048"],
    qualityOptions: [],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "图生图编辑，以图改图",
  },
  {
    name: "即梦 4.0",
    modelId: "jimeng-4.0",
    mediaType: "image",
    defaultSize: "2K",
    defaultQuality: "high",
    sizeOptions: ["1024x1024", "2K", "4K"],
    qualityOptions: ["standard", "high", "auto"],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "旗舰文生图，适合海报、地图可视化、矢量风格图",
  },
  {
    name: "即梦 3.5",
    modelId: "jimeng-3.5",
    mediaType: "image",
    defaultSize: "1024x1024",
    defaultQuality: "standard",
    sizeOptions: ["512x512", "768x768", "1024x1024", "1280x1280"],
    qualityOptions: ["standard", "high", "auto"],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "稳定通用文生图",
  },
  {
    name: "即梦写实增强版",
    modelId: "jimeng-realistic",
    mediaType: "image",
    defaultSize: "1024x1024",
    defaultQuality: "high",
    sizeOptions: ["768x768", "1024x1024", "1280x1280", "2K"],
    qualityOptions: ["standard", "high", "auto"],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "写实风格增强",
  },
  {
    name: "即梦二次元/插画版",
    modelId: "jimeng-anime",
    mediaType: "image",
    defaultSize: "1024x1024",
    defaultQuality: "standard",
    sizeOptions: ["768x768", "1024x1024", "1280x1280", "2K"],
    qualityOptions: ["standard", "high", "auto"],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "插画、二次元与风格化制图",
  },
  {
    name: "火山通用图像生成",
    modelId: "volc-image-gen",
    mediaType: "image",
    defaultSize: "1024x1024",
    defaultQuality: "standard",
    sizeOptions: ["512x512", "768x768", "1024x1024", "1280x1280", "1920x1080"],
    qualityOptions: ["standard", "high", "auto"],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "基础批量图像生成",
  },
  {
    name: "Doubao-Seedance-1.5-pro",
    modelId: "doubao-seedance-1.5-pro",
    mediaType: "video",
    defaultDuration: 5,
    defaultAspectRatio: "16:9",
    defaultResolution: "1080p",
    description: "豆包视频生成旗舰模板，适合高质量短片",
  },
  {
    name: "Doubao-Seedance-1.0-pro-fast",
    modelId: "doubao-seedance-1.0-pro-fast",
    mediaType: "video",
    defaultDuration: 5,
    defaultAspectRatio: "16:9",
    defaultResolution: "720p",
    description: "豆包视频生成快速模板，适合快速预览和短视频",
  },
  {
    name: "可灵 AI 旗舰",
    modelId: "kling-1.5-pro",
    mediaType: "video",
    defaultDuration: 5,
    defaultAspectRatio: "16:9",
    defaultResolution: "1080p",
    description: "高质量视频生成",
  },
  {
    name: "可灵 AI 标准版",
    modelId: "kling-1.5-standard",
    mediaType: "video",
    defaultDuration: 5,
    defaultAspectRatio: "16:9",
    defaultResolution: "720p",
    description: "标准视频生成",
  },
];

export const CUSTOM_PRESETS: ModelPreset[] = [
  {
    name: "ChatGPT Image 2",
    modelId: "chatgpt-image-2",
    mediaType: "image",
    defaultSize: "1024x1024",
    defaultQuality: "high",
    sizeOptions: ["512x512", "1024x1024", "1536x1024", "1024x1536"],
    qualityOptions: ["low", "standard", "high", "auto"],
    customSizeAllowed: true,
    customQualityAllowed: true,
    description: "OpenAI 兼容中转常用图像模型",
  },
];

export function enrichModelCard(card: ModelCard): ModelCard {
  const normalizedCard = { ...card, modelId: normalizeModelId(card.modelId) };
  const preset = (normalizedCard.provider === "volcengine" ? VOLCENGINE_PRESETS : CUSTOM_PRESETS).find(
    (item) => item.modelId === normalizedCard.modelId,
  );
  if (!preset) {
    return normalizedCard;
  }

  return {
    ...preset,
    ...normalizedCard,
    defaultSize: normalizedCard.defaultSize ?? preset.defaultSize,
    defaultQuality: normalizedCard.defaultQuality ?? preset.defaultQuality,
    defaultDuration: normalizedCard.defaultDuration ?? preset.defaultDuration,
    defaultAspectRatio: normalizedCard.defaultAspectRatio ?? preset.defaultAspectRatio,
    defaultResolution: normalizedCard.defaultResolution ?? preset.defaultResolution,
    sizeOptions: normalizedCard.sizeOptions ?? preset.sizeOptions,
    qualityOptions: normalizedCard.qualityOptions ?? preset.qualityOptions,
    customSizeAllowed: normalizedCard.customSizeAllowed ?? preset.customSizeAllowed,
    customQualityAllowed: normalizedCard.customQualityAllowed ?? preset.customQualityAllowed,
    sequentialImageGeneration:
      normalizedCard.sequentialImageGeneration ?? preset.sequentialImageGeneration,
  };
}

export const edgeSemantics = [
  "reference",
  "inherit",
  "mask",
  "prompt_append",
  "negative",
  "style",
  "result",
] as const;

export const apiDefaultParams = {
  background: "auto",
  generationPath: "/images/generations",
  editPath: "/images/edits",
  videoPath: "/videos/generations",
  responseFormat: "auto",
  timeoutSeconds: 90,
  maxReferences: 16,
  videoDuration: 5,
  videoAspectRatio: "16:9",
  videoResolution: "720p",
  mockWithoutApiKey: true,
  videoFormat: "mp4",
} as const;

export type EdgeSemantic = (typeof edgeSemantics)[number];

export type StudioSettings = {
  volcApiKeyPreview: string | null;
  customApiBaseUrl: string;
  customApiKeyPreview: string | null;
  defaultSize: string;
  defaultQuality: string;
  defaultOutputs: number;
  dailyQuota: number;
  defaultParams: Record<string, unknown>;
  modelCards: ModelCard[];
  workflows: WorkflowSnapshot[];
};

export type StudioProject = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StudioAsset = {
  id: string;
  projectId: string;
  runId: string | null;
  type: string;
  filename: string;
  path: string;
  thumbPath: string;
  mime: string;
  width: number;
  height: number;
  size: number;
  enabled: boolean;
  favorite: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type StudioNodeData = {
  title?: string;
  prompt?: string;
  negativePrompt?: string;
  message?: string;
  intent?: string;
  assetId?: string;
  assetIds?: string[];
  runId?: string;
  provider?: string;
  modelCardId?: string;
  modelId?: string;
  size?: string;
  quality?: string;
  outputs?: number;
  seed?: string;
  watermark?: boolean;
  outputFormat?: string;
  responseFormat?: string;
  guidanceScale?: number | string;
  stream?: boolean;
  transparent?: boolean;
  lockSubject?: boolean;
  customSizeEnabled?: boolean;
  customQualityEnabled?: boolean;
  sequentialImageGeneration?: SequentialImageGeneration;
  duration?: number;
  aspectRatio?: string;
  resolution?: string;
  videoFormat?: string;
  mediaType?: "image" | "video";
  image?: string;
  video?: string;
  thumb?: string;
  [key: string]: unknown;
};

export type StudioNode = {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: StudioNodeData;
  status: string;
};

export type StudioEdge = {
  id: string;
  source: string;
  target: string;
  type: "semantic";
  data: {
    edgeType: EdgeSemantic;
    note?: string;
    [key: string]: unknown;
  };
};

export type StudioRun = {
  id: string;
  projectId: string;
  nodeId: string;
  status: string;
  requestJson: Record<string, unknown>;
  responseJson: Record<string, unknown> | null;
  cost: number | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WorkspacePayload = {
  settings: StudioSettings;
  project: StudioProject;
  assets: StudioAsset[];
  nodes: StudioNode[];
  edges: StudioEdge[];
  runs: StudioRun[];
};

export type StudioTemplate = {
  id: string;
  name: string;
  projectId: string | null;
  previewAssetId: string | null;
  graph: {
    nodes: StudioNode[];
    edges: StudioEdge[];
  };
  createdAt: string;
};
