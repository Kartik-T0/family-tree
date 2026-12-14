import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  AddMemberOptions,
  FamilyMember,
  FamilyTreeData,
} from './types/family';
import {
  cloneSampleTreeData,
  DRAFT_ARCHIVE_ID,
  generateArchiveId,
  loadWorkspaceFromDevice,
  SAMPLE_ARCHIVE_ID,
  saveWorkspaceToDevice,
  type SavedFamilyArchive,
} from './utils/archiveStorage';
import { buildFamilyGraph } from './utils/layoutEngine';
import {
  addMemberWithRelationship,
  removeMemberFromTree,
  updateMemberInTree,
} from './utils/relationshipEngine';
import { NavigationBar } from './components/NavigationBar';
import { FamilyTree, type CanvasController } from './components/FamilyTree';
import { NodeContextMenu } from './components/NodeContextMenu';
import { MemberForm, type MemberFormModalState } from './components/MemberForm';
import { ConfirmDeleteDialog } from './components/ConfirmDeleteDialog';
import { ConfirmClearTreeDialog } from './components/ConfirmClearTreeDialog';
import {
  loadPreferences,
  savePreferences,
  type AppPreferences,
} from './utils/preferences';
import { MemberDetailsDrawer } from './components/MemberDetailsDrawer';
import { ImportExport, type ImportExportMode } from './components/ImportExport';
import { SavedTreesModal } from './components/SavedTreesModal';
import { UserPlus } from 'lucide-react';

const EMPTY_TREE_DATA: FamilyTreeData = { members: [], relationships: [] };

export default function App() {
  const initialWorkspace = useMemo(() => loadWorkspaceFromDevice(), []);

  const [archives, setArchives] = useState<SavedFamilyArchive[]>(initialWorkspace.archives);
  const [activeArchiveId, setActiveArchiveId] = useState<string>(initialWorkspace.activeId);
  const [lastUserArchiveId, setLastUserArchiveId] = useState<string | null>(
    initialWorkspace.lastUserArchiveId
  );
  // Pending title for an initiated-but-not-yet-populated new tree (not saved to directory until 1st member is added)
  const [draftTreeTitle, setDraftTreeTitle] = useState<string>(
    initialWorkspace.initialDraftTitle
  );

  // Isolated read-only sample data so viewing sample data never overwrites saved trees
  const sampleData = useMemo(() => cloneSampleTreeData(), []);

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [isSavedTreesOpen, setIsSavedTreesOpen] = useState<boolean>(false);

  // Organic animation tracking & collapse/expand state
  const [newMemberIds, setNewMemberIds] = useState<Set<string>>(() => new Set());
  const [deletingMemberIds, setDeletingMemberIds] = useState<Set<string>>(() => new Set());
  const [collapsedMemberIds, setCollapsedMemberIds] = useState<Set<string>>(() => new Set());

  // Context menu & dialogs
  const [contextMenuState, setContextMenuState] = useState<{
    memberId: string;
    triggerEl: HTMLButtonElement;
  } | null>(null);
  const [memberFormModal, setMemberFormModal] = useState<MemberFormModalState | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<FamilyMember | null>(null);
  const [isClearTreeDialogOpen, setIsClearTreeDialogOpen] = useState<boolean>(false);
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());

  useEffect(() => {
    savePreferences(preferences);
    const root = document.documentElement;
    root.classList.toggle('dark', preferences.theme === 'dark');
    root.style.fontSize =
      preferences.fontSize === 'sm' ? '14px' : preferences.fontSize === 'lg' ? '18px' : '16px';
    root.lang = preferences.language;
  }, [preferences]);
  const [importExportMode, setImportExportMode] = useState<ImportExportMode>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const flowContainerRef = useRef<HTMLDivElement>(null);
  const canvasCtrlRef = useRef<CanvasController | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Persist only populated saved trees to localStorage
  useEffect(() => {
    saveWorkspaceToDevice(archives, activeArchiveId, lastUserArchiveId);
  }, [archives, activeArchiveId, lastUserArchiveId]);

  const isViewingSample = activeArchiveId === SAMPLE_ARCHIVE_ID;
  const isDraftMode = activeArchiveId === DRAFT_ARCHIVE_ID;

  const activeUserArchive = useMemo(
    () => archives.find((a) => a.id === activeArchiveId) ?? null,
    [archives, activeArchiveId]
  );

  const returnUserArchive = useMemo(
    () =>
      archives.find((a) => a.id === lastUserArchiveId) ??
      archives[0] ??
      null,
    [archives, lastUserArchiveId]
  );

  const treeData: FamilyTreeData = isViewingSample
    ? sampleData
    : isDraftMode
      ? EMPTY_TREE_DATA
      : activeUserArchive?.data ?? EMPTY_TREE_DATA;

  const activeTreeName = isViewingSample
    ? 'Sample Data'
    : isDraftMode
      ? draftTreeTitle
      : activeUserArchive?.name ?? draftTreeTitle;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  /**
   * Commits a tree mutation:
   * - If in Draft Mode (a newly initiated tree with 0 members), adding the 1st member
   *   now officially saves it into the `archives` directory!
   * - If viewing Sample Data, forks into a new saved archive without overwriting existing trees.
   * - If removing the last remaining member of a saved tree, removes the empty shell from `archives`
   *   and returns it to Draft Mode so empty trees never clutter the directory.
   */
  const commitTreeMutation = useCallback(
    (updater: (current: FamilyTreeData) => FamilyTreeData) => {
      const now = Date.now();

      if (activeArchiveId === DRAFT_ARCHIVE_ID) {
        const nextData = updater(EMPTY_TREE_DATA);
        if (nextData.members.length === 0) return;
        const newId = generateArchiveId();
        const createdArchive: SavedFamilyArchive = {
          id: newId,
          name: draftTreeTitle.trim() || `Family Tree ${archives.length + 1}`,
          createdAt: now,
          updatedAt: now,
          data: nextData,
        };
        setArchives((prev) => [createdArchive, ...prev]);
        setActiveArchiveId(newId);
        setLastUserArchiveId(newId);
        return;
      }

      if (activeArchiveId === SAMPLE_ARCHIVE_ID) {
        const forkedData = updater(sampleData);
        if (forkedData.members.length === 0) {
          setDraftTreeTitle('My Family Tree');
          setActiveArchiveId(DRAFT_ARCHIVE_ID);
          return;
        }
        const newId = generateArchiveId();
        const forkedArchive: SavedFamilyArchive = {
          id: newId,
          name: 'Sample Family (Copy)',
          createdAt: now,
          updatedAt: now,
          data: forkedData,
        };
        setArchives((prev) => [forkedArchive, ...prev]);
        setActiveArchiveId(newId);
        setLastUserArchiveId(newId);
        return;
      }

      const currentArch = archives.find((a) => a.id === activeArchiveId);
      if (!currentArch) return;

      const updatedData = updater(currentArch.data);
      if (updatedData.members.length === 0) {
        // Keep directory free of empty 0-member trees by reverting to an unsaved draft with the same title
        const remaining = archives.filter((a) => a.id !== activeArchiveId);
        setArchives(remaining);
        setDraftTreeTitle(currentArch.name);
        setActiveArchiveId(DRAFT_ARCHIVE_ID);
        setLastUserArchiveId(remaining[0]?.id ?? null);
        return;
      }

      setArchives((prev) =>
        prev.map((arch) =>
          arch.id === activeArchiveId
            ? { ...arch, updatedAt: now, data: updatedData }
            : arch
        )
      );
    },
    [activeArchiveId, archives, draftTreeTitle, sampleData]
  );

  const handleOpenNodeMenu = useCallback(
    (memberId: string, triggerEl: HTMLButtonElement) => {
      setContextMenuState((prev) =>
        prev?.memberId === memberId ? null : { memberId, triggerEl }
      );
    },
    []
  );

  const handleSelectMember = useCallback((memberId: string | null) => {
    setContextMenuState(null);
    setSelectedMemberId(memberId);
  }, []);

  const fitCanvasSoon = useCallback(() => {
    window.setTimeout(() => {
      canvasCtrlRef.current?.fitView();
    }, 90);
  }, []);

  const handleToggleCollapse = useCallback(
    (memberId: string) => {
      setCollapsedMemberIds((prev) => {
        const next = new Set(prev);
        if (next.has(memberId)) next.delete(memberId);
        else next.add(memberId);
        return next;
      });
      fitCanvasSoon();
    },
    [fitCanvasSoon]
  );

  const layout = useMemo(
    () =>
      buildFamilyGraph(treeData, {
        selectedMemberId,
        openMenuMemberId: contextMenuState?.memberId ?? null,
        collapsedMemberIds,
        newMemberIds,
        deletingMemberIds,
        onOpenMenu: handleOpenNodeMenu,
        onSelect: handleSelectMember,
        onToggleCollapse: handleToggleCollapse,
      }),
    [
      treeData,
      selectedMemberId,
      contextMenuState?.memberId,
      collapsedMemberIds,
      newMemberIds,
      deletingMemberIds,
      handleOpenNodeMenu,
      handleSelectMember,
      handleToggleCollapse,
    ]
  );

  const selectedMember = useMemo(
    () => treeData.members.find((m) => m.id === selectedMemberId) ?? null,
    [treeData.members, selectedMemberId]
  );

  const contextMenuMember = useMemo(
    () =>
      contextMenuState
        ? treeData.members.find((m) => m.id === contextMenuState.memberId) ?? null
        : null,
    [contextMenuState, treeData.members]
  );

  const handleCreateMember = useCallback(
    (memberInput: Omit<FamilyMember, 'id'>, options?: AddMemberOptions) => {
      const wasEmpty = treeData.members.length === 0;
      const wasSample = activeArchiveId === SAMPLE_ARCHIVE_ID;
      const wasDraft = activeArchiveId === DRAFT_ARCHIVE_ID;
      const { nextData, createdMember } = addMemberWithRelationship(
        treeData,
        memberInput,
        options
      );

      setNewMemberIds(new Set([createdMember.id]));
      commitTreeMutation(() => nextData);

      showToast(
        wasSample
          ? `Saved as “Sample Family (Copy)” and added ${createdMember.name}.`
          : wasDraft
            ? `Saved “${draftTreeTitle}” to My Trees with ${createdMember.name}.`
            : `Added ${createdMember.name} to ${activeTreeName}.`
      );

      window.setTimeout(() => {
        setNewMemberIds((prev) => {
          const copy = new Set(prev);
          copy.delete(createdMember.id);
          return copy;
        });
      }, 900);

      if (wasEmpty) {
        fitCanvasSoon();
      }
    },
    [
      activeArchiveId,
      activeTreeName,
      commitTreeMutation,
      draftTreeTitle,
      fitCanvasSoon,
      showToast,
      treeData,
    ]
  );

  const handleUpdateMember = useCallback(
    (updated: FamilyMember) => {
      const wasSample = activeArchiveId === SAMPLE_ARCHIVE_ID;
      commitTreeMutation((prev) => updateMemberInTree(prev, updated));
      showToast(
        wasSample
          ? 'Saved edits to a new tree “Sample Family (Copy)”.'
          : `Updated ${updated.name}.`
      );
    },
    [activeArchiveId, commitTreeMutation, showToast]
  );

  const handleConfirmDeleteMember = useCallback(
    (member: FamilyMember) => {
      setMemberToDelete(null);
      setDeletingMemberIds((prev) => new Set(prev).add(member.id));
      if (selectedMemberId === member.id) {
        setSelectedMemberId(null);
      }

      window.setTimeout(() => {
        commitTreeMutation((prev) => removeMemberFromTree(prev, member.id));
        setDeletingMemberIds((prev) => {
          const copy = new Set(prev);
          copy.delete(member.id);
          return copy;
        });
        showToast(`Removed ${member.name} from the family tree.`);
      }, 260);
    },
    [commitTreeMutation, selectedMemberId, showToast]
  );

  // Switch between saved family trees on this device
  const handleSelectSavedArchive = useCallback(
    (archiveId: string) => {
      const target = archives.find((a) => a.id === archiveId);
      if (!target) return;
      setSelectedMemberId(null);
      setContextMenuState(null);
      setActiveArchiveId(target.id);
      setLastUserArchiveId(target.id);
      fitCanvasSoon();
      showToast(`Opened “${target.name}”.`);
    },
    [archives, fitCanvasSoon, showToast]
  );

  /**
   * Initiating a new tree opens an unsaved Draft canvas — it is NOT added to `archives`
   * until the user actually adds the first family member.
   */
  const handleInitiateNewTree = useCallback(
    (name?: string) => {
      const nextTitle =
        name?.trim() ||
        (archives.length === 0 ? 'My Family Tree' : `Family Tree ${archives.length + 1}`);
      setSelectedMemberId(null);
      setContextMenuState(null);
      setDraftTreeTitle(nextTitle);
      setActiveArchiveId(DRAFT_ARCHIVE_ID);
    },
    [archives.length]
  );

  const handleRenameArchive = useCallback(
    (archiveId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;

      if (archiveId === DRAFT_ARCHIVE_ID) {
        setDraftTreeTitle(trimmed);
        return;
      }

      const now = Date.now();
      setArchives((prev) =>
        prev.map((a) =>
          a.id === archiveId ? { ...a, name: trimmed, updatedAt: now } : a
        )
      );
      showToast(`Updated title to “${trimmed}”.`);
    },
    [showToast]
  );

  const handleDeleteArchive = useCallback(
    (archiveId: string) => {
      const deleted = archives.find((a) => a.id === archiveId);
      const remaining = archives.filter((a) => a.id !== archiveId);
      setArchives(remaining);

      if (remaining.length === 0) {
        setDraftTreeTitle('My Family Tree');
        setActiveArchiveId(DRAFT_ARCHIVE_ID);
        setLastUserArchiveId(null);
      } else if (activeArchiveId === archiveId) {
        setActiveArchiveId(remaining[0].id);
        setLastUserArchiveId(remaining[0].id);
        fitCanvasSoon();
      } else if (lastUserArchiveId === archiveId) {
        setLastUserArchiveId(remaining[0].id);
      }

      setSelectedMemberId(null);
      if (deleted) {
        showToast(`Deleted “${deleted.name}”.`);
      }
    },
    [activeArchiveId, archives, fitCanvasSoon, lastUserArchiveId, showToast]
  );

  // Non-destructive Sample Data preview & 1-click return
  const handleEnterSampleMode = useCallback(() => {
    if (activeArchiveId !== SAMPLE_ARCHIVE_ID && activeArchiveId !== DRAFT_ARCHIVE_ID) {
      setLastUserArchiveId(activeArchiveId);
    }
    setSelectedMemberId(null);
    setContextMenuState(null);
    setNewMemberIds(new Set(sampleData.members.map((m) => m.id)));
    setActiveArchiveId(SAMPLE_ARCHIVE_ID);
    fitCanvasSoon();
    window.setTimeout(() => {
      setNewMemberIds(new Set());
    }, 900);
    showToast('Viewing sample tree.');
  }, [activeArchiveId, fitCanvasSoon, sampleData.members, showToast]);

  const handleExitSampleMode = useCallback(() => {
    setSelectedMemberId(null);
    setContextMenuState(null);
    if (returnUserArchive) {
      setActiveArchiveId(returnUserArchive.id);
      setLastUserArchiveId(returnUserArchive.id);
      fitCanvasSoon();
      showToast(`Returned to “${returnUserArchive.name}”.`);
    } else {
      setActiveArchiveId(DRAFT_ARCHIVE_ID);
    }
  }, [fitCanvasSoon, returnUserArchive, showToast]);

  const handleToggleSampleMode = useCallback(() => {
    if (isViewingSample) {
      handleExitSampleMode();
    } else {
      handleEnterSampleMode();
    }
  }, [handleEnterSampleMode, handleExitSampleMode, isViewingSample]);

  const handleRequestClearCurrentTree = useCallback(() => {
    if (isViewingSample || treeData.members.length === 0) return;
    setContextMenuState(null);
    setIsClearTreeDialogOpen(true);
  }, [isViewingSample, treeData.members.length]);

  const handleConfirmClearCurrentTree = useCallback(() => {
    setIsClearTreeDialogOpen(false);
    if (isViewingSample || treeData.members.length === 0) return;

    const clearedTitle = activeTreeName;
    setSelectedMemberId(null);
    setContextMenuState(null);
    setDeletingMemberIds(new Set(treeData.members.map((m) => m.id)));

    window.setTimeout(() => {
      commitTreeMutation(() => EMPTY_TREE_DATA);
      setDeletingMemberIds(new Set());
      showToast(`Cleared “${clearedTitle}”.`);
    }, 250);
  }, [activeTreeName, commitTreeMutation, isViewingSample, showToast, treeData.members]);

  // Importing a JSON only adds to the directory if it contains at least 1 member; otherwise opens as draft
  const handleImportSuccess = useCallback(
    (importedData: FamilyTreeData, suggestedName?: string) => {
      const title = suggestedName || `Imported Tree ${archives.length + 1}`;
      setSelectedMemberId(null);
      setContextMenuState(null);

      if (importedData.members.length === 0) {
        setDraftTreeTitle(title);
        setActiveArchiveId(DRAFT_ARCHIVE_ID);
        return;
      }

      const now = Date.now();
      const importedArch: SavedFamilyArchive = {
        id: generateArchiveId(),
        name: title,
        createdAt: now,
        updatedAt: now,
        data: importedData,
      };
      setNewMemberIds(new Set(importedData.members.map((m) => m.id)));
      setArchives((prev) => [importedArch, ...prev]);
      setActiveArchiveId(importedArch.id);
      setLastUserArchiveId(importedArch.id);
      fitCanvasSoon();
      window.setTimeout(() => {
        setNewMemberIds(new Set());
      }, 900);
    },
    [archives.length, fitCanvasSoon]
  );

  return (
    <ReactFlowProvider>
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-canvas">
        <NavigationBar
          activeTreeName={activeTreeName}
          savedTreeCount={archives.length}
          memberCount={treeData.members.length}
          generationCount={layout.generationCount}
          zoomPercent={zoomPercent}
          isViewingSample={isViewingSample}
          preferences={preferences}
          onUpdatePreferences={(patch) =>
            setPreferences((prev) => ({ ...prev, ...patch }))
          }
          onRenameActiveTree={(newTitle) => {
            if (!isViewingSample) {
              handleRenameArchive(activeArchiveId, newTitle);
            }
          }}
          onOpenSavedTrees={() => setIsSavedTreesOpen(true)}
          onToggleSampleClick={handleToggleSampleMode}
          onClearTreeClick={handleRequestClearCurrentTree}
          onImportClick={() => setImportExportMode('import')}
          onExportClick={() => setImportExportMode('export')}
          onZoomIn={() => canvasCtrlRef.current?.zoomIn()}
          onZoomOut={() => canvasCtrlRef.current?.zoomOut()}
          onFitView={() => canvasCtrlRef.current?.fitView()}
          onResetView={() => canvasCtrlRef.current?.resetView()}
        />

        <main className="relative flex flex-1 overflow-hidden">
          <FamilyTree
            treeData={treeData}
            activeTreeName={activeTreeName}
            returnTreeName={returnUserArchive?.name ?? 'New Family Tree'}
            savedTreeCount={archives.length}
            targetNodes={layout.nodes}
            edges={layout.edges}
            generations={layout.generations}
            flowContainerRef={flowContainerRef}
            isViewingSample={isViewingSample}
            language={preferences.language}
            theme={preferences.theme}
            onSelectMember={handleSelectMember}
            onAddFirstMember={() => setMemberFormModal({ mode: 'add', anchorMember: null })}
            onOpenImport={() => setImportExportMode('import')}
            onOpenSavedTrees={() => setIsSavedTreesOpen(true)}
            onLoadSample={handleEnterSampleMode}
            onExitSample={handleExitSampleMode}
            onCreateNewTree={() => handleInitiateNewTree()}
            onClearCurrentTree={handleRequestClearCurrentTree}
            onRenameActiveTree={(newTitle) => {
              if (!isViewingSample) {
                handleRenameArchive(activeArchiveId, newTitle);
              }
            }}
            onZoomChange={setZoomPercent}
            onRegisterController={(ctrl) => {
              canvasCtrlRef.current = ctrl;
            }}
          />

          <MemberDetailsDrawer
            member={selectedMember}
            treeData={treeData}
            onClose={() => setSelectedMemberId(null)}
            onFocusMember={(id) => canvasCtrlRef.current?.focusMember(id)}
            onAddRelative={(member) =>
              setMemberFormModal({ mode: 'add', anchorMember: member })
            }
            onEditMember={(member) =>
              setMemberFormModal({ mode: 'edit', memberToEdit: member })
            }
            onDeleteMember={(member) => setMemberToDelete(member)}
          />
        </main>

        {/* Attached Circular Button 2-Option Menu: Add Member & Edit Member */}
        <NodeContextMenu
          member={contextMenuMember}
          triggerEl={contextMenuState?.triggerEl ?? null}
          onClose={() => setContextMenuState(null)}
          onAddRelative={(member) =>
            setMemberFormModal({ mode: 'add', anchorMember: member })
          }
          onEditMember={(member) =>
            setMemberFormModal({ mode: 'edit', memberToEdit: member })
          }
        />

        {/* Add / Edit Member Modal */}
        <MemberForm
          modalState={memberFormModal}
          treeData={treeData}
          onClose={() => setMemberFormModal(null)}
          onCreateMember={handleCreateMember}
          onUpdateMember={handleUpdateMember}
          onRequestDeleteMember={(member) => setMemberToDelete(member)}
        />

        {/* Delete Confirmation Modal */}
        <ConfirmDeleteDialog
          member={memberToDelete}
          onCancel={() => setMemberToDelete(null)}
          onConfirm={handleConfirmDeleteMember}
        />

        {/* Clear Active Tree Progress Confirmation Modal */}
        <ConfirmClearTreeDialog
          isOpen={isClearTreeDialogOpen}
          treeName={activeTreeName}
          memberCount={treeData.members.length}
          onCancel={() => setIsClearTreeDialogOpen(false)}
          onConfirm={handleConfirmClearCurrentTree}
        />

        {/* Import / Export Modal */}
        <ImportExport
          mode={importExportMode}
          activeTreeName={activeTreeName}
          treeData={treeData}
          nodes={layout.nodes}
          flowContainerRef={flowContainerRef}
          onClose={() => setImportExportMode(null)}
          onImportSuccess={handleImportSuccess}
          onNotify={showToast}
        />

        {/* Multi-Tree Device Storage Switcher Modal */}
        <SavedTreesModal
          isOpen={isSavedTreesOpen}
          archives={archives}
          activeArchiveId={activeArchiveId}
          onClose={() => setIsSavedTreesOpen(false)}
          onSelectArchive={handleSelectSavedArchive}
          onCreateArchive={handleInitiateNewTree}
          onRenameArchive={handleRenameArchive}
          onDeleteArchive={handleDeleteArchive}
          onOpenSample={handleEnterSampleMode}
        />

        {/* Subtle Status Toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-canvas-border bg-ink px-4 py-2 text-xs font-medium text-canvas shadow-floating"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Fixed Add Member FAB - rendered outside layout container for true fixed positioning */}
      {!isViewingSample && (
        <motion.button
          type="button"
          onClick={() => setMemberFormModal({ mode: 'add', anchorMember: null })}
          aria-label="Add family member"
          title="Add family member"
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 20 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.95 }}
          className="fixed bottom-5 right-5 z-[60] flex h-12 w-12 items-center justify-center rounded-full bg-ink text-canvas shadow-floating ring-4 ring-ink/15 transition-shadow hover:shadow-[0_8px_24px_rgba(0,0,0,0.18)] active:scale-95"
        >
          <UserPlus className="h-5.5 w-5.5" strokeWidth={2} />
        </motion.button>
      )}

    </ReactFlowProvider>
  );
}
