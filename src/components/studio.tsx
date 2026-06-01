"use client";

import {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type ReactFlowInstance,
  addEdge,
  getBezierPath,
  useEdgesState,
  useNodesState,
  type Connection,
  type EdgeProps,
  type NodeProps,
} from "@xyflow/react";
import clsx from "clsx";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eraser,
  Eye,
  Folder,
  FolderOpen,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  PanelRight,
  Play,
  Save,
  Settings,
  Trash2,
  Upload,
  Video,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import type {
  EdgeSemantic,
  StudioAsset,
  StudioNodeData,
  StudioProject,
  StudioRun,
  StudioSettings,
  StudioTemplate,
  WorkflowSnapshot,
  WorkspacePayload,
} from "@/lib/contracts";
import { edgeSemantics } from "@/lib/contracts";
import { builtInTemplates, nodeMeta, semanticMeta } from "@/components/studio/constants";
import {
  ClearCanvasModal,
  ConfirmTemplateModal,
  TutorialModal,
} from "@/components/studio/modals";
import {
  PropertiesPanel,
  RunsPanel,
  SettingsPanel,
  TemplatesPanel,
  WorkflowsPanel,
} from "@/components/studio/panels";
import type {
  RFEdge,
  RFNode,
  RightPanel,
  TemplateGraph,
} from "@/components/studio/types";

function request<T>(url: string, init?: RequestInit) {
  return fetch(url, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  }).then(async (response) => {
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error ?? `请求失败：${response.status}`);
    return payload as T;
  });
}

function WorkflowNodeCard({ data, type, selected }: NodeProps<RFNode>) {
  const meta = nodeMeta[type ?? "prompt"] ?? nodeMeta.prompt;
  const Icon = meta.icon;
  const status = String(data.status ?? "idle");
  const video = typeof data.video === "string" ? data.video : null;
  const image = typeof data.thumb === "string" ? data.thumb : data.image;

  return (
    <div className={clsx("min-h-[112px] w-[238px] border-l-4 bg-white text-slate-900 shadow-sm ring-1 ring-slate-200", "rounded-md transition", meta.accent, selected && "shadow-lg ring-2 ring-teal-500")}>
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
        <Icon className="h-4 w-4 shrink-0 text-slate-500" />
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{String(data.title || meta.label)}</span>
        {selected ? <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700">已选中</span> : null}
        {status === "generating" ? <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" /> : null}
        {status === "completed" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : null}
      </div>
      <div className="min-h-0 space-y-1.5 px-3 py-2 text-xs">
        {data.prompt ? <p className="line-clamp-2 text-slate-600">{String(data.prompt)}</p> : null}
        {data.message ? <p className="line-clamp-2 text-purple-700">{String(data.message)}</p> : null}
        {image ? <img src={String(image)} alt="" className="mt-1 h-24 w-full rounded border border-slate-200 bg-slate-50 object-contain" /> : null}
        {video ? <video src={String(video)} className="mt-1 h-24 w-full rounded border border-slate-200 bg-slate-950 object-contain" muted /> : null}
        {(data.modelCardId || data.modelId) ? <p className="text-[10px] text-slate-400">模型: {String(data.modelCardId || data.modelId)}</p> : null}
      </div>
      <Handle type="target" position={Position.Left} className="!h-3 !w-3 !border-2 !border-white !bg-slate-400" />
      <Handle type="source" position={Position.Right} className="!h-3 !w-3 !border-2 !border-white !bg-slate-400" />
    </div>
  );
}

function EdgeCard({
  id,
  sourceX, sourceY,
  targetX, targetY,
  sourcePosition, targetPosition,
  selected,
  data,
  markerEnd,
}: EdgeProps) {
  const [path, labelX, labelY] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const label = semanticMeta[(data?.edgeType as EdgeSemantic) ?? "reference"]?.label ?? "参考图";

  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} className={selected ? "!stroke-slate-900" : "!stroke-slate-400"} />
      <EdgeLabelRenderer>
        <div
          className="absolute rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 shadow-sm ring-1 ring-slate-200"
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`, pointerEvents: "all" }}
        >
          {label}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const reactFlowNodeTypes = {
  prompt: WorkflowNodeCard,
  params: WorkflowNodeCard,
  generate: WorkflowNodeCard,
  chat: WorkflowNodeCard,
  edit: WorkflowNodeCard,
  result: WorkflowNodeCard,
  compare: WorkflowNodeCard,
  image_asset: WorkflowNodeCard,
  export: WorkflowNodeCard,
};

const edgeTypes = { semantic: EdgeCard };

type AssetFolder = {
  id: string;
  title: string;
  subtitle: string;
  kind: "generated" | "upload" | "legacy";
  createdAt: string;
  assets: StudioAsset[];
};

function formatAssetFolderTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "未知时间";
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function assetTypeLabel(asset: StudioAsset) {
  if (asset.type === "upload") return "上传";
  if (asset.type === "video" || asset.mime.startsWith("video/")) return "视频";
  return "图片";
}

function defaultEdgeSemantic(sourceType?: string, targetType?: string): EdgeSemantic {
  if (sourceType === "prompt" || sourceType === "chat") {
    return "prompt_append";
  }
  if (sourceType === "params") {
    return "inherit";
  }
  if (sourceType === "image_asset" || sourceType === "result") {
    return "reference";
  }
  if (targetType === "generate") {
    return "reference";
  }
  return "reference";
}

function graphPayload(nodes: RFNode[], edges: RFEdge[]) {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type ?? "prompt",
      position: n.position,
      data: n.data,
      status: n.status ?? "idle",
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      data: e.data ?? { edgeType: "reference" },
    })),
  };
}

export default function Studio() {
  const [loading, setLoading] = useState(true);
  const [nodes, setNodes, onNodesChange] = useNodesState<RFNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<RFEdge>([]);
  const [settings, setSettings] = useState<StudioSettings | null>(null);
  const [project, setProject] = useState<StudioProject | null>(null);
  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [runs, setRuns] = useState<StudioRun[]>([]);
  const [templates, setTemplates] = useState<StudioTemplate[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"all" | "upload" | "image" | "video">("all");
  const [panel, setPanel] = useState<RightPanel>("properties");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [volcApiKeyDraft, setVolcApiKeyDraft] = useState("");
  const [customApiKeyDraft, setCustomApiKeyDraft] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<TemplateGraph | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [previewAsset, setPreviewAsset] = useState<StudioAsset | null>(null);
  const [collapsedAssetFolders, setCollapsedAssetFolders] = useState<Record<string, boolean>>({});
  const [flowInstance, setFlowInstance] = useState<ReactFlowInstance<RFNode, RFEdge> | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const autosaveReady = useRef(false);

  const rightTabs: Array<{ key: RightPanel; icon: LucideIcon; label: string }> = [
    { key: "properties", icon: Settings, label: "属性" },
    { key: "workflows", icon: FolderOpen, label: "工作流" },
    { key: "templates", icon: Layers, label: "模板" },
    { key: "settings", icon: KeyRound, label: "设置" },
    { key: "runs", icon: Play, label: "运行" },
  ];

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedNodeId) ?? null, [nodes, selectedNodeId]);
  const selectedEdge = useMemo(() => edges.find((e) => e.id === selectedEdgeId) ?? null, [edges, selectedEdgeId]);
  const flowNodes = useMemo(
    () => nodes.map((node) => ({ ...node, selected: node.id === selectedNodeId })),
    [nodes, selectedNodeId],
  );
  const flowEdges = useMemo(
    () => edges.map((edge) => ({ ...edge, selected: edge.id === selectedEdgeId })),
    [edges, selectedEdgeId],
  );
  const hasSelection = Boolean(selectedNodeId || selectedEdgeId);

  const loadWorkspace = useCallback(async () => {
    try {
      const payload = await request<WorkspacePayload>("/api/bootstrap");
      setSettings(payload.settings);
      setProject(payload.project);
      setAssets(payload.assets);
      setRuns(payload.runs);
      setNodes(payload.nodes.map((n) => ({ ...n, data: { ...n.data } })));
      setEdges(payload.edges.map((e) => ({ ...e, type: "semantic" as const, markerEnd: { type: MarkerType.ArrowClosed } })));
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      autosaveReady.current = true;
      setLoading(false);
      return payload;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "加载失败");
      setLoading(false);
      return null;
    }
  }, [setEdges, setNodes]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkspace();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadWorkspace]);

  useEffect(() => {
    const templatesRequest = request<StudioTemplate[]>("/api/templates");
    templatesRequest.then(setTemplates).catch(() => {});
  }, []);

  const saveGraphSnapshot = useCallback(async (nextNodes: RFNode[], nextEdges: RFEdge[]) => {
    if (!project) return;
    setSaving(true);
    try {
      await request(`/api/projects/${project.id}/graph`, {
        method: "PUT",
        body: JSON.stringify(graphPayload(nextNodes, nextEdges)),
      });
    } finally {
      setSaving(false);
    }
  }, [project]);

  const saveGraph = useCallback(async () => {
    await saveGraphSnapshot(nodes, edges);
  }, [edges, nodes, saveGraphSnapshot]);

  const filteredAssets = useMemo(() => {
    if (filterType === "all") return assets;
    return assets.filter((a) => a.type === filterType);
  }, [assets, filterType]);

  const assetFolders = useMemo(() => {
    const runsById = new Map(runs.map((run) => [run.id, run]));
    const folders = new Map<string, AssetFolder>();

    for (const asset of filteredAssets) {
      const run = asset.runId ? runsById.get(asset.runId) : null;
      const isGenerated = Boolean(asset.runId);
      const folderId = isGenerated
        ? `run:${asset.runId}`
        : asset.type === "upload"
          ? "upload"
          : "legacy-generated";
      const createdAt = run?.createdAt ?? asset.createdAt;
      const existing = folders.get(folderId);

      if (existing) {
        existing.assets.push(asset);
        if (Date.parse(asset.createdAt) > Date.parse(existing.createdAt)) {
          existing.createdAt = asset.createdAt;
        }
        continue;
      }

      folders.set(folderId, {
        id: folderId,
        title: isGenerated
          ? `生成 ${formatAssetFolderTime(createdAt)}`
          : asset.type === "upload"
            ? "上传素材"
            : "历史生成",
        subtitle: isGenerated
          ? `Run ${String(asset.runId).slice(0, 8)}`
          : asset.type === "upload"
            ? "手动上传"
            : "未关联运行记录",
        kind: isGenerated ? "generated" : asset.type === "upload" ? "upload" : "legacy",
        createdAt,
        assets: [asset],
      });
    }

    return Array.from(folders.values()).sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
  }, [filteredAssets, runs]);

  const toggleAssetFolder = useCallback((folderId: string) => {
    setCollapsedAssetFolders((current) => ({
      ...current,
      [folderId]: !current[folderId],
    }));
  }, []);

  const addAssetToCanvas = useCallback(
    (asset: StudioAsset) => {
      const id = crypto.randomUUID();
      const pos = flowInstance?.screenToFlowPosition({ x: 200, y: 100 + nodes.length * 28 }) ?? { x: 200, y: 100 };
      const isVideo = asset.type === "video" || asset.mime.startsWith("video/");
      setNodes((current) => [
        ...current,
        {
          id,
          type: "image_asset",
          position: pos,
          status: "idle",
          data: {
            title: asset.filename,
            assetId: asset.id,
            image: asset.thumbPath,
            thumb: asset.thumbPath,
            video: isVideo ? asset.path : undefined,
          },
        } as RFNode,
      ]);
    },
    [flowInstance, nodes.length, setNodes],
  );

  const deleteAsset = useCallback(
    async (assetId: string) => {
      if (!project) return;
      if (!confirm("确定要删除这个素材吗？")) return;
      try {
        await request(`/api/assets/${assetId}`, { method: "DELETE" });
        await loadWorkspace();
        setNotice("素材已删除");
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "删除失败");
      }
    },
    [loadWorkspace, project],
  );

  useEffect(() => {
    if (!autosaveReady.current) return;
    const timer = setTimeout(() => { void saveGraph(); }, 1200);
    return () => clearTimeout(timer);
  }, [edges, nodes, project, saveGraph]);

  const saveSettings = useCallback(async () => {
    if (!settings) return;
    const updated = await request<StudioSettings>("/api/settings", {
      method: "POST",
      body: JSON.stringify({
        ...settings,
        volcApiKey: volcApiKeyDraft || undefined,
        customApiKey: customApiKeyDraft || undefined,
      }),
    });
    setSettings(updated);
    setVolcApiKeyDraft("");
    setCustomApiKeyDraft("");
    setNotice("设置已保存");
  }, [volcApiKeyDraft, customApiKeyDraft, settings]);

  const generate = useCallback(async () => {
    if (!project || !selectedNode || generating) return;
    const type = selectedNode.type ?? "";
    if (type !== "generate") {
      setNotice("请先选择一个「生成」节点");
      return;
    }
    setGenerating(true);
    let reloadAfterGenerate = true;
    try {
      await saveGraph();
      const currentGraph = graphPayload(nodes, edges);
      const payload = await request<{ runId: string; status: string; error?: string; assets?: Array<{ id: string }> }>("/api/generate", {
        method: "POST",
        body: JSON.stringify({
          projectId: project.id,
          nodeId: selectedNode.id,
          nodes: currentGraph.nodes.map(({ id, type, data }) => ({ id, type, data })),
          edges: currentGraph.edges,
        }),
      });
      if (payload.status === "failed") {
        setNotice(payload.error ?? "生成失败");
      } else {
        const workspace = await loadWorkspace();
        reloadAfterGenerate = false;
        const assetIds = payload.assets?.map((asset) => asset.id) ?? [];
        const assetMap = new Map((workspace?.assets ?? []).map((asset) => [asset.id, asset]));
        const generatedAssets = assetIds
          .map((id) => assetMap.get(id))
          .filter((asset): asset is StudioAsset => Boolean(asset));

        if (workspace && generatedAssets.length > 0) {
          const baseNodes = workspace.nodes.map((node) => ({ ...node, data: { ...node.data } } as RFNode));
          const baseEdges = workspace.edges.map((edge) => ({
            ...edge,
            type: "semantic" as const,
            markerEnd: { type: MarkerType.ArrowClosed },
          } as RFEdge));
          const resultNodes: RFNode[] = generatedAssets.map((asset, index) => {
            const isVideo = asset.type === "video" || asset.mime.startsWith("video/");
            return {
              id: `result-${asset.id}`,
              type: "result",
              position: {
                x: selectedNode.position.x + 340,
                y: selectedNode.position.y + index * 170,
              },
              status: "idle",
              data: {
                title: asset.filename,
                assetId: asset.id,
                image: asset.thumbPath,
                thumb: asset.thumbPath,
                video: isVideo ? asset.path : undefined,
              },
            } as RFNode;
          });
          const resultEdges: RFEdge[] = resultNodes.map((node) => ({
            id: `edge-${selectedNode.id}-${node.id}`,
            source: selectedNode.id,
            target: node.id,
            type: "semantic",
            data: { edgeType: "result" },
            markerEnd: { type: MarkerType.ArrowClosed },
          }));
          const nextNodes = [...baseNodes, ...resultNodes];
          const nextEdges = [...baseEdges, ...resultEdges];
          setNodes(nextNodes);
          setEdges(nextEdges);
          setSelectedNodeId(resultNodes[0]?.id ?? null);
          setSelectedEdgeId(null);
          setPanel("properties");
          await saveGraphSnapshot(nextNodes, nextEdges);
          setNotice(generatedAssets.length > 1 ? `生成完成，已添加 ${generatedAssets.length} 张结果图` : "生成完成，结果已添加到画布");
        } else {
          setNotice("生成完成");
        }
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "生成失败");
    } finally {
      if (reloadAfterGenerate) {
        await loadWorkspace();
      }
      setGenerating(false);
    }
  }, [project, selectedNode, generating, saveGraph, loadWorkspace, nodes, edges, setEdges, setNodes, saveGraphSnapshot]);

  const paletteNodeTypes = Object.entries(nodeMeta)
    .filter(([, m]) => m.palette)
    .map(([type, meta]) => ({ type, label: meta.label, icon: meta.icon }));

  const addNode = useCallback(
    (type: string) => {
      const id = crypto.randomUUID();
      setNodes((current) => [
        ...current,
        {
          id,
          type,
          position: { x: 120 + Math.random() * 180, y: 100 + current.length * 28 },
          status: "idle",
          data: { title: nodeMeta[type]?.label ?? type, status: "idle" },
        } as RFNode,
      ]);
      return id;
    },
    [setNodes],
  );

  const onDragStart = useCallback((event: DragEvent, nodeType: string) => {
    event.dataTransfer.setData("application/reactflow", nodeType);
    event.dataTransfer.effectAllowed = "move";
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData("application/reactflow");
      if (!type) return;
      const position = flowInstance?.screenToFlowPosition({ x: event.clientX, y: event.clientY }) ?? { x: 0, y: 0 };
      const id = crypto.randomUUID();
      setNodes((current) => [
        ...current,
        { id, type, position, status: "idle", data: { title: nodeMeta[type]?.label, status: "idle" } } as RFNode,
      ]);
    },
    [flowInstance, setNodes],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const sourceType = nodes.find((node) => node.id === connection.source)?.type;
      const targetType = nodes.find((node) => node.id === connection.target)?.type;
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            type: "semantic",
            data: { edgeType: defaultEdgeSemantic(sourceType, targetType) },
            markerEnd: { type: MarkerType.ArrowClosed },
          },
          current,
        ),
      );
    },
    [nodes, setEdges],
  );

  useEffect(() => {
    const handler = () => {
      setEdges((current) =>
        current.map((edge) => {
          const semantics: EdgeSemantic[] = [...edgeSemantics];
          const currentIdx = semantics.indexOf((edge.data?.edgeType as EdgeSemantic) ?? "reference");
          const next = semantics[(currentIdx + 1) % semantics.length];
          return { ...edge, data: { ...edge.data, edgeType: next } };
        }),
      );
    };
    window.addEventListener("cycle-edge-semantic", handler);
    return () => window.removeEventListener("cycle-edge-semantic", handler);
  }, [setEdges]);

  const deleteSelection = useCallback(() => {
    if (!selectedEdgeId && !selectedNodeId) {
      setNotice("请先选择要删除的节点或连线");
      return;
    }
    if (selectedEdgeId) {
      setEdges((current) => current.filter((e) => e.id !== selectedEdgeId));
      setSelectedEdgeId(null);
      return;
    }
    if (selectedNodeId) {
      setNodes((current) => current.filter((n) => n.id !== selectedNodeId));
      setEdges((current) => current.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
      setSelectedNodeId(null);
    }
  }, [selectedEdgeId, selectedNodeId, setEdges, setNodes]);

  const onUpload = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      if (!project) return;
      const files = Array.from(event.target.files ?? []);
      if (!files.length) return;
      try {
        const form = new FormData();
        files.forEach((f) => form.append("files", f));
        form.append("projectId", project.id);
        await request("/api/assets/upload", { method: "POST", body: form });
        await loadWorkspace();
        setNotice(`已上传 ${files.length} 张图片`);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "上传失败");
      }
      event.target.value = "";
    },
    [loadWorkspace, project],
  );

  const updateSelectedNodeData = useCallback(
    (patch: StudioNodeData) => {
      setNodes((current) => current.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n)));
    },
    [selectedNodeId, setNodes],
  );

  const updateSelectedEdge = useCallback(
    (edgeType: EdgeSemantic) => {
      setEdges((current) =>
        current.map((e) => (e.id === selectedEdgeId ? { ...e, data: { ...e.data, edgeType } } : e)),
      );
    },
    [selectedEdgeId, setEdges],
  );

  const applyTemplateDirectRef = useRef<(graph: TemplateGraph) => void>(undefined);

  useEffect(() => {
    applyTemplateDirectRef.current = (graph: TemplateGraph) => {
      const nextNodes: RFNode[] = graph.nodes.map((node) => ({
        id: crypto.randomUUID(),
        type: node.type,
        position: node.position,
        status: "idle",
        data: { ...node.data, status: "idle" },
      }));
      const idMap = new Map(graph.nodes.map((node, i) => [node.id, nextNodes[i].id]));
      const nextEdges: RFEdge[] = graph.edges.flatMap((edge) => {
        const source = idMap.get(edge.source);
        const target = idMap.get(edge.target);
        if (!source || !target) return [];
        return [{ id: crypto.randomUUID(), source, target, type: "semantic" as const, data: edge.data, markerEnd: { type: MarkerType.ArrowClosed } }];
      });
      setNodes(nextNodes);
      setEdges(nextEdges);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setPanel("properties");
    };
  }, [setEdges, setNodes]);

  const applyTemplate = useCallback(
    (graph: TemplateGraph) => {
      if (nodes.length === 0 && edges.length === 0) {
        applyTemplateDirectRef.current?.(graph);
        return;
      }
      setPendingTemplate(graph);
    },
    [edges.length, nodes.length],
  );

  const confirmTemplate = useCallback(
    async (saveFirst: boolean) => {
      const graph = pendingTemplate;
      if (!graph) return;
      setPendingTemplate(null);
      if (saveFirst) {
        try { await saveGraph(); } catch (error) { setNotice(error instanceof Error ? error.message : "保存失败"); return; }
      }
      applyTemplateDirectRef.current?.(graph);
      setNotice(saveFirst ? "已保存并套用模板" : "模板已套用");
    },
    [pendingTemplate, saveGraph],
  );

  const clearCanvas = useCallback(
    async (saveFirst: boolean) => {
      setClearConfirmOpen(false);
      if (saveFirst) {
        if (!settings) {
          setNotice("保存失败：设置未加载");
          return;
        }
        const name = `工作流 ${new Date().toLocaleString()}`;
        const snap: WorkflowSnapshot = {
          id: crypto.randomUUID(),
          name,
          nodes: nodes.map((n) => ({ id: n.id, type: n.type ?? "prompt", position: n.position, data: n.data, status: n.status ?? "idle" })),
          edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, type: "semantic" as const, data: e.data ?? { edgeType: "reference" } })),
          createdAt: new Date().toISOString(),
        };
        setSettings({ ...settings, workflows: [...(settings.workflows ?? []), snap] });
      }
      setNodes([]);
      setEdges([]);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      await saveGraphSnapshot([], []);
      setNotice(saveFirst ? "已保存到工作流并清空画布" : "画布已清空");
    },
    [nodes, edges, settings, setEdges, setNodes, saveGraphSnapshot],
  );

  const saveCurrentTemplate = useCallback(async () => {
    if (!project || !templateName.trim()) { setNotice("请先填写模板名称"); return; }
    const saved = await request<StudioTemplate>("/api/templates", {
      method: "POST",
      body: JSON.stringify({
        projectId: project.id,
        name: templateName.trim(),
        graph: {
          nodes: nodes.map((n) => ({ id: n.id, type: n.type ?? "prompt", position: n.position, data: n.data, status: n.status ?? "idle" })),
          edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, type: "semantic", data: e.data ?? { edgeType: "reference" } })),
        },
      }),
    });
    setTemplates((c) => [saved, ...c]);
    setTemplateName("");
    setNotice("模板已保存");
  }, [edges, nodes, project, templateName]);

  const saveWorkflowSnapshot = useCallback(() => {
    if (!settings) return;
    const name = prompt("工作流名称：", "工作流 " + new Date().toLocaleTimeString());
    if (!name?.trim()) return;
    const snap: WorkflowSnapshot = {
      id: crypto.randomUUID(),
      name: name.trim(),
      nodes: nodes.map((n) => ({ id: n.id, type: n.type ?? "prompt", position: n.position, data: n.data, status: n.status ?? "idle" })),
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, type: "semantic" as const, data: e.data ?? { edgeType: "reference" } })),
      createdAt: new Date().toISOString(),
    };
    setSettings({ ...settings, workflows: [...(settings.workflows ?? []), snap] });
    setNotice("工作流已保存");
  }, [edges, nodes, settings]);

  const loadWorkflowSnapshot = useCallback(
    (snap: WorkflowSnapshot) => {
      if (nodes.length > 0 || edges.length > 0) {
        if (!window.confirm("加载工作流将清空当前画布，确定？")) return;
      }
      setNodes(snap.nodes.map((n) => ({ ...n, data: { ...n.data }, status: "idle" })));
      setEdges(snap.edges.map((e) => ({ ...e, type: "semantic" as const, markerEnd: { type: MarkerType.ArrowClosed } })));
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setNotice(`已加载工作流：${snap.name}`);
    },
    [edges.length, nodes.length, setEdges, setNodes],
  );

  const deleteWorkflowSnapshot = useCallback(
    (id: string) => {
      if (!settings) return;
      setSettings({ ...settings, workflows: (settings.workflows ?? []).filter((w) => w.id !== id) });
    },
    [settings],
  );


  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin text-slate-500" />
          <p className="text-sm text-slate-600">正在加载工作区…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-950">
      <aside className="flex w-[260px] shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 px-4">
          <Workflow className="h-5 w-5 text-slate-700" />
          <span className="text-sm font-bold">Image Flow Studio</span>
        </div>

        <section className="p-3">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">素材</h2>
          <label className="block cursor-pointer rounded-md border border-dashed border-slate-300 px-3 py-3 text-center text-xs font-semibold text-teal-700 hover:border-teal-500 hover:bg-teal-50/50">
            <Upload className="mx-auto mb-1 h-4 w-4" />
            上传图片
            <input type="file" className="hidden" multiple accept="image/*" onChange={onUpload} />
          </label>
        </section>

        <section className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">素材列表</h2>
            <span className="text-[10px] text-slate-400">{assets.length} 个</span>
          </div>
          
          <div className="mb-2 flex gap-1">
            <button
              type="button"
              className={clsx("rounded-md px-2 py-1 text-[10px] font-semibold", filterType === "all" ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
              onClick={() => setFilterType("all")}
            >
              全部
            </button>
            <button
              type="button"
              className={clsx("rounded-md px-2 py-1 text-[10px] font-semibold", filterType === "upload" ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
              onClick={() => setFilterType("upload")}
            >
              上传
            </button>
            <button
              type="button"
              className={clsx("rounded-md px-2 py-1 text-[10px] font-semibold", filterType === "image" ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
              onClick={() => setFilterType("image")}
            >
              图片
            </button>
            <button
              type="button"
              className={clsx("rounded-md px-2 py-1 text-[10px] font-semibold", filterType === "video" ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
              onClick={() => setFilterType("video")}
            >
              视频
            </button>
          </div>

          <div className="space-y-1.5">
            {assetFolders.map((folder) => {
              const expanded = collapsedAssetFolders[folder.id] !== true;
              const FolderIcon = expanded ? FolderOpen : Folder;

              return (
                <div key={folder.id} className="overflow-hidden rounded-md border border-slate-200 bg-white">
                  <button
                    type="button"
                    className="flex w-full min-w-0 items-center gap-1.5 px-2 py-2 text-left hover:bg-slate-50"
                    onClick={() => toggleAssetFolder(folder.id)}
                    aria-expanded={expanded}
                  >
                    {expanded ? <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                    <FolderIcon
                      className={clsx(
                        "h-4 w-4 shrink-0",
                        folder.kind === "generated" ? "text-teal-700" : folder.kind === "upload" ? "text-blue-700" : "text-slate-500",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-800">{folder.title}</p>
                      <p className="truncate text-[10px] text-slate-500">{folder.subtitle}</p>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                      {folder.assets.length}
                    </span>
                  </button>

                  {expanded ? (
                    <div className="space-y-1 border-t border-slate-100 bg-white p-1.5">
                      {folder.assets.map((asset) => (
                        <div key={asset.id} className="group flex w-full min-w-0 items-center gap-2 rounded px-1.5 py-1.5 hover:bg-slate-50">
                          <button
                            type="button"
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            onClick={() => addAssetToCanvas(asset)}
                            title="加入画布"
                          >
                            {asset.type === "video" || asset.mime.startsWith("video/") ? (
                              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded border border-slate-200">
                                <img src={asset.thumbPath} alt="" className="h-full w-full object-cover" />
                                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                  <Video className="h-5 w-5 text-white" />
                                </div>
                              </div>
                            ) : (
                              <img src={asset.thumbPath} alt="" className="h-10 w-10 shrink-0 rounded border border-slate-200 object-cover" />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold">{asset.filename}</p>
                              <p className="truncate text-[10px] text-slate-500">
                                {asset.width}x{asset.height}
                                <span className="mx-1">/</span>
                                {assetTypeLabel(asset)}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-teal-700 group-hover:opacity-100"
                            onClick={() => setPreviewAsset(asset)}
                            title="高清查看"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            className="shrink-0 rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
                            onClick={() => deleteAsset(asset.id)}
                            title="删除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
            {assetFolders.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                暂无{filterType === "all" ? "" : filterType === "upload" ? "上传" : filterType === "video" ? "视频" : "图片"}素材
              </div>
            ) : null}
          </div>
        </section>

        <section className="p-3">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">节点</h2>
          <div className="grid grid-cols-2 gap-2">
            {paletteNodeTypes.map(({ type, label, icon: Icon }) => (
              <button
                key={type}
                type="button"
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-2 text-left text-xs font-semibold text-slate-700 hover:border-slate-400"
                onClick={() => addNode(type)}
                draggable
                onDragStart={(event) => onDragStart(event, type)}
              >
                <Icon className="h-4 w-4 text-slate-500" />
                {label}
              </button>
            ))}
          </div>
        </section>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
          <div className="flex items-center gap-2">
            <button type="button" className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400" onClick={() => setTutorialOpen(true)}>
              <BookOpen className="h-4 w-4" /> 教程
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => void generate()}
              disabled={generating}
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              生成
            </button>
            <button type="button" className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400" onClick={() => void saveGraph()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} 保存
            </button>
            <button
              type="button"
              className={clsx(
                "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold",
                hasSelection
                  ? "border-red-200 bg-white text-red-700 hover:border-red-400"
                  : "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-300",
              )}
              onClick={deleteSelection}
              disabled={!hasSelection}
            >
              <Trash2 className="h-4 w-4" /> 删除
            </button>
            <button type="button" className="inline-flex items-center gap-2 rounded-md border border-indigo-200 bg-white px-3 py-2 text-sm font-semibold text-indigo-700 hover:border-indigo-400" onClick={() => flowInstance?.fitView({ padding: 0.1, duration: 500 })} title="居中视图">
              <Globe className="h-4 w-4" /> 居中
            </button>
            <button type="button" className="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-white px-3 py-2 text-sm font-semibold text-amber-700 hover:border-amber-400" onClick={() => setClearConfirmOpen(true)}>
              <Eraser className="h-4 w-4" /> 清空画布
            </button>
            <button type="button" className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400" onClick={saveWorkflowSnapshot}>
              <FolderOpen className="h-4 w-4" /> 存为工作流
            </button>
            <button
              type="button"
              className={clsx("inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold transition", sidebarOpen ? "border-teal-600 bg-teal-50 text-teal-700 hover:border-teal-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-400")}
              onClick={() => setSidebarOpen((v) => !v)}
            >
              <PanelRight className="h-4 w-4" /> {sidebarOpen ? "收起面板" : "展开面板"}
            </button>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            {notice ? <span className="max-w-[420px] truncate">{notice}</span> : null}
            <span>{saving ? "保存中" : "已就绪"}</span>
          </div>
        </div>

        <div className="min-h-0 flex-1">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={reactFlowNodeTypes}
            edgeTypes={edgeTypes}
            onInit={setFlowInstance}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }}
            onDrop={onDrop}
            onNodeClick={(_, node) => { setSelectedNodeId(node.id); setSelectedEdgeId(null); setPanel("properties"); }}
            onEdgeClick={(_, edge) => { setSelectedEdgeId(edge.id); setSelectedNodeId(null); setPanel("properties"); }}
            onPaneClick={() => { setSelectedNodeId(null); setSelectedEdgeId(null); }}
            fitView
            minZoom={0.18}
          >
            <Background gap={22} color="#cbd5e1" />
            <MiniMap pannable zoomable nodeColor={(node) => {
              const type = node.type ?? "prompt";
              if (type === "generate") return "#0f766e";
              if (type === "result") return "#16a34a";
              if (type === "image_asset") return "#2563eb";
              return "#64748b";
            }} />
            <Controls />
          </ReactFlow>
        </div>
      </main>

      <aside
        className={clsx(
          "fixed right-0 top-0 z-30 flex h-full flex-col border-l border-slate-200 bg-white transition-all duration-200",
          sidebarOpen ? "w-[460px] translate-x-0 shadow-[-8px_0_24px_rgba(0,0,0,0.08)]" : "w-[460px] translate-x-full"
        )}
        style={{ top: 0 }}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4">
          <div className="flex items-center gap-2">
            <Workflow className="h-5 w-5 text-slate-700" />
            <span className="text-sm font-bold">属性面板</span>
          </div>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            onClick={() => setSidebarOpen(false)}
            title="收起面板"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 border-b border-slate-100 p-2">
          {rightTabs.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              type="button"
              className={clsx("flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition", panel === key ? "bg-slate-950 text-white" : "text-slate-500 hover:bg-slate-100 hover:text-slate-700")}
              onClick={() => setPanel(key)}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{label}</span>
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {panel === "properties" ? (
            <PropertiesPanel
              node={selectedNode}
              edge={selectedEdge}
              modelCards={settings?.modelCards ?? []}
              onNodeChange={updateSelectedNodeData}
              onEdgeChange={updateSelectedEdge}
            />
          ) : null}

          {panel === "workflows" ? (
            <WorkflowsPanel
              workflows={settings?.workflows ?? []}
              onSave={saveWorkflowSnapshot}
              onLoad={loadWorkflowSnapshot}
              onDelete={deleteWorkflowSnapshot}
            />
          ) : null}

          {panel === "templates" ? (
            <TemplatesPanel
              builtIns={builtInTemplates}
              templates={templates}
              templateName={templateName}
              onTemplateName={setTemplateName}
              onApply={applyTemplate}
              onSave={() => void saveCurrentTemplate().catch((error) => setNotice(error instanceof Error ? error.message : "保存模板失败"))}
            />
          ) : null}

          {panel === "settings" && settings ? (
            <SettingsPanel
              settings={settings}
              volcApiKeyDraft={volcApiKeyDraft}
              customApiKeyDraft={customApiKeyDraft}
              onVolcApiKeyDraft={setVolcApiKeyDraft}
              onCustomApiKeyDraft={setCustomApiKeyDraft}
              onChange={setSettings}
              onSave={() => void saveSettings().catch((error) => setNotice(error instanceof Error ? error.message : "保存设置失败"))}
            />
          ) : null}

          {panel === "runs" ? <RunsPanel runs={runs} /> : null}
        </div>
      </aside>

      {pendingTemplate ? (
        <ConfirmTemplateModal onSave={() => confirmTemplate(true)} onDiscard={() => confirmTemplate(false)} onCancel={() => setPendingTemplate(null)} />
      ) : null}

      {clearConfirmOpen ? (
        <ClearCanvasModal onSave={() => clearCanvas(true)} onDiscard={() => clearCanvas(false)} onCancel={() => setClearConfirmOpen(false)} />
      ) : null}

      {tutorialOpen ? <TutorialModal onClose={() => setTutorialOpen(false)} /> : null}
      {previewAsset ? (
        <AssetPreviewModal asset={previewAsset} onClose={() => setPreviewAsset(null)} />
      ) : null}
    </div>
  );
}

function AssetPreviewModal({
  asset,
  onClose,
}: {
  asset: StudioAsset;
  onClose: () => void;
}) {
  const isVideo = asset.type === "video" || asset.mime.startsWith("video/");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-md bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-slate-950">{asset.filename}</h2>
            <p className="text-xs text-slate-500">
              {asset.width}×{asset.height}
              <span className="mx-1">·</span>
              {asset.mime}
            </p>
          </div>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            onClick={onClose}
            title="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-950 p-3">
          {isVideo ? (
            <video src={asset.path} className="max-h-[78vh] max-w-full" controls />
          ) : (
            <img src={asset.path} alt={asset.filename} className="max-h-[78vh] max-w-full object-contain" />
          )}
        </div>
      </div>
    </div>
  );
}
