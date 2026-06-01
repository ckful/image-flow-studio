"use client";

import clsx from "clsx";
import {
  FolderOpen,
  GitBranch,
  Globe,
  ImageIcon,
  KeyRound,
  Layers,
  Play,
  Plus,
  Save,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { useState } from "react";
import type {
  EdgeSemantic,
  MediaType,
  ModelCard,
  ModelPreset,
  StudioNodeData,
  StudioRun,
  StudioSettings,
  StudioTemplate,
  WorkflowSnapshot,
} from "@/lib/contracts";
import {
  CUSTOM_PRESETS,
  PROVIDER_LIST,
  VOLCENGINE_PRESETS,
  edgeSemantics,
  type ProviderId,
} from "@/lib/contracts";
import {
  builtInTemplates,
  nodeMeta,
  qualityOptions,
  semanticMeta,
  sizeOptions,
  videoAspectRatioOptions,
  videoResolutionOptions,
} from "@/components/studio/constants";
import {
  ComboInput,
  Field,
  PanelHeading,
  TextArea,
  TextInput,
} from "@/components/studio/ui";
import type { RFEdge, RFNode, TemplateGraph } from "@/components/studio/types";

type ModelCardInput = Pick<
  ModelCard,
  | "name"
  | "modelId"
  | "mediaType"
  | "apiBaseUrl"
  | "defaultSize"
  | "defaultQuality"
  | "defaultDuration"
  | "defaultAspectRatio"
  | "defaultResolution"
  | "sizeOptions"
  | "qualityOptions"
  | "customSizeAllowed"
  | "customQualityAllowed"
  | "sequentialImageGeneration"
>;

function SplitSelect({
  label,
  value,
  presets,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  presets: string[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <div className="flex gap-1.5">
        <input
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-900"
        />
        <select
          className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-600 outline-none hover:bg-slate-100 focus:border-slate-900"
          value={presets.includes(value) ? value : ""}
          onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
        >
          <option value="">快捷</option>
          {presets.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>
    </Field>
  );
}

function SelectWithCustom({
  label,
  value,
  options,
  customEnabled,
  onValueChange,
  onCustomEnabledChange,
}: {
  label: string;
  value: string;
  options: Array<string | { value: string; label: string }>;
  customEnabled: boolean;
  onValueChange: (value: string) => void;
  onCustomEnabledChange: (enabled: boolean) => void;
}) {
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  const selected = normalized.some((option) => option.value === value) ? value : "";

  return (
    <Field label={label}>
      <div className="space-y-2">
        <select
          disabled={customEnabled}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none disabled:bg-slate-100 disabled:text-slate-400 focus:border-slate-900"
          value={selected}
          onChange={(event) => onValueChange(event.target.value)}
        >
          {normalized.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
          <input
            type="checkbox"
            checked={customEnabled}
            onChange={(event) => {
              const enabled = event.target.checked;
              onCustomEnabledChange(enabled);
              if (!enabled && !selected && normalized[0]) {
                onValueChange(normalized[0].value);
              }
            }}
          />
          自定义{label}
        </label>
        {customEnabled ? (
          <TextInput value={value} onChange={(event) => onValueChange(event.target.value)} />
        ) : null}
      </div>
    </Field>
  );
}

export function PropertiesPanel({
  node,
  edge,
  modelCards,
  onNodeChange,
  onEdgeChange,
}: {
  node: RFNode | null;
  edge: RFEdge | null;
  modelCards: ModelCard[];
  onNodeChange: (patch: StudioNodeData) => void;
  onEdgeChange: (type: EdgeSemantic) => void;
}) {
  if (edge) {
    const currentType = (edge.data?.edgeType ?? "reference") as EdgeSemantic;
    return (
      <div className="space-y-4">
        <PanelHeading icon={GitBranch} title="箭头语义" />
        <Field label="功能">
          <select className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900" value={currentType} onChange={(e) => onEdgeChange(e.target.value as EdgeSemantic)}>
            {edgeSemantics.map((type) => <option key={type} value={type}>{semanticMeta[type].label}</option>)}
          </select>
        </Field>
      </div>
    );
  }

  if (!node) {
    return <div className="flex h-full items-center justify-center text-sm text-slate-500">选择节点或箭头</div>;
  }

  const type = node.type ?? "prompt";
  const meta = nodeMeta[type] ?? nodeMeta.prompt;
  const isGenerate = type === "generate";
  const mediaType: MediaType = (node.data.mediaType as MediaType) || "image";
  const compatibleCards = modelCards.filter((c) => c.mediaType === mediaType);
  const selectedCard =
    compatibleCards.find((c) => c.id === node.data.modelCardId) ??
    compatibleCards.find(
      (c) => c.modelId === node.data.modelId && c.provider === node.data.provider,
    );
  const selectedModelValue = selectedCard?.id ?? "";
  const imageSize = String(node.data.size || selectedCard?.defaultSize || "1024x1024");
  const imageQuality = String(
    node.data.quality || selectedCard?.defaultQuality || "standard",
  );
  const videoDuration = Number(
    node.data.duration || selectedCard?.defaultDuration || 5,
  );
  const videoAspectRatio = String(
    node.data.aspectRatio || selectedCard?.defaultAspectRatio || "16:9",
  );
  const videoResolution = String(
    node.data.resolution || selectedCard?.defaultResolution || "720p",
  );
  const cardSizeOptions = selectedCard?.sizeOptions?.length
    ? selectedCard.sizeOptions
    : sizeOptions;
  const cardQualityValues =
    selectedCard?.qualityOptions !== undefined
      ? selectedCard.qualityOptions
      : qualityOptions.map((option) => option.value);
  const cardQualityOptions = cardQualityValues.map((value) => {
    const known = qualityOptions.find((option) => option.value === value);
    return known ?? { value, label: value };
  });
  const customSizeEnabled = Boolean(node.data.customSizeEnabled);
  const customQualityEnabled = Boolean(node.data.customQualityEnabled);
  const hasQualityControl = cardQualityOptions.length > 0;
  const sequentialMode = String(
    node.data.sequentialImageGeneration ||
      selectedCard?.sequentialImageGeneration ||
      "disabled",
  );
  const selectedModelId = selectedCard?.modelId ?? String(node.data.modelId || "");
  const isVolcImageGenerate = isGenerate && mediaType === "image" && selectedCard?.provider === "volcengine";
  const supportsVolcOutputFormat = isVolcImageGenerate && selectedModelId.includes("seedream-5-0");
  const supportsVolcGuidanceScale =
    isVolcImageGenerate && (selectedModelId.includes("seedream-3.0") || selectedModelId.includes("seededit-3.0"));
  const responseFormat = String(node.data.responseFormat || "url");
  const outputFormat = String(node.data.outputFormat || "png");
  const watermark = node.data.watermark === true;

  return (
    <div className="min-w-0 space-y-4">
      <PanelHeading icon={meta.icon} title={String(node.data.title || meta.label)} />
      <Field label="标题">
        <TextInput value={String(node.data.title || "")} onChange={(e) => onNodeChange({ title: e.target.value })} />
      </Field>

      {isGenerate ? (
        <>
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
              <button
                type="button"
                className={clsx("flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-bold transition", mediaType === "image" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                onClick={() =>
                  onNodeChange({
                    mediaType: "image",
                    modelCardId: "",
                    modelId: "",
                    size: "1024x1024",
                    quality: "standard",
                  })
                }
              >
                <ImageIcon className="h-3.5 w-3.5" /> 生图
              </button>
              <button
                type="button"
                className={clsx("flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-bold transition", mediaType === "video" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                onClick={() =>
                  onNodeChange({
                    mediaType: "video",
                    modelCardId: "",
                    modelId: "",
                    duration: 5,
                    aspectRatio: "16:9",
                    resolution: "720p",
                    videoFormat: "mp4",
                  })
                }
              >
                <Video className="h-3.5 w-3.5" /> 生视频
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-950">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-sm font-bold text-slate-950">模型配置</span>
            </div>
            <div className="space-y-3 p-4">
              <Field label="选择已保存的模型">
                <select
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                  value={selectedModelValue}
                  onChange={(e) => {
                    const card = compatibleCards.find((c) => c.id === e.target.value);
                    if (card) {
                      onNodeChange({
                        provider: card.provider,
                        modelCardId: card.id,
                        modelId: card.modelId,
                        apiBaseUrl: card.apiBaseUrl ?? "",
                        mediaType: card.mediaType,
                        size: card.mediaType === "image" ? card.defaultSize || "1024x1024" : node.data.size,
                        quality: card.mediaType === "image" ? card.defaultQuality || "" : node.data.quality,
                        duration: card.mediaType === "video" ? card.defaultDuration || 5 : node.data.duration,
                        aspectRatio: card.mediaType === "video" ? card.defaultAspectRatio || "16:9" : node.data.aspectRatio,
                        resolution: card.mediaType === "video" ? card.defaultResolution || "720p" : node.data.resolution,
                        videoFormat: card.mediaType === "video" ? node.data.videoFormat || "mp4" : node.data.videoFormat,
                        sequentialImageGeneration: card.mediaType === "image" ? card.sequentialImageGeneration || "disabled" : node.data.sequentialImageGeneration,
                        customSizeEnabled: false,
                        customQualityEnabled: false,
                      });
                    }
                  }}
                >
                  <option value="">-- 请选择已保存模型 --</option>
                  {compatibleCards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name} ({card.provider === "volcengine" ? "火山" : "自定义"}{card.mediaType === "video" ? "·视频" : ""})
                    </option>
                  ))}
                </select>
                {compatibleCards.length === 0 ? (
                  <p className="mt-1 text-[10px] text-amber-600">
                    暂无与此节点类型匹配的模型，请在「设置 &gt; 模型管理」中添加
                  </p>
                ) : !selectedCard ? (
                  <p className="mt-1 text-[10px] text-amber-600">
                    生成节点现在只能使用已保存的模型卡片。
                  </p>
                ) : null}
              </Field>
            </div>
          </div>
        </>
      ) : null}

      {type === "prompt" || type === "generate" ? (
        <>
          <Field label={isGenerate && mediaType === "video" ? "视频描述" : "提示词"}>
            <TextArea value={String(node.data.prompt || "")} onChange={(e) => onNodeChange({ prompt: e.target.value })} />
          </Field>
          <Field label="负向约束">
            <TextArea className="min-h-20" value={String(node.data.negativePrompt || "")} onChange={(e) => onNodeChange({ negativePrompt: e.target.value })} />
          </Field>
        </>
      ) : null}

      {type === "chat" ? (
        <Field label="修改内容">
          <TextArea value={String(node.data.message || "")} onChange={(e) => onNodeChange({ message: e.target.value })} />
        </Field>
      ) : null}

      {type === "params" || (type === "generate" && mediaType === "image") ? (
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            <ImageIcon className="h-4 w-4 text-slate-500" />
            <span className="text-sm font-bold text-slate-950">图像参数</span>
          </div>
          <div className="grid grid-cols-2 gap-3 p-4">
            <SelectWithCustom
              label="尺寸"
              value={imageSize}
              options={cardSizeOptions}
              customEnabled={customSizeEnabled}
              onValueChange={(v) => onNodeChange({ size: v })}
              onCustomEnabledChange={(enabled) => onNodeChange({ customSizeEnabled: enabled })}
            />
            <Field label={isGenerate && sequentialMode === "auto" ? "最多张数" : "数量"}>
              <TextInput
                type="number"
                min={1}
                max={isGenerate && sequentialMode !== "auto" ? 1 : 15}
                value={Number(node.data.outputs || (isGenerate && sequentialMode === "auto" ? 15 : 1))}
                onChange={(e) => onNodeChange({ outputs: Number(e.target.value) })}
              />
            </Field>
            {hasQualityControl ? (
              <SelectWithCustom
                label="质量"
                value={imageQuality}
                options={cardQualityOptions}
                customEnabled={customQualityEnabled}
                onValueChange={(v) => onNodeChange({ quality: v })}
                onCustomEnabledChange={(enabled) => onNodeChange({ customQualityEnabled: enabled })}
              />
            ) : null}
            <Field label="种子（可选）">
              <TextInput value={String(node.data.seed || "")} onChange={(e) => onNodeChange({ seed: e.target.value })} />
            </Field>
            {isGenerate ? (
              <Field label="生成模式">
                <select
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                  value={sequentialMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as StudioNodeData["sequentialImageGeneration"];
                    onNodeChange({
                      sequentialImageGeneration: nextMode,
                      outputs: nextMode === "auto" ? 15 : 1,
                    });
                  }}
                >
                  <option value="disabled">生成单图</option>
                  <option value="auto">生成组图</option>
                </select>
              </Field>
            ) : null}
            {isVolcImageGenerate ? (
              <>
                <Field label="返回格式">
                  <select
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                    value={responseFormat}
                    onChange={(e) => onNodeChange({ responseFormat: e.target.value })}
                  >
                    <option value="url">url（下载链接）</option>
                    <option value="b64_json">b64_json（Base64）</option>
                  </select>
                </Field>
                <Field label="水印">
                  <select
                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                    value={watermark ? "true" : "false"}
                    onChange={(e) => onNodeChange({ watermark: e.target.value === "true" })}
                  >
                    <option value="false">不添加水印</option>
                    <option value="true">添加 AI 水印</option>
                  </select>
                </Field>
                {supportsVolcOutputFormat ? (
                  <Field label="输出格式">
                    <select
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                      value={outputFormat}
                      onChange={(e) => onNodeChange({ outputFormat: e.target.value })}
                    >
                      <option value="png">png</option>
                      <option value="jpeg">jpeg</option>
                    </select>
                  </Field>
                ) : null}
                {supportsVolcGuidanceScale ? (
                  <Field label="文本权重">
                    <TextInput
                      type="number"
                      min={1}
                      max={10}
                      step={0.1}
                      value={String(node.data.guidanceScale || "")}
                      onChange={(e) => onNodeChange({ guidanceScale: e.target.value })}
                    />
                  </Field>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {type === "generate" && mediaType === "video" ? (
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            <Video className="h-4 w-4 text-slate-500" />
            <span className="text-sm font-bold text-slate-950">视频参数</span>
          </div>
          <div className="grid grid-cols-2 gap-3 p-4">
            <Field label="时长（秒）">
              <TextInput type="number" min={1} max={30} value={videoDuration} onChange={(e) => onNodeChange({ duration: Number(e.target.value) })} />
            </Field>
            <Field label="输出格式">
              <select className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900" value={String(node.data.videoFormat || "mp4")} onChange={(e) => onNodeChange({ videoFormat: e.target.value })}>
                <option value="mp4">MP4</option>
                <option value="webm">WebM</option>
              </select>
            </Field>
            <SplitSelect label="画面比例" value={videoAspectRatio} presets={[...videoAspectRatioOptions]} onChange={(v) => onNodeChange({ aspectRatio: v })} />
            <SplitSelect label="清晰度" value={videoResolution} presets={[...videoResolutionOptions]} onChange={(v) => onNodeChange({ resolution: v })} />
          </div>
        </div>
      ) : null}

      {isGenerate ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-3">
          <p className="text-xs text-slate-500">
            {mediaType === "video" ? "将图片生成节点的输出接入此节点，可作为视频的首帧或尾帧参考。" : "生成图片后，可切换上方模式，将图片作为视频的首帧继续创作。"}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function RunsPanel({ runs }: { runs: StudioRun[] }) {
  return (
    <div className="space-y-4">
      <PanelHeading icon={Play} title="运行历史" />
      {runs.length === 0 ? <p className="text-sm text-slate-500">暂无运行记录。</p> : null}
      <div className="space-y-2">
        {runs.map((run) => (
          <div key={run.id} className="rounded-md border border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <span className={clsx("text-xs font-semibold", run.status === "completed" ? "text-emerald-700" : run.status === "failed" ? "text-red-600" : "text-amber-600")}>
                {run.status === "completed" ? "完成" : run.status === "failed" ? "失败" : run.status}
              </span>
              <span className="text-[10px] text-slate-400">{new Date(run.createdAt).toLocaleString()}</span>
            </div>
            {run.error ? <p className="mt-1 break-words font-mono text-[11px] leading-5 text-red-500">{run.error}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({
  settings,
  volcApiKeyDraft,
  customApiKeyDraft,
  onVolcApiKeyDraft,
  onCustomApiKeyDraft,
  onChange,
  onSave,
}: {
  settings: StudioSettings;
  volcApiKeyDraft: string;
  customApiKeyDraft: string;
  onVolcApiKeyDraft: (v: string) => void;
  onCustomApiKeyDraft: (v: string) => void;
  onChange: (s: StudioSettings) => void;
  onSave: () => void;
}) {
  const modelCards = settings.modelCards ?? [];

  const providerCards = PROVIDER_LIST.map((p) => ({
    ...p,
    cards: modelCards.filter((c) => c.provider === p.id),
    apiKeyDraft: p.id === "volcengine" ? volcApiKeyDraft : customApiKeyDraft,
    onApiKeyDraft: p.id === "volcengine" ? onVolcApiKeyDraft : onCustomApiKeyDraft,
    apiKeyPreview: p.id === "volcengine" ? settings.volcApiKeyPreview : settings.customApiKeyPreview,
    showBaseUrl: p.id === "custom",
  }));

  const removeCard = (cardId: string) => {
    onChange({ ...settings, modelCards: modelCards.filter((c) => c.id !== cardId) });
  };

  const addCard = (provider: ProviderId, input: ModelCardInput) => {
    const name = input.name.trim();
    const modelId = input.modelId.trim();
    if (!name || !modelId) return;
    if (modelCards.some((c) => c.provider === provider && c.modelId === modelId)) return;
    onChange({
      ...settings,
      modelCards: [
        ...modelCards,
        {
          ...input,
          id: crypto.randomUUID(),
          name,
          provider,
          modelId,
          apiBaseUrl: input.apiBaseUrl?.trim() || undefined,
        },
      ],
    });
  };

  return (
    <div className="min-w-0 space-y-4">
      <PanelHeading icon={KeyRound} title="模型管理" />

      {modelCards.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
          <KeyRound className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-600">还没有模型</p>
          <p className="mt-1 text-xs text-slate-500">请在下方 Provider 卡片中添加模型</p>
        </div>
      ) : null}

      {providerCards.map((pc) => (
        <ProviderCard
          key={pc.id}
          icon={pc.id === "volcengine" ? Sparkles : Globe}
          name={pc.name}
          apiKeyDraft={pc.apiKeyDraft}
          onApiKeyDraft={pc.onApiKeyDraft}
          apiKeyPreview={pc.apiKeyPreview}
          showBaseUrl={pc.showBaseUrl}
          baseUrl={settings.customApiBaseUrl}
          onBaseUrlChange={(url) => onChange({ ...settings, customApiBaseUrl: url })}
          cards={pc.cards}
          onRemoveCard={removeCard}
          onAddCard={(input) => addCard(pc.id, input)}
          presets={pc.id === "volcengine" ? VOLCENGINE_PRESETS : CUSTOM_PRESETS}
        />
      ))}

      <button type="button" className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800" onClick={onSave}>
        <Save className="h-4 w-4" /> 保存设置
      </button>
    </div>
  );
}

function ProviderCard({
  icon: Icon,
  name,
  apiKeyDraft,
  onApiKeyDraft,
  apiKeyPreview,
  showBaseUrl,
  baseUrl,
  onBaseUrlChange,
  cards,
  onRemoveCard,
  onAddCard,
  presets,
}: {
  icon: typeof Sparkles;
  name: string;
  apiKeyDraft: string;
  onApiKeyDraft: (v: string) => void;
  apiKeyPreview: string | null;
  showBaseUrl: boolean;
  baseUrl: string;
  onBaseUrlChange: (url: string) => void;
  cards: ModelCard[];
  onRemoveCard: (id: string) => void;
  onAddCard: (input: ModelCardInput) => void;
  presets?: ModelPreset[];
}) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newModelId, setNewModelId] = useState("");
  const [newMediaType, setNewMediaType] = useState<MediaType>("image");
  const [newBaseUrl, setNewBaseUrl] = useState("");
  const [newDefaultSize, setNewDefaultSize] = useState("1024x1024");
  const [newDefaultQuality, setNewDefaultQuality] = useState("standard");
  const [newDefaultDuration, setNewDefaultDuration] = useState(5);
  const [newDefaultAspectRatio, setNewDefaultAspectRatio] = useState("16:9");
  const [newDefaultResolution, setNewDefaultResolution] = useState("720p");

  const handleAdd = () => {
    if (!newName.trim() || !newModelId.trim()) return;
    onAddCard({
      name: newName,
      modelId: newModelId,
      mediaType: newMediaType,
      apiBaseUrl: newBaseUrl || undefined,
      defaultSize: newMediaType === "image" ? newDefaultSize : undefined,
      defaultQuality: newMediaType === "image" ? newDefaultQuality : undefined,
      sizeOptions: newMediaType === "image" ? sizeOptions : undefined,
      qualityOptions: newMediaType === "image" ? qualityOptions.map((option) => option.value) : undefined,
      customSizeAllowed: newMediaType === "image",
      customQualityAllowed: newMediaType === "image",
      sequentialImageGeneration: newMediaType === "image" ? "disabled" : undefined,
      defaultDuration: newMediaType === "video" ? newDefaultDuration : undefined,
      defaultAspectRatio: newMediaType === "video" ? newDefaultAspectRatio : undefined,
      defaultResolution: newMediaType === "video" ? newDefaultResolution : undefined,
    });
    setNewName("");
    setNewModelId("");
    setNewBaseUrl("");
    setNewMediaType("image");
    setNewDefaultSize("1024x1024");
    setNewDefaultQuality("standard");
    setNewDefaultDuration(5);
    setNewDefaultAspectRatio("16:9");
    setNewDefaultResolution("720p");
    setAdding(false);
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-950">
          <Icon className="h-4 w-4 text-white" />
        </div>
        <span className="text-sm font-bold text-slate-950">{name}</span>
      </div>

      <div className="space-y-3 p-4">
        {showBaseUrl ? (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">API Base URL</label>
            <TextInput value={baseUrl} placeholder="https://api.openai.com/v1" onChange={(e) => onBaseUrlChange(e.target.value)} />
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-500">API Key</label>
          <TextInput type="password" value={apiKeyDraft} placeholder={apiKeyPreview ?? "未设置"} onChange={(e) => onApiKeyDraft(e.target.value)} />
        </div>

        {cards.length > 0 ? (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-[11px] font-semibold text-slate-500">模型卡片</label>
              <span className="text-[11px] text-slate-400">{cards.length} 个</span>
            </div>
            <div className="space-y-1">
              {cards.map((card) => {
                const defaults =
                  card.mediaType === "video"
                    ? [card.defaultDuration ? `${card.defaultDuration}s` : null, card.defaultAspectRatio, card.defaultResolution].filter(Boolean).join(" / ")
                    : [card.defaultSize, card.defaultQuality].filter(Boolean).join(" / ");
                return (
                  <div key={card.id} className="flex items-start gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">{card.name}</span>
                        <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">{card.mediaType === "video" ? "视频" : "图片"}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[10px] text-slate-400">
                        {card.modelId}{defaults ? ` · ${defaults}` : ""}
                      </p>
                    </div>
                    <button type="button" className="ml-1 shrink-0 rounded p-0.5 text-slate-400 hover:text-red-500" onClick={() => onRemoveCard(card.id)} title="移除">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {presets && presets.length > 0 ? (
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-slate-500">快速添加模板</label>
            <div className="space-y-1">
              {presets.map((preset) => {
                const alreadyAdded = cards.some((c) => c.modelId === preset.modelId);
                return (
                  <button
                    key={preset.modelId}
                    type="button"
                    className={clsx("w-full rounded-md border px-3 py-2 text-left transition", alreadyAdded ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50")}
                    onClick={() => {
                      if (!alreadyAdded) {
                        onAddCard(preset);
                      }
                    }}
                    title={preset.description}
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-xs font-semibold text-slate-800">{preset.name}</span>
                      <span className={clsx("text-[10px] font-semibold", alreadyAdded ? "text-emerald-600" : "text-slate-400")}>
                        {alreadyAdded ? "已添加" : "点击添加"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-slate-500">{preset.modelId}{preset.description ? ` · ${preset.description}` : ""}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {adding ? (
          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-semibold text-slate-600">新建模型卡片</div>
            <TextInput value={newName} placeholder="卡片名称，如 我的豆包" onChange={(e) => setNewName(e.target.value)} />
            <TextInput value={newModelId} placeholder="模型 ID，如 doubao-seedream-4-5-251128" onChange={(e) => setNewModelId(e.target.value)} />
            <select className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none" value={newMediaType} onChange={(e) => setNewMediaType(e.target.value as MediaType)}>
              <option value="image">图片生成</option>
              <option value="video">视频生成</option>
            </select>
            {newMediaType === "image" ? (
              <div className="grid grid-cols-2 gap-2">
                <Field label="默认尺寸">
                  <ComboInput
                    options={sizeOptions}
                    value={newDefaultSize}
                    onValueChange={setNewDefaultSize}
                    layout="stacked"
                  />
                </Field>
                <Field label="默认质量">
                  <ComboInput
                    options={qualityOptions}
                    value={newDefaultQuality}
                    onValueChange={setNewDefaultQuality}
                    layout="stacked"
                  />
                </Field>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Field label="默认秒数">
                  <TextInput type="number" min={1} max={30} value={newDefaultDuration} onChange={(e) => setNewDefaultDuration(Number(e.target.value))} />
                </Field>
                <Field label="默认比例">
                  <ComboInput
                    options={videoAspectRatioOptions}
                    value={newDefaultAspectRatio}
                    onValueChange={setNewDefaultAspectRatio}
                    layout="stacked"
                  />
                </Field>
                <Field label="默认清晰度">
                  <ComboInput
                    options={videoResolutionOptions}
                    value={newDefaultResolution}
                    onValueChange={setNewDefaultResolution}
                    layout="stacked"
                  />
                </Field>
              </div>
            )}
            {showBaseUrl ? <TextInput value={newBaseUrl} placeholder="自定义 Base URL（可选）" onChange={(e) => setNewBaseUrl(e.target.value)} /> : null}
            <div className="flex gap-2">
              <button type="button" className="flex-1 rounded-md bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800" onClick={handleAdd}>确认添加</button>
              <button type="button" className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100" onClick={() => setAdding(false)}>取消</button>
            </div>
          </div>
        ) : (
          <button type="button" className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-slate-400" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" /> 新建模型卡片
          </button>
        )}
      </div>
    </div>
  );
}

export function WorkflowsPanel({
  workflows,
  onSave,
  onLoad,
  onDelete,
}: {
  workflows: WorkflowSnapshot[];
  onSave: () => void;
  onLoad: (snap: WorkflowSnapshot) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <PanelHeading icon={FolderOpen} title="工作流暂存" />
      <button type="button" className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800" onClick={onSave}>
        <Save className="h-4 w-4" /> 保存当前画布
      </button>

      {workflows.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 p-6 text-center">
          <FolderOpen className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-600">暂无工作流</p>
          <p className="mt-1 text-xs text-slate-500">保存当前画布为工作流，方便快速切换</p>
        </div>
      ) : null}

      <div className="space-y-2">
        {workflows.map((wf) => (
          <div key={wf.id} className="rounded-md border border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <h4 className="truncate text-sm font-bold">{wf.name}</h4>
                <p className="text-[11px] text-slate-500">{wf.nodes.length} 节点 · {wf.edges.length} 连线 · {new Date(wf.createdAt).toLocaleDateString()}</p>
              </div>
              <div className="flex gap-1">
                <button type="button" className="rounded bg-slate-950 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-800" onClick={() => onLoad(wf)}>加载</button>
                <button type="button" className="rounded p-1 text-slate-400 hover:text-red-500" onClick={() => onDelete(wf.id)}><X className="h-3 w-3" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TemplatesPanel({
  builtIns,
  templates,
  templateName,
  onTemplateName,
  onApply,
  onSave,
}: {
  builtIns: typeof builtInTemplates;
  templates: StudioTemplate[];
  templateName: string;
  onTemplateName: (v: string) => void;
  onApply: (graph: TemplateGraph) => void;
  onSave: () => void;
}) {
  return (
    <div className="space-y-5">
      <PanelHeading icon={Layers} title="模板" />
      <div className="space-y-2">
        <Field label="保存当前画布">
          <TextInput value={templateName} placeholder="例如：我的产品海报流程" onChange={(e) => onTemplateName(e.target.value)} />
        </Field>
        <button type="button" className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400" onClick={onSave}>
          <Save className="h-4 w-4" /> 保存为模板
        </button>
      </div>
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">内置模板</h3>
        {builtIns.map((t) => (
          <TemplateCard key={t.id} title={t.name} meta={t.category} description={t.description} onApply={() => onApply(t.graph)} />
        ))}
      </section>
      <section className="space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">我的模板</h3>
        {templates.map((t) => (
          <TemplateCard key={t.id} title={t.name} meta={new Date(t.createdAt).toLocaleDateString()} description={`${t.graph.nodes.length} 节点 · ${t.graph.edges.length} 连接`} onApply={() => onApply(t.graph)} />
        ))}
        {templates.length === 0 ? <div className="rounded-md border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">暂无自定义模板</div> : null}
      </section>
    </div>
  );
}

function TemplateCard({ title, meta, description, onApply }: { title: string; meta: string; description: string; onApply: () => void }) {
  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="mb-1 flex items-center justify-between gap-3">
        <div className="min-w-0"><h4 className="truncate text-sm font-bold">{title}</h4><p className="text-[11px] font-semibold text-teal-700">{meta}</p></div>
        <button type="button" className="inline-flex items-center gap-1 rounded-md bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800" onClick={onApply}><Play className="h-3 w-3" /> 套用</button>
      </div>
      <p className="text-xs leading-5 text-slate-600">{description}</p>
    </div>
  );
}
