import { randomUUID } from "node:crypto";
import { allowedImageTypes, sanitizeFileName, saveImageVariants } from "@/lib/files";
import { toJson } from "@/lib/json";
import { prisma } from "@/lib/prisma";
import { ensureWorkspace, serializeAsset } from "@/lib/workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const maxFileSize = 12 * 1024 * 1024;
const maxFiles = 12;

export async function POST(request: Request) {
  const { project } = await ensureWorkspace();
  const formData = await request.formData();
  const projectId = String(formData.get("projectId") || project.id);
  const files = formData
    .getAll("files")
    .filter((value): value is File => value instanceof File)
    .slice(0, maxFiles);

  if (files.length === 0) {
    return Response.json({ error: "没有收到图片文件。" }, { status: 400 });
  }

  const created = [];
  for (const file of files) {
    if (!allowedImageTypes.has(file.type)) {
      return Response.json(
        { error: `不支持的图片格式：${file.type || file.name}` },
        { status: 400 },
      );
    }

    if (file.size > maxFileSize) {
      return Response.json(
        { error: `${file.name} 超过 12MB。` },
        { status: 400 },
      );
    }

    const id = randomUUID();
    const buffer = Buffer.from(await file.arrayBuffer());
    const variants = await saveImageVariants(buffer, id);
    const asset = await prisma.asset.create({
      data: {
        id,
        projectId,
        type: "upload",
        filename: `${sanitizeFileName(file.name) || "asset"}.webp`,
        ...variants,
        enabled: true,
        metadata: toJson({
          originalName: file.name,
          originalType: file.type,
          originalSize: file.size,
        }),
      },
    });
    created.push(asset);
  }

  return Response.json(created.map(serializeAsset), { status: 201 });
}
