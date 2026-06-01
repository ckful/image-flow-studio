import { z } from "zod";
import { encryptSecret } from "@/lib/secret";
import { toJson } from "@/lib/json";
import { prisma } from "@/lib/prisma";
import { ensureWorkspace, serializeSettings } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const modelCardSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  provider: z.enum(["volcengine", "custom"]),
  modelId: z.string().min(1),
  apiBaseUrl: z.string().optional(),
  mediaType: z.enum(["image", "video"]),
  defaultSize: z.string().optional(),
  defaultQuality: z.string().optional(),
  defaultDuration: z.number().optional(),
  defaultAspectRatio: z.string().optional(),
  defaultResolution: z.string().optional(),
  sizeOptions: z.array(z.string()).optional(),
  qualityOptions: z.array(z.string()).optional(),
  customSizeAllowed: z.boolean().optional(),
  customQualityAllowed: z.boolean().optional(),
  sequentialImageGeneration: z.enum(["disabled", "auto"]).optional(),
});

const settingsSchema = z.object({
  customApiBaseUrl: z.string().optional(),
  volcApiKey: z.string().optional(),
  clearVolcApiKey: z.boolean().optional(),
  customApiKey: z.string().optional(),
  clearCustomApiKey: z.boolean().optional(),
  defaultSize: z.string().optional(),
  defaultQuality: z.string().optional(),
  defaultOutputs: z.number().int().min(1).max(4).optional(),
  dailyQuota: z.number().int().min(1).max(1000).optional(),
  defaultParams: z.record(z.string(), z.unknown()).optional(),
  modelCards: z.array(modelCardSchema).optional(),
  workflows: z.array(z.unknown()).optional(),
});

function secretFields(
  apiKey: string | undefined,
  clearKey: boolean | undefined,
) {
  if (clearKey === true) {
    return {
      apiKeyCiphertext: null as string | null,
      apiKeyIv: null as string | null,
      apiKeyTag: null as string | null,
      apiKeyPreview: null as string | null,
    };
  }
  if (apiKey?.trim()) {
    return encryptSecret(apiKey.trim());
  }
  return {};
}

export async function GET() {
  const { settings } = await ensureWorkspace();
  return Response.json(serializeSettings(settings));
}

export async function POST(request: Request) {
  const { settings } = await ensureWorkspace();
  const body = settingsSchema.parse(await request.json());

  const volcUpdate = secretFields(body.volcApiKey, body.clearVolcApiKey);
  const customUpdate = secretFields(body.customApiKey, body.clearCustomApiKey);

  const data: Record<string, unknown> = {};

  if (body.customApiBaseUrl !== undefined) data.customApiBaseUrl = body.customApiBaseUrl;
  if (body.defaultSize !== undefined) data.defaultSize = body.defaultSize;
  if (body.defaultQuality !== undefined) data.defaultQuality = body.defaultQuality;
  if (body.defaultOutputs !== undefined) data.defaultOutputs = body.defaultOutputs;
  if (body.dailyQuota !== undefined) data.dailyQuota = body.dailyQuota;

  if (body.defaultParams) {
    data.defaultParams = toJson(body.defaultParams);
  }

  if (body.modelCards) {
    data.modelCards = toJson(body.modelCards);
  }

  if (body.workflows) {
    data.workflows = toJson(body.workflows);
  }

  for (const [key, value] of Object.entries(volcUpdate)) {
    data[`volc${key.charAt(0).toUpperCase()}${key.slice(1)}`] = value;
  }
  for (const [key, value] of Object.entries(customUpdate)) {
    data[`custom${key.charAt(0).toUpperCase()}${key.slice(1)}`] = value;
  }

  const updated = await prisma.setting.update({
    where: { id: settings.id },
    data,
  });

  return Response.json(serializeSettings(updated));
}
