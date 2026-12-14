import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ReactFlow,
  useReactFlow,
  type EdgeTypes,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, FolderOpen, Plus, Sparkles, Upload, UserPlus } from 'lucide-react';
import type {
  AppFlowEdge,
  AppFlowNode,
  FamilyMember,
  FamilyTreeData,
} from '../types/family';
import { useAnimatedNodes } from '../hooks/useAnimatedNodes';
import { MEMBER_NODE_HEIGHT, MEMBER_NODE_WIDTH } from '../utils/layoutEngine';
import { toRomanNumeral } from '../utils/validation';
import { TRANSLATIONS, type AppLanguage, type AppTheme } from '../utils/preferences';
import { FamilyNode } from './FamilyNode';
import { SpouseConnector } from './SpouseConnector';
import { SiblingHubNode } from './SiblingHubNode';
import { RelationshipEdge } from './RelationshipEdge';
import { UpcomingBirthdaysWidget } from './UpcomingBirthdaysWidget';

const nodeTypes: NodeTypes = {
  familyMember: FamilyNode,
  spouseConnector: SpouseConnector,
  siblingHub: SiblingHubNode,
};

const edgeTypes: EdgeTypes = {
  relationship: RelationshipEdge,
};

export interface CanvasController {
  zoomIn: () => void;
  zoomOut: () => void;
  fitView: () => void;
  resetView: () => void;
  focusMember: (memberId: string) => void;
}

interface FamilyTreeProps {
  treeData: FamilyTreeData;
  activeTreeName: string;
  returnTreeName: string | null;
  savedTreeCount: number;
  targetNodes: AppFlowNode[];
  edges: AppFlowEdge[];
  generations: { level: number; y: number; memberIds: string[] }[];
  flowContainerRef: React.RefObject<HTMLDivElement>;
  isViewingSample: boolean;
  language: AppLanguage;
  theme: AppTheme;
  onSelectMember: (memberId: string | null) => void;
  onAddFirstMember: () => void;
  onOpenImport: () => void;
  onOpenSavedTrees: () => void;
  onLoadSample: () => void;
  onExitSample: () => void;
  onCreateNewTree: () => void;
  onClearCurrentTree: () => void;
  onRenameActiveTree: (newTitle: string) => void;
  onZoomChange: (zoomPercent: number) => void;
  onRegisterController: (ctrl: CanvasController) => void;
}

export function FamilyTree({
  treeData,
  activeTreeName,
  returnTreeName,
  savedTreeCount,
  targetNodes,
  edges,
  generations,
  flowContainerRef,
  isViewingSample,
  language,
  theme,
  onSelectMember,
  onAddFirstMember,
  onOpenImport,
  onOpenSavedTrees,
  onLoadSample,
  onExitSample,
  onCreateNewTree,
  onRenameActiveTree,
  onZoomChange,
  onRegisterController,
}: FamilyTreeProps) {
  const reactFlow = useReactFlow<AppFlowNode, AppFlowEdge>();
  const animatedNodes = useAnimatedNodes(targetNodes);
  const t = TRANSLATIONS[language];
  const [activeGenFilter, setActiveGenFilter] = useState<number | 'all'>('all');
  const [welcomeTitleDraft, setWelcomeTitleDraft] = useState(activeTreeName);
  const didInitialFitRef = useRef(false);

  useEffect(() => {
    setWelcomeTitleDraft(activeTreeName);
  }, [activeTreeName]);

  const handleFitView = useCallback(() => {
    setActiveGenFilter('all');
    void reactFlow.fitView({ padding: 0.22, duration: 520, maxZoom: 1.15 });
  }, [reactFlow]);

  const handleResetView = useCallback(() => {
    setActiveGenFilter('all');
    if (targetNodes.length === 0) {
      void reactFlow.setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 420 });
      return;
    }
    void reactFlow.fitView({ padding: 0.2, duration: 520, minZoom: 0.85, maxZoom: 1 });
  }, [reactFlow, targetNodes.length]);

  const handleFocusMember = useCallback(
    (memberId: string) => {
      const target = targetNodes.find((n) => n.id === memberId);
      if (!target) return;
      onSelectMember(memberId);
      const centerX = target.position.x + MEMBER_NODE_WIDTH / 2;
      const centerY = target.position.y + MEMBER_NODE_HEIGHT / 2;
      const nextZoom = Math.max(reactFlow.getZoom(), 0.95);
      void reactFlow.setCenter(centerX, centerY, { zoom: nextZoom, duration: 550 });
    },
    [onSelectMember, reactFlow, targetNodes]
  );

  const handleFocusGeneration = useCallback(
    (genLevel: number) => {
      const gen = generations.find((g) => g.level === genLevel);
      if (!gen || gen.memberIds.length === 0) return;
      setActiveGenFilter(genLevel);
      void reactFlow.fitView({
        nodes: gen.memberIds.map((id) => ({ id })),
        padding: 0.35,
        duration: 580,
        maxZoom: 1.12,
      });
    },
    [generations, reactFlow]
  );

  useEffect(() => {
    onRegisterController({
      zoomIn: () => void reactFlow.zoomIn({ duration: 240 }),
      zoomOut: () => void reactFlow.zoomOut({ duration: 240 }),
      fitView: handleFitView,
      resetView: handleResetView,
      focusMember: handleFocusMember,
    });
  }, [
    handleFitView,
    handleFocusMember,
    handleResetView,
    onRegisterController,
    reactFlow,
  ]);

  useEffect(() => {
    if (!didInitialFitRef.current && targetNodes.length > 0) {
      didInitialFitRef.current = true;
      const timer = setTimeout(() => {
        void reactFlow.fitView({ padding: 0.22, duration: 450, maxZoom: 1.05 });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [reactFlow, targetNodes.length]);

  void (null as unknown as FamilyMember);

  return (
    <div ref={flowContainerRef} className="relative h-full w-full flex-1 overflow-hidden">
      {/* Smooth crossfading Light / Dark background layers */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-cover bg-center transition-opacity duration-500 ease-in-out ${
          theme === 'dark' ? 'opacity-0' : 'opacity-100'
        }`}
        style={{ backgroundImage: "url('/bg-pattern.jpg')" }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-cover bg-center transition-opacity duration-500 ease-in-out ${
          theme === 'dark' ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ backgroundImage: "url('/bg-dark.jpg')" }}
      />
      <ReactFlow
        nodes={animatedNodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionMode={ConnectionMode.Loose}
        onPaneClick={() => onSelectMember(null)}
        onMove={(_, viewport) => {
          onZoomChange(Math.round(viewport.zoom * 100));
        }}
        onInit={(instance) => {
          onZoomChange(Math.round(instance.getZoom() * 100));
        }}
        minZoom={0.2}
        maxZoom={1.85}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={true}
        zoomOnDoubleClick={false}
        panOnScroll={false}
        zoomOnScroll={true}
        proOptions={{ hideAttribution: true }}
      >
        {theme === 'light' && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={26}
            size={1.15}
            color="#DFDBD2"
          />
        )}
      </ReactFlow>

      {/* Right-side Circular Birthday Cap Button (Next 30 Days) */}
      <UpcomingBirthdaysWidget
        members={treeData.members}
        language={language}
        onFocusMember={handleFocusMember}
      />

      {/* Non-destructive Sample Preview Banner with 1-click return to user's own saved tree */}
      <AnimatePresence>
        {isViewingSample && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            data-export-ignore="true"
            className="pointer-events-auto absolute bottom-4 left-3 z-20 flex max-w-[calc(100vw-6rem)] flex-wrap items-center justify-center gap-1.5 rounded-full border border-union-border bg-white/95 px-3 py-1 text-[11px] text-ink-muted shadow-sm backdrop-blur-md sm:bottom-auto sm:left-1/2 sm:top-3.5 sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:gap-2.5 sm:px-4 sm:py-1.5 sm:text-xs"
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-union-deep">
              <Sparkles className="h-3.5 w-3.5 text-union-accent" />
              <span>Sample tree</span>
            </span>
            {returnTreeName && (
              <>
                <span className="text-canvas-border" aria-hidden="true">
                  |
                </span>
                <button
                  type="button"
                  onClick={onExitSample}
                  className="inline-flex items-center gap-1 font-semibold text-ink underline-offset-2 hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back to {returnTreeName}</span>
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty Canvas Welcome State */}
      <AnimatePresence>
        {treeData.members.length === 0 && !isViewingSample && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-6"
          >
            <div className="pointer-events-auto relative max-w-md rounded-2xl border border-canvas-border bg-white/95 p-7 text-center shadow-floating backdrop-blur-md">
              {savedTreeCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenSavedTrees}
                  className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
              )}
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-union-border bg-union-surface text-union-deep">
                <UserPlus className="h-5 w-5" strokeWidth={1.8} />
              </div>
              <h2 className="font-serif text-2xl font-medium text-ink">
                Start a Family Tree
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Name your tree and add the first person.
              </p>

              {/* Inline Family Tree Title Input */}
              <div className="mt-4 text-left">
                <label
                  htmlFor="welcome-tree-title"
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-ink-subtle"
                >
                  Tree Title
                </label>
                <input
                  id="welcome-tree-title"
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Sharma Family, Mom's Side"
                  value={welcomeTitleDraft}
                  onChange={(e) => setWelcomeTitleDraft(e.target.value)}
                  onBlur={() => {
                    const trimmed = welcomeTitleDraft.trim();
                    if (trimmed && trimmed !== activeTreeName) {
                      onRenameActiveTree(trimmed);
                    } else {
                      setWelcomeTitleDraft(activeTreeName);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-full rounded-xl border border-canvas-border bg-canvas px-3.5 py-2 text-center text-sm font-semibold text-ink transition-colors placeholder:font-normal placeholder:text-ink-subtle/60 hover:border-stone-300"
                />
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onAddFirstMember}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-canvas shadow-sm transition-colors hover:bg-stone-800 active:scale-[0.98]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add First Member</span>
                </button>

                {savedTreeCount > 0 && (
                  <button
                    type="button"
                    onClick={onOpenSavedTrees}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-canvas-border bg-white px-3.5 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas-subtle active:scale-[0.98]"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-union-accent" />
                    <span>My Saved Trees ({savedTreeCount})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-canvas-border bg-white px-3.5 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas-subtle active:scale-[0.98]"
                >
                  <Upload className="h-3.5 w-3.5 text-ink-muted" />
                  <span>Import JSON</span>
                </button>
              </div>

              <div className="mt-4 border-t border-canvas-border/70 pt-3.5">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink-subtle transition-colors hover:text-ink"
                >
                  <Sparkles className="h-3 w-3 text-union-accent" />
                  <span>View sample tree</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top-left Generational Navigator & New Tree shortcut (bottom-left kept completely clean) */}
      {generations.length > 0 && (
        <div
          data-export-ignore="true"
          className="pointer-events-auto absolute left-4 top-3.5 z-20 flex flex-wrap items-center gap-2"
        >
          <div
            role="group"
            aria-label="Navigate generations"
            className="flex items-center gap-1 rounded-xl border border-canvas-border bg-white/95 p-1 shadow-sm backdrop-blur-md"
          >
            <button
              type="button"
              onClick={handleFitView}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
                activeGenFilter === 'all'
                  ? 'bg-ink text-canvas'
                  : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink'
              }`}
            >
              {t.all}
            </button>
            {generations.map((g) => (
              <button
                key={g.level}
                type="button"
                onClick={() => handleFocusGeneration(g.level)}
                title={`Focus Generation ${toRomanNumeral(g.level + 1)} (${g.memberIds.length} ${
                  g.memberIds.length === 1 ? 'member' : 'members'
                })`}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all active:scale-95 ${
                  activeGenFilter === g.level
                    ? 'bg-union-surface font-semibold text-union-deep'
                    : 'text-ink-muted hover:bg-canvas-subtle hover:text-ink'
                }`}
              >
                {language === 'hi' ? 'पीढ़ी' : 'Gen'} {toRomanNumeral(g.level + 1)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onCreateNewTree}
            title="Create a new saved family tree without losing your current one"
            className="inline-flex items-center gap-1.5 rounded-xl border border-canvas-border bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-ink shadow-sm backdrop-blur-md transition-colors hover:bg-canvas-subtle active:scale-95"
          >
            <Plus className="h-3.5 w-3.5 text-union-accent" />
            <span>{t.newTree}</span>
          </button>
        </div>
      )}
    </div>
  );
}
