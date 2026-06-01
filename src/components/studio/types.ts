import type { Edge, Node } from "@xyflow/react";
import type { StudioEdge, StudioNodeData, StudioTemplate } from "@/lib/contracts";

export type RFNode = Node<StudioNodeData> & { status?: string };
export type RFEdge = Edge<StudioEdge["data"]>;
export type RightPanel = "properties" | "templates" | "settings" | "runs" | "workflows";
export type TemplateGraph = Pick<StudioTemplate, "graph">["graph"];
