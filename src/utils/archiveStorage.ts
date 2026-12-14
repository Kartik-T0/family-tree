import { SAMPLE_FAMILY_TREE } from '../data/sampleArchive';
import type { FamilyTreeData } from '../types/family';
import { validateAndParseFamilyJson } from './validation';

export interface SavedFamilyArchive {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  data: FamilyTreeData;
}

export const SAMPLE_ARCHIVE_ID = '__sample__';
export const DRAFT_ARCHIVE_ID = '__draft__';

const ARCHIVES_STORAGE_KEY = 'heirloom.archives.v2';
const ACTIVE_ID_STORAGE_KEY = 'heirloom.activeArchiveId.v2';
const LAST_USER_ID_STORAGE_KEY = 'heirloom.lastUserArchiveId.v2';

// Legacy v1 single-tree keys for seamless migration
const LEGACY_TREE_KEY = 'heirloom.familyTree.v1';
const LEGACY_SAMPLE_FLAG_KEY = 'heirloom.isSample.v1';

export function generateArchiveId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tree-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `tree-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function formatTimestampDdMmYyyy(timestamp: number): string {
  const dt = new Date(timestamp);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}, ${hh}:${min}`;
}

export interface InitialWorkspaceState {
  archives: SavedFamilyArchive[];
  activeId: string; // SavedFamilyArchive.id | SAMPLE_ARCHIVE_ID | DRAFT_ARCHIVE_ID
  lastUserArchiveId: string | null;
  initialDraftTitle: string;
}

/**
 * Loads all saved family trees on this device.
 * Only trees with at least 1 family member are stored in the directory.
 */
export function loadWorkspaceFromDevice(): InitialWorkspaceState {
  try {
    const rawArchives = localStorage.getItem(ARCHIVES_STORAGE_KEY);
    if (rawArchives) {
      const parsed = JSON.parse(rawArchives);
      if (Array.isArray(parsed)) {
        const validArchives: SavedFamilyArchive[] = [];
        for (const entry of parsed) {
          if (
            entry &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            typeof entry.name === 'string' &&
            entry.data
          ) {
            const validated = validateAndParseFamilyJson(JSON.stringify(entry.data));
            // Only include populated trees (at least 1 member) in the saved directory
            if (validated.valid && validated.data && validated.data.members.length > 0) {
              validArchives.push({
                id: entry.id,
                name: entry.name.trim() || 'Untitled Family Tree',
                createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : Date.now(),
                updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
                data: validated.data,
              });
            }
          }
        }

        const storedActiveId = localStorage.getItem(ACTIVE_ID_STORAGE_KEY);
        const storedLastUserId = localStorage.getItem(LAST_USER_ID_STORAGE_KEY);

        if (validArchives.length > 0) {
          const activeExists =
            storedActiveId === SAMPLE_ARCHIVE_ID ||
            storedActiveId === DRAFT_ARCHIVE_ID ||
            validArchives.some((a) => a.id === storedActiveId);
          const resolvedActiveId = activeExists
            ? storedActiveId!
            : validArchives[0].id;
          const resolvedLastUser = validArchives.some((a) => a.id === storedLastUserId)
            ? storedLastUserId
            : validArchives[0].id;

          return {
            archives: validArchives,
            activeId: resolvedActiveId,
            lastUserArchiveId: resolvedLastUser,
            initialDraftTitle: `Family Tree ${validArchives.length + 1}`,
          };
        }
      }
    }

    // Check legacy v1 single-tree storage and migrate only if non-sample and non-empty
    const legacyRaw = localStorage.getItem(LEGACY_TREE_KEY);
    const legacyWasSample = localStorage.getItem(LEGACY_SAMPLE_FLAG_KEY) === 'true';
    if (legacyRaw && !legacyWasSample) {
      const parsedLegacy = validateAndParseFamilyJson(legacyRaw);
      if (parsedLegacy.valid && parsedLegacy.data && parsedLegacy.data.members.length > 0) {
        const now = Date.now();
        const migrated: SavedFamilyArchive = {
          id: generateArchiveId(),
          name: 'My Family Tree',
          createdAt: now,
          updatedAt: now,
          data: parsedLegacy.data,
        };
        return {
          archives: [migrated],
          activeId: migrated.id,
          lastUserArchiveId: migrated.id,
          initialDraftTitle: 'Family Tree 2',
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  // No populated trees yet: start in unsaved Draft mode so nothing is added to the directory
  // until the user actually adds their first family member.
  return {
    archives: [],
    activeId: DRAFT_ARCHIVE_ID,
    lastUserArchiveId: null,
    initialDraftTitle: 'My Family Tree',
  };
}

export function saveWorkspaceToDevice(
  archives: SavedFamilyArchive[],
  activeId: string,
  lastUserArchiveId: string | null
): void {
  try {
    const populatedOnly = archives.filter((a) => a.data.members.length > 0);
    localStorage.setItem(ARCHIVES_STORAGE_KEY, JSON.stringify(populatedOnly));
    localStorage.setItem(ACTIVE_ID_STORAGE_KEY, activeId);
    if (lastUserArchiveId) {
      localStorage.setItem(LAST_USER_ID_STORAGE_KEY, lastUserArchiveId);
    } else {
      localStorage.removeItem(LAST_USER_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function cloneSampleTreeData(): FamilyTreeData {
  return {
    members: SAMPLE_FAMILY_TREE.members.map((m) => ({ ...m })),
    relationships: SAMPLE_FAMILY_TREE.relationships.map((r) => ({ ...r })),
  };
}
