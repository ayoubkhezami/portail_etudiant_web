"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  useInternalNode,
  getBezierPath,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Icon from "@/components/ui/Icon";

const RING = 270; // distance between concentric depth rings
const DEPTH_ACCENTS = ["#7C5CFF", "#41D6FF", "#2DE38A", "#FFB13C", "#B98BFF"];

/* ----------------------------- data shaping ----------------------------- */

function normalizeTree(node, path = "0") {
  const label = node?.title ?? node?.label ?? node?.name ?? node?.text ?? "Sujet";
  const rawKids = node?.children || node?.nodes || node?.branches || [];
  const children = (Array.isArray(rawKids) ? rawKids : []).map((c, i) =>
    normalizeTree(typeof c === "string" ? { title: c } : c, `${path}-${i}`)
  );
  return { id: path, label: String(label), children };
}

// Flat parent-pointer format: { title, nodes: [{ id, label, parent }] }.
function buildFromFlat(rawNodes, title) {
  const byId = new Map();
  for (const n of rawNodes) {
    if (!n || n.id == null) continue;
    byId.set(n.id, {
      id: String(n.id),
      label: String(n.label ?? n.title ?? n.name ?? n.id),
      children: [],
    });
  }

  let root = null;
  for (const n of rawNodes) {
    if (!n || n.id == null) continue;
    const node = byId.get(n.id);
    const parentId = n.parent ?? n.parent_id ?? n.parentId ?? null;
    const parent = parentId != null ? byId.get(parentId) : null;

    if (parent) {
      parent.children.push(node);
    } else if (!root) {
      root = node; // first parent-less node is the root
    } else {
      root.children.push(node); // extra roots → attach to the main root
    }
  }

  if (root && title && (!root.label || root.label === String(root.id))) {
    root.label = String(title);
  }
  return root;
}

// Accept either the nested format or the flat parent-pointer list.
function toTree(raw) {
  const flat = Array.isArray(raw?.nodes) ? raw.nodes : null;
  const looksFlat =
    flat &&
    flat.some(
      (n) => n && ("parent" in n || "parent_id" in n || "parentId" in n)
    );

  if (looksFlat) {
    const tree = buildFromFlat(flat, raw?.title ?? raw?.label);
    if (tree) return tree;
  }
  return normalizeTree(raw);
}

function leafCount(node) {
  if (!node.children?.length) return 1;
  return node.children.reduce((sum, c) => sum + leafCount(c), 0);
}

// Radial layout: root centered, children spread over angular slices sized by
// their subtree's leaf count so dense branches get more room.
function buildGraph(tree) {
  const nodes = [];
  const edges = [];
  const childrenMap = {};

  function place(node, depth, angleStart, angleEnd, parentId) {
    const id = node.id;
    childrenMap[id] = node.children.map((c) => c.id);

    const angle = (angleStart + angleEnd) / 2;
    const r = depth * RING;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;

    nodes.push({
      id,
      type: "mind",
      position: { x, y },
      data: {
        label: node.label,
        depth,
        hasChildren: node.children.length > 0,
        childCount: node.children.length,
      },
    });

    if (parentId !== null) {
      edges.push({
        id: `${parentId}->${id}`,
        source: parentId,
        target: id,
        type: "floating",
        animated: true,
        data: { depth },
      });
    }

    const kids = node.children;
    if (kids.length) {
      const total = kids.reduce((s, c) => s + leafCount(c), 0);
      let a = angleStart;
      for (const child of kids) {
        const span = (angleEnd - angleStart) * (leafCount(child) / total);
        place(child, depth + 1, a, a + span, id);
        a += span;
      }
    }
  }

  place(tree, 0, 0, Math.PI * 2, null);
  return { nodes, edges, childrenMap };
}

function computeHidden(childrenMap, collapsed) {
  const hidden = new Set();
  for (const cid of collapsed) {
    const stack = [...(childrenMap[cid] || [])];
    while (stack.length) {
      const x = stack.pop();
      if (hidden.has(x)) continue;
      hidden.add(x);
      for (const c of childrenMap[x] || []) stack.push(c);
    }
  }
  return hidden;
}

/* --------------------------- floating edges ----------------------------- */
// Anchors edges to the border of each node facing the other node, so curves
// fan out cleanly in every radial direction.

function getNodeIntersection(node, other) {
  const w = (node.measured?.width ?? 180) / 2;
  const h = (node.measured?.height ?? 60) / 2;
  const np = node.internals.positionAbsolute;
  const op = other.internals.positionAbsolute;

  const x2 = np.x + w;
  const y2 = np.y + h;
  const x1 = op.x + (other.measured?.width ?? 180) / 2;
  const y1 = op.y + (other.measured?.height ?? 60) / 2;

  const xx1 = (x1 - x2) / (2 * w) - (y1 - y2) / (2 * h);
  const yy1 = (x1 - x2) / (2 * w) + (y1 - y2) / (2 * h);
  const a = 1 / (Math.abs(xx1) + Math.abs(yy1) || 1);
  const xx3 = a * xx1;
  const yy3 = a * yy1;

  return { x: w * (xx3 + yy3) + x2, y: h * (-xx3 + yy3) + y2 };
}

function getEdgeParams(source, target) {
  const sp = getNodeIntersection(source, target);
  const tp = getNodeIntersection(target, source);
  return { sx: sp.x, sy: sp.y, tx: tp.x, ty: tp.y };
}

function FloatingEdge({ id, source, target, markerEnd, data }) {
  const sourceNode = useInternalNode(source);
  const targetNode = useInternalNode(target);
  if (!sourceNode || !targetNode) return null;

  const { sx, sy, tx, ty } = getEdgeParams(sourceNode, targetNode);
  const [path] = getBezierPath({
    sourceX: sx,
    sourceY: sy,
    targetX: tx,
    targetY: ty,
  });

  const color = DEPTH_ACCENTS[Math.min(data?.depth ?? 0, DEPTH_ACCENTS.length - 1)];

  return (
    <path
      id={id}
      d={path}
      markerEnd={markerEnd}
      className="react-flow__edge-path mind-edge"
      style={{ stroke: color, strokeWidth: Math.max(2.5 - (data?.depth ?? 0) * 0.4, 1.2) }}
    />
  );
}

/* ------------------------------ node card ------------------------------- */

function MindNode({ id, data }) {
  const depthClass = `depth-${Math.min(data.depth, 4)}`;
  return (
    <div className={`mind-node ${depthClass} ${data.depth === 0 ? "is-root" : ""}`}>
      <Handle type="target" position={Position.Top} className="mind-handle" isConnectable={false} />
      <Handle type="source" position={Position.Bottom} className="mind-handle" isConnectable={false} />

      {data.depth === 0 && (
        <span className="mind-node-kicker">
          <Icon name="mindmap" size={13} /> Sujet
        </span>
      )}
      <div className="mind-node-label">{data.label}</div>

      {data.hasChildren && (
        <button
          type="button"
          className="mind-toggle"
          title={data.collapsed ? "Déplier" : "Replier"}
          onClick={(e) => {
            e.stopPropagation();
            data.onToggle(id);
          }}
        >
          {data.collapsed ? `+${data.childCount}` : "−"}
        </button>
      )}
    </div>
  );
}

const nodeTypes = { mind: MindNode };
const edgeTypes = { floating: FloatingEdge };

/* ------------------------------- main ----------------------------------- */

export default function Mindmap({ root }) {
  const initial = useMemo(() => buildGraph(toTree(root)), [root]);
  const childrenMapRef = useRef(initial.childrenMap);

  const [collapsed, setCollapsed] = useState(() => new Set());

  const onToggle = useCallback((id) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const initialNodes = useMemo(
    () =>
      initial.nodes.map((n) => ({
        ...n,
        data: { ...n.data, onToggle },
      })),
    [initial, onToggle]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initial.edges);

  // Reset when a new mind map is rendered.
  useEffect(() => {
    childrenMapRef.current = initial.childrenMap;
    setNodes(initialNodes);
    setEdges(initial.edges);
    setCollapsed(new Set());
  }, [initial, initialNodes, setNodes, setEdges]);

  // Sync visibility + collapsed flag whenever the collapsed set changes.
  useEffect(() => {
    const hidden = computeHidden(childrenMapRef.current, collapsed);
    setNodes((ns) =>
      ns.map((n) => ({
        ...n,
        hidden: hidden.has(n.id),
        data: { ...n.data, collapsed: collapsed.has(n.id) },
      }))
    );
    setEdges((es) => es.map((e) => ({ ...e, hidden: hidden.has(e.target) })));
  }, [collapsed, setNodes, setEdges]);

  return (
    <div className="mindmap-flow">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.25 }}
        minZoom={0.2}
        maxZoom={1.8}
        nodesConnectable={false}
        nodesDraggable
      >
        <Background variant={BackgroundVariant.Dots} gap={26} size={1.5} color="rgba(255,255,255,0.08)" />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => DEPTH_ACCENTS[Math.min(n.data?.depth ?? 0, DEPTH_ACCENTS.length - 1)]}
          maskColor="rgba(7,10,18,0.7)"
        />
      </ReactFlow>
    </div>
  );
}
