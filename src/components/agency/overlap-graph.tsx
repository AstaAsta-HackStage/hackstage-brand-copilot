"use client";
/**
 * A2 · Interactive audience-overlap graph (@xyflow/react).
 * Brand in the centre, candidate creators on a ring. Edges between creators in the active mix
 * are coloured by shared-audience % (green < 10 %, amber < 25 %, red ≥ 25 %).
 */
import {
  Background,
  BaseEdge,
  EdgeLabelRenderer,
  Handle,
  Position,
  ReactFlow,
  getStraightPath,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useSyncExternalStore } from "react";
import { cn, formatCompact, formatPct } from "@/lib/utils";
import type { OverlapGraphData } from "@/types/schema";
import { NICHE_LABEL, creatorInitials, display, overlapColor } from "./labels";

type CreatorData = { id: string; label: string; niche: string; followers: number; rateEur: number; active: boolean };
type BrandData = { label: string };
type CreatorNode = Node<CreatorData, "creator">;
type BrandNode = Node<BrandData, "brand">;

const hidden = { opacity: 0, left: "50%", top: "50%", width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };

function CentreHandles() {
  return (
    <>
      <Handle type="source" position={Position.Top} style={hidden} isConnectable={false} />
      <Handle type="target" position={Position.Top} style={hidden} isConnectable={false} />
    </>
  );
}

function CreatorCard({ data }: NodeProps<CreatorNode>) {
  return (
    <div
      className={cn(
        "relative flex w-[212px] items-center gap-2.5 rounded-[20px] border bg-[#0B0C10] px-3 py-2 transition-all duration-300",
        data.active ? "border-brand" : "border-white/[0.08] opacity-70",
      )}
    >
      {data.active && (
        <span className="absolute -top-1 -right-1 flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-brand" />
        </span>
      )}
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-[11px] font-semibold text-[color-mix(in_oklab,var(--brand),white_45%)]">
        {creatorInitials(data.id, data.label)}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn(display, "truncate text-[13px] font-medium")}>{data.label}</span>
        <span className="truncate font-[family-name:var(--font-ls-mono)] text-[11px] tabular-nums text-white/55">
          {NICHE_LABEL[data.niche as keyof typeof NICHE_LABEL]} · {formatCompact(data.followers)}
        </span>
      </span>
      <CentreHandles />
    </div>
  );
}

function BrandBadge({ data }: NodeProps<BrandNode>) {
  return (
    <div className="flex size-[88px] items-center justify-center rounded-full bg-white/95 p-2 text-center text-[12px] leading-tight font-semibold text-black ring-4 ring-brand/25">
      <span className={display}>{data.label}</span>
      <CentreHandles />
    </div>
  );
}

const nodeTypes = { creator: CreatorCard, brand: BrandBadge };

type OverlapEdgeData = { pct: number; on: boolean };
type OverlapEdgeType = Edge<OverlapEdgeData, "overlap">;

/** Straight edge whose % label is an HTML chip in React Flow's label layer, lifted above the node cards. */
function OverlapEdge({ sourceX, sourceY, targetX, targetY, style, data }: EdgeProps<OverlapEdgeType>) {
  const [path, midX, midY] = getStraightPath({ sourceX, sourceY, targetX, targetY });
  // Edges between opposite creators cross the brand badge (centred on 0,0): slide their label to 30 % of the line.
  const crossesBrand = Math.hypot(midX, midY) < 64;
  const labelX = crossesBrand ? sourceX + (targetX - sourceX) * 0.3 : midX;
  const labelY = crossesBrand ? sourceY + (targetY - sourceY) * 0.3 : midY;
  return (
    <>
      <BaseEdge path={path} style={style} />
      {data?.on && (
        <EdgeLabelRenderer>
          <span
            className="pointer-events-none absolute rounded-full border border-white/10 bg-[#0B0C10] px-1.5 py-px font-[family-name:var(--font-ls-mono)] text-[11px] font-semibold tabular-nums"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, color: overlapColor(data.pct), zIndex: 1001 }}
          >
            {formatPct(data.pct)}
          </span>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const edgeTypes = { overlap: OverlapEdge };

const RADIUS_X = 330;
const RADIUS_Y = 175;

const PHONE = "(max-width: 767px)"; // phones and small tablets get the list
const subscribePhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

export function OverlapGraph({ graph, brandName, activeIds }: { graph: OverlapGraphData; brandName: string; activeIds: string[] }) {
  const active = useMemo(() => new Set(activeIds), [activeIds]);
  // On a phone the 10-node graph shrinks to unreadable; show the same data as a ranked list instead
  const narrow = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);

  const nodes = useMemo<(CreatorNode | BrandNode)[]>(() => {
    const ring: CreatorNode[] = graph.nodes.map((n, i) => {
      const angle = (2 * Math.PI * i) / graph.nodes.length - Math.PI / 2;
      return {
        id: n.id,
        type: "creator",
        position: { x: RADIUS_X * Math.cos(angle) - 106, y: RADIUS_Y * Math.sin(angle) - 24 },
        data: { id: n.id, label: n.label, niche: n.niche, followers: n.followers, rateEur: n.rateEur, active: active.has(n.id) },
      };
    });
    return [{ id: "brand", type: "brand", position: { x: -44, y: -44 }, data: { label: brandName }, draggable: false }, ...ring];
  }, [graph.nodes, brandName, active]);

  const edges = useMemo<Edge[]>(() => {
    const overlap: OverlapEdgeType[] = graph.edges
      .filter((e) => e.overlapPct >= 0.03)
      .map((e) => {
        const on = active.has(e.source) && active.has(e.target);
        const color = overlapColor(e.overlapPct);
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: "overlap",
          data: { pct: e.overlapPct, on },
          style: on ? { stroke: color, strokeWidth: 2.5 + e.overlapPct * 10 } : { stroke: "rgba(255,255,255,0.22)", strokeWidth: 1.25 },
        };
      });
    const spokes: Edge[] = graph.nodes
      .filter((n) => active.has(n.id))
      .map((n) => ({
        id: `brand-${n.id}`,
        source: "brand",
        target: n.id,
        type: "straight",
        animated: true,
        style: { stroke: "var(--brand)", strokeOpacity: 0.7, strokeWidth: 1.5 },
      }));
    return [...spokes, ...overlap];
  }, [graph.edges, graph.nodes, active]);

  if (narrow) return <OverlapList graph={graph} activeIds={activeIds} />;

  return (
    <div className="h-[420px] w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        className="dark hs-flow"
        fitView
        fitViewOptions={{ padding: 0.2 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        zoomOnScroll={false}
        preventScrolling={false}
        minZoom={0.25}
        maxZoom={1.5}
      >
        <Background gap={24} size={1} color="rgba(255,255,255,0.07)" />
        {/* keep the React Flow attribution, but as a ≥40 px tap target with legible text (phone QA) */}
        <style>{".hs-flow .react-flow__attribution{background:transparent}.hs-flow .react-flow__attribution a{display:inline-flex;min-height:40px;align-items:center;padding:0 4px;font-size:11px}"}</style>
      </ReactFlow>
    </div>
  );
}

/**
 * Phone view of the overlap graph: every pair inside the shown mix, worst first, as a labelled bar.
 * Same colours as the graph edges (red ≥ 25%, amber ≥ 10%, green below).
 */
function OverlapList({ graph, activeIds }: { graph: OverlapGraphData; activeIds: string[] }) {
  const active = new Set(activeIds);
  const handle = new Map(graph.nodes.map((n) => [n.id, n.label]));
  const pairs = graph.edges
    .filter((e) => active.has(e.source) && active.has(e.target))
    .sort((a, b) => b.overlapPct - a.overlapPct);
  if (pairs.length === 0) return <p className="py-6 text-sm text-white/60">Un singur creator în mix: nicio suprapunere.</p>;
  return (
    <ul className="flex flex-col gap-3 py-2">
      {pairs.map((e) => {
        const color = overlapColor(e.overlapPct);
        return (
          <li key={e.id} className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate text-white/80">
                {handle.get(e.source)} <span className="text-white/40">↔</span> {handle.get(e.target)}
              </span>
              <span className="shrink-0 font-[family-name:var(--font-ls-mono)] tabular-nums" style={{ color }}>
                {formatPct(e.overlapPct)}
              </span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <span className="block h-full rounded-full" style={{ width: `${Math.max(3, e.overlapPct * 100)}%`, background: color }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
