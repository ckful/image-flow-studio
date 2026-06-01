import {
  CheckCircle2,
  Download,
  FileText,
  ImageIcon,
  Layers,
  MessageSquare,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { EdgeSemantic, StudioEdge, StudioNode } from "@/lib/contracts";

export const sizeOptions = ["512x512", "768x768", "1024x1024", "1280x1280", "1920x1080", "2K", "4K"];
export const qualityOptions = [
  { value: "standard", label: "standard" },
  { value: "high", label: "high（高质量）" },
  { value: "auto", label: "auto（自动）" },
  { value: "low", label: "low（快速/低成本）" },
];

export const videoAspectRatioOptions = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
export const videoResolutionOptions = ["480p", "720p", "1080p", "2K", "4K"];

export const nodeMeta: Record<string, { label: string; icon: typeof Sparkles; accent: string; palette?: boolean }> = {
  prompt: { label: "提示词", icon: FileText, accent: "border-l-blue-500", palette: true },
  params: { label: "参数", icon: SlidersHorizontal, accent: "border-l-amber-500", palette: true },
  generate: { label: "生成", icon: Sparkles, accent: "border-l-teal-600", palette: true },
  chat: { label: "对话编辑", icon: MessageSquare, accent: "border-l-purple-500", palette: true },
  image_asset: { label: "图片素材", icon: ImageIcon, accent: "border-l-sky-500" },
  edit: { label: "编辑修改", icon: Settings, accent: "border-l-indigo-500" },
  result: { label: "结果", icon: CheckCircle2, accent: "border-l-emerald-500" },
  compare: { label: "对比", icon: Layers, accent: "border-l-rose-500" },
  export: { label: "导出", icon: Download, accent: "border-l-slate-500" },
};

export const semanticMeta: Record<EdgeSemantic, { label: string }> = {
  reference: { label: "参考图" },
  inherit: { label: "继承参数" },
  mask: { label: "遮罩" },
  prompt_append: { label: "追加到提示词" },
  negative: { label: "负向约束" },
  style: { label: "风格参考" },
  result: { label: "链接结果" },
};

export const builtInTemplates = [
  {
    id: "tp-portrait",
    name: "写真风格化",
    category: "图像生成",
    description: "上传一张人像，通过风格描述输出多角度写真。",
    graph: {
      nodes: [
        { id: "a", type: "image_asset", position: { x: 50, y: 60 }, data: { title: "原图" }, status: "idle" },
        { id: "b", type: "prompt", position: { x: 50, y: 200 }, data: { title: "风格", prompt: "电影感写真，柔光镜头，背景虚化" }, status: "idle" },
        { id: "c", type: "generate", position: { x: 400, y: 120 }, data: { title: "生成", lockSubject: true, outputs: 2 }, status: "idle" },
      ] as StudioNode[],
      edges: [
        { id: "e1", source: "a", target: "c", type: "semantic", data: { edgeType: "reference" as const } },
        { id: "e2", source: "b", target: "c", type: "semantic", data: { edgeType: "prompt_append" as const } },
      ] as StudioEdge[],
    },
  },
  {
    id: "tp-concept",
    name: "场景概念图",
    category: "图像生成",
    description: "写一段画面描述 + 风格提示词，输出多张场景概念图。",
    graph: {
      nodes: [
        { id: "a", type: "prompt", position: { x: 40, y: 100 }, data: { title: "描述", prompt: "一座漂浮在云端的赛博朋克城市，霓虹灯交错" }, status: "idle" },
        { id: "b", type: "params", position: { x: 40, y: 260 }, data: { title: "参数", size: "1920x1080", quality: "high" }, status: "idle" },
        { id: "c", type: "generate", position: { x: 420, y: 160 }, data: { title: "生成", outputs: 3 }, status: "idle" },
      ] as StudioNode[],
      edges: [
        { id: "e1", source: "a", target: "c", type: "semantic", data: { edgeType: "prompt_append" as const } },
        { id: "e2", source: "b", target: "c", type: "semantic", data: { edgeType: "inherit" as const } },
      ] as StudioEdge[],
    },
  },
  {
    id: "tp-video-story",
    name: "短视频分镜",
    category: "视频生成",
    description: "设定分镜提示词 → 视频生成，适合短视频叙事。",
    graph: {
      nodes: [
        { id: "a", type: "prompt", position: { x: 40, y: 100 }, data: { title: "分镜描述", prompt: "一束阳光穿过森林雾气，镜头缓慢推进" }, status: "idle" },
        { id: "b", type: "generate", position: { x: 420, y: 100 }, data: { title: "视频生成", duration: 5, aspectRatio: "16:9", resolution: "1080p", videoFormat: "mp4" }, status: "idle" },
      ] as StudioNode[],
      edges: [
        { id: "e1", source: "a", target: "b", type: "semantic", data: { edgeType: "prompt_append" as const } },
      ] as StudioEdge[],
    },
  },
];
