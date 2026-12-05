import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Download,
  FileImage,
  Loader2,
  Network,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';

function MindMapCustomNode({ data }) {
  const depthColors = [
    'border-brand-500 bg-brand-600 text-white shadow-glow',
    'border-violet-500/40 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100',
    'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200',
  ];
  const styleClass = depthColors[Math.min(data.depth, 2)];

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border min-w-[170px] max-w-[230px] shadow-sm transition-all ${styleClass}`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-brand-500 !border-none" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold leading-snug break-words">{data.label}</p>
          {data.pageReference && (
            <span
              className={`inline-block mt-1 text-[10px] font-mono ${
                data.depth === 0 ? 'text-white/80' : 'text-brand-500'
              }`}
            >
              p.{data.pageReference}
            </span>
          )}
        </div>
        {data.hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onToggle(data.nodeId);
            }}
            className={`p-0.5 rounded-md shrink-0 ${
              data.depth === 0
                ? 'bg-white/20 hover:bg-white/30 text-white'
                : 'bg-zinc-200/70 dark:bg-zinc-800 hover:bg-brand-500/20'
            }`}
            title={data.collapsed ? 'Expand branch' : 'Collapse branch'}
          >
            {data.collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-brand-500 !border-none" />
    </div>
  );
}

const nodeTypes = { mindNode: MindMapCustomNode };

function buildTreeLayout(root, collapsedIds, onToggle) {
  const nodes = [];
  const edges = [];
  if (!root) return { nodes, edges };

  const X_GAP = 270;
  const Y_GAP = 86;

  function countLeaves(node) {
    const isCollapsed = collapsedIds.has(node.id);
    if (isCollapsed || !node.children || node.children.length === 0) return 1;
    return node.children.reduce((acc, ch) => acc + countLeaves(ch), 0);
  }

  let currentY = 0;

  function traverse(node, depth, parentId) {
    const isCollapsed = collapsedIds.has(node.id);
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const leaves = countLeaves(node);

    let yPos;
    if (!hasChildren || isCollapsed) {
      yPos = currentY * Y_GAP;
      currentY += 1;
    } else {
      const startY = currentY;
      node.children.forEach((child) => traverse(child, depth + 1, node.id));
      const endY = currentY - 1;
      yPos = ((startY + endY) / 2) * Y_GAP;
    }

    nodes.push({
      id: node.id,
      type: 'mindNode',
      position: { x: depth * X_GAP, y: yPos },
      data: {
        nodeId: node.id,
        label: node.label,
        description: node.description,
        pageReference: node.page_reference,
        depth,
        hasChildren,
        collapsed: isCollapsed,
        onToggle,
      },
    });

    if (parentId) {
      edges.push({
        id: `e-${parentId}-${node.id}`,
        source: parentId,
        target: node.id,
        type: 'smoothstep',
        animated: false,
        style: { stroke: '#6366f1', strokeWidth: 1.75, opacity: 0.65 },
      });
    }

    return leaves;
  }

  traverse(root, 0, null);
  return { nodes, edges };
}

export default function MindMapTab({ docId, docTitle, onSelectPage }) {
  const [mindMap, setMindMap] = useState(null);
  const [collapsedIds, setCollapsedIds] = useState(new Set());
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const flowWrapperRef = useRef(null);

  const loadMindMap = async (force = false) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getMindMap(docId, force);
      setMindMap(res.data);
      setCollapsedIds(new Set());
      setSelectedNode(res.data?.root || null);
    } catch (err) {
      setError(err.message || 'Failed to generate mind map.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMindMap(false);
  }, [docId]);

  const toggleNode = useCallback((nodeId) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const { nodes, edges } = useMemo(
    () => buildTreeLayout(mindMap?.root, collapsedIds, toggleNode),
    [mindMap, collapsedIds, toggleNode]
  );

  const exportPng = async () => {
    if (!flowWrapperRef.current) return;
    const dataUrl = await toPng(flowWrapperRef.current, {
      backgroundColor: document.documentElement.classList.contains('dark') ? '#09090b' : '#ffffff',
      pixelRatio: 2,
    });
    const link = document.createElement('a');
    link.download = `${(docTitle || 'mindmap').replace(/[^a-z0-9-_]+/gi, '_')}_mindmap.png`;
    link.href = dataUrl;
    link.click();
  };

  const exportPdf = async () => {
    if (!flowWrapperRef.current) return;
    const dataUrl = await toPng(flowWrapperRef.current, {
      backgroundColor: '#ffffff',
      pixelRatio: 2,
    });
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    pdf.setFontSize(14);
    pdf.text(`${docTitle || 'Document'} — Mind Map`, 32, 32);
    pdf.addImage(dataUrl, 'PNG', 24, 48, pageW - 48, pageH - 72, undefined, 'FAST');
    pdf.save(`${(docTitle || 'mindmap').replace(/[^a-z0-9-_]+/gi, '_')}_mindmap.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-brand-500" />
          <span className="text-sm font-semibold">
            {mindMap?.central_topic || 'Interactive Concept Mind Map'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportPng}
            disabled={!mindMap || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            <FileImage className="w-3.5 h-3.5" /> PNG
          </button>
          <button
            onClick={exportPdf}
            disabled={!mindMap || loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            onClick={() => loadMindMap(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Regenerate
          </button>
        </div>
      </div>

      {loading && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-12 text-center space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-brand-500 mx-auto" />
          <p className="text-sm font-medium">Structuring hierarchical concept map...</p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-center gap-3 text-sm text-red-500">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {!loading && mindMap && (
        <>
          <div
            ref={flowWrapperRef}
            className="h-[540px] w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#09090b] overflow-hidden"
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              onNodeClick={(_, node) => setSelectedNode(node.data)}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} size={1} color="#71717a33" />
              <Controls />
              <MiniMap pannable zoomable />
            </ReactFlow>
          </div>

          {selectedNode && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                  {selectedNode.label}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {selectedNode.description || mindMap.summary || 'Click nodes to inspect concept details or toggle branches.'}
                </p>
              </div>
              {(selectedNode.pageReference || selectedNode.page_reference) && (
                <button
                  onClick={() => onSelectPage?.(selectedNode.pageReference || selectedNode.page_reference)}
                  className="px-2.5 py-1 rounded-lg bg-brand-500/10 text-brand-600 dark:text-brand-400 text-xs font-mono"
                >
                  Jump to Page {selectedNode.pageReference || selectedNode.page_reference}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
