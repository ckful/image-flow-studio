import type { Setting } from "@prisma/client";
import type { MediaType, ModelCard } from "@/lib/contracts";
import { PROVIDER_LIST } from "@/lib/contracts";
import { decryptSecret } from "@/lib/secret";

export type ProviderGenerationResult = {
  buffer?: Buffer;
  url?: string;
  mime?: string;
  revisedPrompt?: string;
  duration?: number;
  taskId?: string;
};

type ProviderHeaders = Record<string, string>;

type ProviderAdapter = {
  image: (
    baseUrl: string,
    headers: ProviderHeaders,
    body: Record<string, unknown>,
  ) => Promise<ProviderGenerationResult[]>;
  video: (
    baseUrl: string,
    headers: ProviderHeaders,
    body: Record<string, unknown>,
  ) => Promise<ProviderGenerationResult[]>;
};

function getApiKey(setting: Setting, provider: string) {
  if (provider === "volcengine") {
    return decryptSecret({
      apiKeyCiphertext: setting.volcApiKeyCiphertext,
      apiKeyIv: setting.volcApiKeyIv,
      apiKeyTag: setting.volcApiKeyTag,
    });
  }

  return decryptSecret({
    apiKeyCiphertext: setting.customApiKeyCiphertext,
    apiKeyIv: setting.customApiKeyIv,
    apiKeyTag: setting.customApiKeyTag,
  });
}

function getBaseUrl(setting: Setting, card: ModelCard) {
  if (card.apiBaseUrl?.trim()) {
    return card.apiBaseUrl.trim().replace(/\/+$/, "");
  }

  if (card.provider === "custom") {
    return (setting.customApiBaseUrl || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    );
  }

  const info = PROVIDER_LIST.find((p) => p.id === card.provider);
  return (info?.defaultBaseUrl || "https://api.openai.com/v1").replace(
    /\/+$/,
    "",
  );
}

function buildHeaders(apiKey: string) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
}

function normalizeImagePayload(payload: unknown): ProviderGenerationResult[] {
  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("图片接口返回了空结果。");
  }

  return data.map((item: { b64_json?: string; url?: string; revised_prompt?: string }) => {
    if (item.b64_json) {
      return {
        buffer: Buffer.from(item.b64_json, "base64"),
        mime: "image/png",
        revisedPrompt: item.revised_prompt,
      };
    }

    return {
      url: item.url,
      revisedPrompt: item.revised_prompt,
    };
  });
}

async function postJson(
  url: string,
  headers: ProviderHeaders,
  body: Record<string, unknown>,
) {
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? payload?.message ?? `接口请求失败：${response.status}`,
    );
  }
  return payload;
}

function buildVolcContentBody(body: Record<string, unknown>) {
  if (Array.isArray(body.content)) {
    return body;
  }

  const { prompt, image, ...rest } = body;
  const content: Array<Record<string, unknown>> = [];
  const promptText = typeof prompt === "string" ? prompt.trim() : "";
  const images = Array.isArray(image) ? image : image ? [image] : [];

  if (promptText) {
    content.push({ type: "text", text: promptText });
  }

  for (const item of images) {
    if (typeof item === "string" && item.trim()) {
      content.push({
        type: "image_url",
        image_url: { url: item.trim() },
      });
    }
  }

  if (content.length === 0) {
    throw new Error("火山图片生成请求缺少提示词或参考图内容。");
  }

  return {
    ...rest,
    content,
  };
}

async function pollVideoTask(
  baseUrl: string,
  headers: ProviderHeaders,
  taskId: string,
) {
  for (let index = 0; index < 60; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const response = await fetch(`${baseUrl}/videos/results/${taskId}`, {
      headers,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        payload?.error?.message ?? `查询视频任务失败：${response.status}`,
      );
    }

    const status = payload?.data?.status;
    if (status === "succeeded") {
      return {
        url: payload.data.video_url ?? payload.data.url,
        duration: payload.data.duration,
        taskId,
      };
    }
    if (status === "failed") {
      throw new Error("视频任务失败。");
    }
  }

  throw new Error("视频生成超时。");
}

const openAICompatibleAdapter: ProviderAdapter = {
  async image(baseUrl, headers, body) {
    const payload = await postJson(`${baseUrl}/images/generations`, headers, {
      ...body,
      response_format: "b64_json",
    });
    return normalizeImagePayload(payload);
  },

  async video(baseUrl, headers, body) {
    const payload = await postJson(`${baseUrl}/videos/generations`, headers, body);
    const taskId = payload?.data?.task_id ?? payload?.task_id ?? payload?.id;
    const videoUrl =
      payload?.data?.video_url ??
      payload?.data?.url ??
      payload?.video_url ??
      payload?.url;

    if (videoUrl) {
      return [{ url: videoUrl, taskId }];
    }
    if (!taskId) {
      throw new Error("未获取到视频任务 ID 或视频 URL。");
    }

    return [await pollVideoTask(baseUrl, headers, String(taskId))];
  },
};

const volcengineAdapter: ProviderAdapter = {
  async image(baseUrl, headers, body) {
    const payload = await postJson(`${baseUrl}/contents/generations/tasks`, headers, {
      response_format: "url",
      ...buildVolcContentBody(body),
    });
    return normalizeImagePayload(payload);
  },

  async video(baseUrl, headers, body) {
    const payload = await postJson(`${baseUrl}/videos/generations`, headers, body);
    const taskId = payload?.data?.task_id ?? payload?.task_id ?? payload?.id;
    const videoUrl =
      payload?.data?.video_url ??
      payload?.data?.url ??
      payload?.video_url ??
      payload?.url;

    if (videoUrl) {
      return [{ url: videoUrl, taskId }];
    }
    if (!taskId) {
      throw new Error("未获取到视频任务 ID 或视频 URL。");
    }

    return [await pollVideoTask(baseUrl, headers, String(taskId))];
  },
};

const adapters: Record<string, ProviderAdapter> = {
  custom: openAICompatibleAdapter,
  volcengine: volcengineAdapter,
};

export async function callProvider(
  setting: Setting,
  card: ModelCard,
  body: Record<string, unknown>,
) {
  const apiKey = getApiKey(setting, card.provider);
  if (!apiKey) {
    throw new Error(
      `请先在设置中配置${card.provider === "volcengine" ? "火山引擎" : "自定义"}的 API Key。`,
    );
  }

  const adapter = adapters[card.provider] ?? openAICompatibleAdapter;
  const baseUrl = getBaseUrl(setting, card);
  const headers = buildHeaders(apiKey);
  const mediaType: MediaType = card.mediaType;

  return mediaType === "video"
    ? adapter.video(baseUrl, headers, body)
    : adapter.image(baseUrl, headers, body);
}
