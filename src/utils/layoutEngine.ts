import { Position } from '@xyflow/react';
import type {
  AppFlowEdge,
  AppFlowNode,
  FamilyMember,
  FamilyTreeData,
  SpouseMergeSide,
} from '../types/family';
import { getParentsOf } from './relationshipEngine';
import { toComparableIsoDate } from './validation';

export const MEMBER_NODE_WIDTH = 252;
export const MEMBER_NODE_HEIGHT = 108;
export const MEMBER_BORDER_RADIUS = 54;
export const SPOUSE_OVERLAP = 52;
export const SPOUSE_GAP = -SPOUSE_OVERLAP;

// Exact Y coordinate of the bottom vertex of two R=54 capsules overlapping horizontally by 52px:
// dx = 54 - 26 = 28 => dy = sqrt(54^2 - 28^2) = 46.17 => y_bottom = 54 + 46.17 ≈ 100
export const SPOUSE_LENS_BOTTOM_Y = Math.round(
  MEMBER_BORDER_RADIUS +
    Math.sqrt(
      MEMBER_BORDER_RADIUS * MEMBER_BORDER_RADIUS -
        Math.pow(MEMBER_BORDER_RADIUS - SPOUSE_OVERLAP / 2, 2)
    )
);

export const SIBLING_HUB_SIZE = 12;
export const MIN_UNIT_GAP = 56;
export const COMPONENT_GAP = 140;
export const GENERATION_HEIGHT = 236;

interface LayoutCallbacks {
  selectedMemberId: string | null;
  openMenuMemberId: string | null;
  collapsedMemberIds?: Set<string>;
  newMemberIds: Set<string>;
  deletingMemberIds: Set<string>;
  onOpenMenu: (memberId: string, triggerEl: HTMLButtonElement) => void;
  onSelect: (memberId: string) => void;
  onToggleCollapse?: (memberId: string) => void;
}

interface SpouseBlock {
  id: string;
  generation: number;
  memberIds: string[]; // ordered left-to-right
  adjacentJoinIds: (string | null)[]; // length = memberIds.length - 1
  width: number;
  x: number; // left edge of block
}

function makeJoinId(idA: string, idB: string): string {
  return idA < idB ? `join:${idA}:${idB}` : `join:${idB}:${idA}`;
}

function compareByBirthDateThenIndex(
  aId: string,
  bId: string,
  memberMap: Map<string, FamilyMember>,
  indexMap: Map<string, number>
): number {
  const a = memberMap.get(aId);
  const b = memberMap.get(bId);
  const aDate = toComparableIsoDate(a?.birthDate);
  const bDate = toComparableIsoDate(b?.birthDate);
  if (aDate && bDate && aDate !== bDate) {
    return aDate.localeCompare(bDate);
  }
  return (indexMap.get(aId) ?? 0) - (indexMap.get(bId) ?? 0);
}

/**
 * Least-squares 1D overlap solver (VPSC block pooling):
 * Resolves horizontal overlaps across blocks on a single generation plane
 * with minimum symmetric displacement from each block's ideal position.
 */
function resolveRowOverlaps(blocks: SpouseBlock[], gap = MIN_UNIT_GAP): void {
  if (blocks.length <= 1) return;

  interface PooledGroup {
    items: SpouseBlock[];
    offsets: number[];
    totalWidth: number;
    idealStartSum: number;
    startX: number;
  }

  const stack: PooledGroup[] = [];

  for (const b of blocks) {
    const group: PooledGroup = {
      items: [b],
      offsets: [0],
      totalWidth: b.width,
      idealStartSum: b.x,
      startX: b.x,
    };
    stack.push(group);

    while (stack.length >= 2) {
      const right = stack[stack.length - 1];
      const left = stack[stack.length - 2];
      if (left.startX + left.totalWidth + gap <= right.startX) {
        break;
      }
      stack.pop();
      const rightOffset = left.totalWidth + gap;
      for (let i = 0; i < right.items.length; i++) {
        const offsetInMerged = rightOffset + right.offsets[i];
        left.items.push(right.items[i]);
        left.offsets.push(offsetInMerged);
        left.idealStartSum += right.items[i].x - offsetInMerged;
      }
      left.totalWidth += gap + right.totalWidth;
      left.startX = left.idealStartSum / left.items.length;
    }
  }

  for (const g of stack) {
    for (let i = 0; i < g.items.length; i++) {
      g.items[i].x = g.startX + g.offsets[i];
    }
  }
}

export interface LayoutResult {
  nodes: AppFlowNode[];
  edges: AppFlowEdge[];
  generationCount: number;
  generations: { level: number; y: number; memberIds: string[] }[];
}

export function buildFamilyGraph(
  data: FamilyTreeData,
  callbacks: LayoutCallbacks
): LayoutResult {
  if (data.members.length === 0) {
    return { nodes: [], edges: [], generationCount: 0, generations: [] };
  }

  // Track which members have any children in the full tree
  const fullChildrenMap = new Map<string, string[]>();
  const fullSpousesMap = new Map<string, string[]>();
  for (const r of data.relationships) {
    if (r.type === 'parent') {
      const arr = fullChildrenMap.get(r.source) ?? [];
      arr.push(r.target);
      fullChildrenMap.set(r.source, arr);
    } else if (r.type === 'spouse') {
      const a = fullSpousesMap.get(r.source) ?? [];
      a.push(r.target);
      fullSpousesMap.set(r.source, a);
      const b = fullSpousesMap.get(r.target) ?? [];
      b.push(r.source);
      fullSpousesMap.set(r.target, b);
    }
  }

  // Collect all descendants (and their non-external spouses) under collapsed nodes
  const collapsedSet = callbacks.collapsedMemberIds ?? new Set<string>();
  const hiddenMemberIds = new Set<string>();
  const queue: string[] = [];
  for (const cid of collapsedSet) {
    for (const childId of fullChildrenMap.get(cid) ?? []) {
      if (!hiddenMemberIds.has(childId)) {
        hiddenMemberIds.add(childId);
        queue.push(childId);
      }
    }
  }
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const childId of fullChildrenMap.get(curr) ?? []) {
      if (!hiddenMemberIds.has(childId)) {
        hiddenMemberIds.add(childId);
        queue.push(childId);
      }
    }
    // Also hide spouse of a hidden descendant if they have no parents outside the hidden set
    for (const spId of fullSpousesMap.get(curr) ?? []) {
      if (!hiddenMemberIds.has(spId)) {
        const spParents = getParentsOf(spId, data.relationships);
        if (spParents.length === 0 || spParents.every((p) => hiddenMemberIds.has(p))) {
          hiddenMemberIds.add(spId);
          queue.push(spId);
        }
      }
    }
  }

  const members = data.members.filter((m) => !hiddenMemberIds.has(m.id));
  const relationships = data.relationships.filter(
    (r) => !hiddenMemberIds.has(r.source) && !hiddenMemberIds.has(r.target)
  );

  const memberMap = new Map<string, FamilyMember>();
  const memberIndexMap = new Map<string, number>();
  members.forEach((m, idx) => {
    memberMap.set(m.id, m);
    memberIndexMap.set(m.id, idx);
  });

  const validRelationships = relationships.filter(
    (r) => r.source !== r.target && memberMap.has(r.source) && memberMap.has(r.target)
  );

  // 1. Connected components across all relationship types
  const undirectedAdj = new Map<string, Set<string>>();
  for (const m of members) undirectedAdj.set(m.id, new Set());
  for (const r of validRelationships) {
    undirectedAdj.get(r.source)!.add(r.target);
    undirectedAdj.get(r.target)!.add(r.source);
  }

  const visitedComp = new Set<string>();
  const components: string[][] = [];
  for (const m of members) {
    if (visitedComp.has(m.id)) continue;
    const comp: string[] = [];
    const queue = [m.id];
    visitedComp.add(m.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(curr);
      for (const next of undirectedAdj.get(curr)!) {
        if (!visitedComp.has(next)) {
          visitedComp.add(next);
          queue.push(next);
        }
      }
    }
    components.push(comp);
  }

  const globalGeneration = new Map<string, number>();
  const globalMemberX = new Map<string, number>();
  const globalSpouseSide = new Map<string, SpouseMergeSide>();
  const allBlocks: SpouseBlock[] = [];
  let componentOffsetX = 0;

  const spouseSet = new Set<string>();
  const spouseNeighbors = new Map<string, string[]>();
  for (const m of members) spouseNeighbors.set(m.id, []);
  for (const r of validRelationships) {
    if (r.type === 'spouse') {
      const key = makeJoinId(r.source, r.target);
      if (!spouseSet.has(key)) {
        spouseSet.add(key);
        spouseNeighbors.get(r.source)!.push(r.target);
        spouseNeighbors.get(r.target)!.push(r.source);
      }
    }
  }

  for (const compIds of components) {
    const compSet = new Set(compIds);
    const compRels = validRelationships.filter(
      (r) => compSet.has(r.source) && compSet.has(r.target)
    );

    // 2. Generation assignment using Union-Find on same-generation peers (spouse & sibling)
    const ufParent = new Map<string, string>();
    for (const id of compIds) ufParent.set(id, id);
    const find = (x: string): string => {
      let root = x;
      while (ufParent.get(root) !== root) root = ufParent.get(root)!;
      let curr = x;
      while (curr !== root) {
        const nxt = ufParent.get(curr)!;
        ufParent.set(curr, root);
        curr = nxt;
      }
      return root;
    };
    const union = (a: string, b: string) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) ufParent.set(rb, ra);
    };

    for (const r of compRels) {
      if (r.type === 'spouse' || r.type === 'sibling') {
        union(r.source, r.target);
      }
    }
    const childrenByParent = new Map<string, string[]>();
    for (const r of compRels) {
      if (r.type === 'parent') {
        const list = childrenByParent.get(r.source) ?? [];
        list.push(r.target);
        childrenByParent.set(r.source, list);
      }
    }
    for (const kids of childrenByParent.values()) {
      for (let i = 1; i < kids.length; i++) {
        union(kids[0], kids[i]);
      }
    }

    const clusters = new Set<string>();
    for (const id of compIds) clusters.add(find(id));

    const clusterDown = new Map<string, Set<string>>();
    const clusterUp = new Map<string, Set<string>>();
    for (const c of clusters) {
      clusterDown.set(c, new Set());
      clusterUp.set(c, new Set());
    }
    for (const r of compRels) {
      if (r.type === 'parent') {
        const cp = find(r.source);
        const cc = find(r.target);
        if (cp !== cc) {
          clusterDown.get(cp)!.add(cc);
          clusterUp.get(cc)!.add(cp);
        }
      }
    }

    const clusterGen = new Map<string, number>();
    for (const c of clusters) clusterGen.set(c, 0);
    const maxIter = clusters.size + 2;
    for (let iter = 0; iter < maxIter; iter++) {
      let changed = false;
      for (const [u, targets] of clusterDown.entries()) {
        const gu = clusterGen.get(u)!;
        for (const v of targets) {
          if (clusterGen.get(v)! < gu + 1) {
            clusterGen.set(v, gu + 1);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }

    for (let iter = 0; iter < maxIter; iter++) {
      let changed = false;
      for (const [u, targets] of clusterDown.entries()) {
        if (targets.size === 0) continue;
        let minAllowedByParents = -Infinity;
        for (const p of clusterUp.get(u)!) {
          minAllowedByParents = Math.max(minAllowedByParents, clusterGen.get(p)! + 1);
        }
        let minChildGen = Infinity;
        for (const v of targets) {
          minChildGen = Math.min(minChildGen, clusterGen.get(v)!);
        }
        const desired = minChildGen - 1;
        if (desired > clusterGen.get(u)! && desired >= minAllowedByParents) {
          clusterGen.set(u, desired);
          changed = true;
        }
      }
      if (!changed) break;
    }

    let minG = Infinity;
    for (const g of clusterGen.values()) minG = Math.min(minG, g);
    for (const id of compIds) {
      globalGeneration.set(id, clusterGen.get(find(id))! - minG);
    }

    // 3. Group each generation into merged SpouseBlocks
    const membersByGen = new Map<number, string[]>();
    let maxGen = 0;
    for (const id of compIds) {
      const g = globalGeneration.get(id)!;
      maxGen = Math.max(maxGen, g);
      const arr = membersByGen.get(g) ?? [];
      arr.push(id);
      membersByGen.set(g, arr);
    }

    const blocksByGen = new Map<number, SpouseBlock[]>();
    const blockOfMember = new Map<string, SpouseBlock>();

    for (let g = 0; g <= maxGen; g++) {
      const rowMembers = membersByGen.get(g) ?? [];
      rowMembers.sort((a, b) => compareByBirthDateThenIndex(a, b, memberMap, memberIndexMap));
      const rowSet = new Set(rowMembers);
      const seen = new Set<string>();
      const rowBlocks: SpouseBlock[] = [];

      for (const startId of rowMembers) {
        if (seen.has(startId)) continue;
        const group: string[] = [];
        const q = [startId];
        seen.add(startId);
        while (q.length > 0) {
          const curr = q.shift()!;
          group.push(curr);
          for (const sp of spouseNeighbors.get(curr) ?? []) {
            if (rowSet.has(sp) && !seen.has(sp)) {
              seen.add(sp);
              q.push(sp);
            }
          }
        }

        let ordered: string[] = [];
        if (group.length === 1) {
          ordered = group;
        } else if (group.length === 2) {
          const [a, b] = group;
          const ma = memberMap.get(a)!;
          const mb = memberMap.get(b)!;
          if (ma.gender === 'male' && mb.gender === 'female') ordered = [a, b];
          else if (mb.gender === 'male' && ma.gender === 'female') ordered = [b, a];
          else ordered = [a, b];
        } else {
          const groupSet = new Set(group);
          const endpoints = group.filter(
            (id) => (spouseNeighbors.get(id) ?? []).filter((n) => groupSet.has(n)).length <= 1
          );
          const seed = endpoints[0] ?? group[0];
          const visitedChain = new Set<string>([seed]);
          ordered = [seed];
          while (ordered.length < group.length) {
            const last = ordered[ordered.length - 1];
            const next = (spouseNeighbors.get(last) ?? []).find(
              (n) => groupSet.has(n) && !visitedChain.has(n)
            );
            if (next) {
              visitedChain.add(next);
              ordered.push(next);
            } else {
              const fallback = group.find((n) => !visitedChain.has(n))!;
              visitedChain.add(fallback);
              ordered.push(fallback);
            }
          }
        }

        const adjacentJoinIds: (string | null)[] = [];
        for (let i = 0; i < ordered.length - 1; i++) {
          const key = makeJoinId(ordered[i], ordered[i + 1]);
          adjacentJoinIds.push(spouseSet.has(key) ? key : null);
        }

        // Note: SPOUSE_GAP is negative (-SPOUSE_OVERLAP), so merged couples have combined width = 2*W - OVERLAP
        const width =
          ordered.length * MEMBER_NODE_WIDTH + Math.max(0, ordered.length - 1) * SPOUSE_GAP;

        const block: SpouseBlock = {
          id: `block:${ordered.join('+')}`,
          generation: g,
          memberIds: ordered,
          adjacentJoinIds,
          width,
          x: 0,
        };
        rowBlocks.push(block);
        for (const mid of ordered) blockOfMember.set(mid, block);
      }

      blocksByGen.set(g, rowBlocks);
    }

    const getMemberCenterOffsetInBlock = (block: SpouseBlock, memberId: string): number => {
      const idx = block.memberIds.indexOf(memberId);
      const safeIdx = idx >= 0 ? idx : 0;
      return safeIdx * (MEMBER_NODE_WIDTH + SPOUSE_GAP) + MEMBER_NODE_WIDTH / 2;
    };

    const getParentAnchorOffsetInBlock = (
      block: SpouseBlock,
      childParentsInBlock: string[]
    ): number => {
      if (childParentsInBlock.length >= 2) {
        for (let i = 0; i < block.memberIds.length - 1; i++) {
          const left = block.memberIds[i];
          const right = block.memberIds[i + 1];
          if (
            childParentsInBlock.includes(left) &&
            childParentsInBlock.includes(right) &&
            block.adjacentJoinIds[i]
          ) {
            // Exact center X of the purple intersection lens between member i and member i+1
            return (i + 1) * MEMBER_NODE_WIDTH + i * SPOUSE_GAP + SPOUSE_GAP / 2;
          }
        }
      }
      return getMemberCenterOffsetInBlock(block, childParentsInBlock[0]);
    };

    // 4. Primary parent-block -> child-blocks hierarchy
    const primaryParentBlock = new Map<string, SpouseBlock>();
    const childBlocksMap = new Map<string, SpouseBlock[]>();
    for (let g = 0; g <= maxGen; g++) {
      for (const b of blocksByGen.get(g) ?? []) {
        childBlocksMap.set(b.id, []);
      }
    }

    for (let g = 1; g <= maxGen; g++) {
      const rowBlocks = blocksByGen.get(g) ?? [];
      for (const cb of rowBlocks) {
        let chosenParentBlock: SpouseBlock | undefined;
        for (const mid of cb.memberIds) {
          const pIds = getParentsOf(mid, compRels).filter(
            (pid) => globalGeneration.get(pid) === g - 1
          );
          if (pIds.length > 0) {
            chosenParentBlock = blockOfMember.get(pIds[0]);
            if (chosenParentBlock) break;
          }
        }
        if (chosenParentBlock) {
          primaryParentBlock.set(cb.id, chosenParentBlock);
          childBlocksMap.get(chosenParentBlock.id)!.push(cb);
        }
      }
    }

    // Helper: find which member inside childBlock descends from parentBlock, and its anchor X offset in parentBlock
    const getChildRelationToParentBlock = (pBlock: SpouseBlock, cBlock: SpouseBlock) => {
      const pSet = new Set(pBlock.memberIds);
      const bloodChildId =
        cBlock.memberIds.find((id) => getParentsOf(id, compRels).some((p) => pSet.has(p))) ??
        cBlock.memberIds[0];
      const matchingParents = getParentsOf(bloodChildId, compRels).filter((p) => pSet.has(p));
      const anchorOffset = getParentAnchorOffsetInBlock(
        pBlock,
        matchingParents.length > 0 ? matchingParents : [pBlock.memberIds[0]]
      );
      return { bloodChildId, matchingParents, anchorOffset };
    };

    // Sort child blocks primarily by their parent union's horizontal position (left parent union on left,
    // right parent union on right so lines never cross!), and secondarily by birth date within the same union
    for (const [pBlockId, cBlocks] of childBlocksMap.entries()) {
      const pBlock = Array.from(blockOfMember.values()).find((b) => b.id === pBlockId);
      if (!pBlock) continue;
      cBlocks.sort((ba, bb) => {
        const relA = getChildRelationToParentBlock(pBlock, ba);
        const relB = getChildRelationToParentBlock(pBlock, bb);
        if (Math.abs(relA.anchorOffset - relB.anchorOffset) > 1) {
          return relA.anchorOffset - relB.anchorOffset;
        }
        return compareByBirthDateThenIndex(
          relA.bloodChildId,
          relB.bloodChildId,
          memberMap,
          memberIndexMap
        );
      });
    }

    for (let g = 0; g <= maxGen; g++) {
      const rowBlocks = blocksByGen.get(g) ?? [];
      rowBlocks.sort((a, b) =>
        compareByBirthDateThenIndex(a.memberIds[0], b.memberIds[0], memberMap, memberIndexMap)
      );
    }

    const subtreeWidth = new Map<string, number>();
    for (let g = maxGen; g >= 0; g--) {
      for (const b of blocksByGen.get(g) ?? []) {
        const kids = childBlocksMap.get(b.id) ?? [];
        if (kids.length === 0) {
          subtreeWidth.set(b.id, b.width);
        } else {
          const kidsTotal =
            kids.reduce((acc, k) => acc + subtreeWidth.get(k.id)!, 0) +
            Math.max(0, kids.length - 1) * MIN_UNIT_GAP;
          subtreeWidth.set(b.id, Math.max(b.width, kidsTotal));
        }
      }
    }

    const placed = new Set<string>();
    const placeSubtree = (block: SpouseBlock, centerTargetX: number) => {
      placed.add(block.id);
      block.x = centerTargetX - block.width / 2;

      const kids = childBlocksMap.get(block.id) ?? [];
      if (kids.length === 0) return;

      // Group child blocks by their specific parental union anchor inside `block`
      // so left-union children stay beneath the left union and right-union children stay beneath the right union
      interface AnchorChildGroup {
        anchorX: number;
        items: SpouseBlock[];
        totalWidth: number;
        startX: number;
      }

      const anchorGroups: AnchorChildGroup[] = [];
      for (const kid of kids) {
        const { anchorOffset } = getChildRelationToParentBlock(block, kid);
        const anchorX = block.x + anchorOffset;
        const last = anchorGroups[anchorGroups.length - 1];
        if (last && Math.abs(last.anchorX - anchorX) <= 1) {
          last.items.push(kid);
        } else {
          anchorGroups.push({
            anchorX,
            items: [kid],
            totalWidth: 0,
            startX: 0,
          });
        }
      }

      for (const ag of anchorGroups) {
        ag.totalWidth =
          ag.items.reduce((acc, k) => acc + subtreeWidth.get(k.id)!, 0) +
          Math.max(0, ag.items.length - 1) * MIN_UNIT_GAP;
        ag.startX = ag.anchorX - ag.totalWidth / 2;
      }

      // Resolve any horizontal overlap between adjacent union child groups symmetrically without reordering
      if (anchorGroups.length > 1) {
        for (let i = 1; i < anchorGroups.length; i++) {
          const prev = anchorGroups[i - 1];
          const curr = anchorGroups[i];
          const overlap = prev.startX + prev.totalWidth + MIN_UNIT_GAP - curr.startX;
          if (overlap > 0) {
            prev.startX -= overlap / 2;
            curr.startX += overlap / 2;
          }
        }
        for (let i = 1; i < anchorGroups.length; i++) {
          const prev = anchorGroups[i - 1];
          const curr = anchorGroups[i];
          const minStart = prev.startX + prev.totalWidth + MIN_UNIT_GAP;
          if (curr.startX < minStart) {
            curr.startX = minStart;
          }
        }
      }

      for (const ag of anchorGroups) {
        let cursorX = ag.startX;
        for (const kid of ag.items) {
          const kw = subtreeWidth.get(kid.id)!;
          const { bloodChildId } = getChildRelationToParentBlock(block, kid);

          if (kid.memberIds.length > 1 && ag.items.length === 1) {
            const childOffset = getMemberCenterOffsetInBlock(kid, bloodChildId);
            const desiredBlockX = ag.anchorX - childOffset;
            placeSubtree(kid, desiredBlockX + kid.width / 2);
          } else {
            placeSubtree(kid, cursorX + kw / 2);
          }
          cursorX += kw + MIN_UNIT_GAP;
        }
      }
    };

    let rootCursorX = 0;
    for (let g = 0; g <= maxGen; g++) {
      for (const b of blocksByGen.get(g) ?? []) {
        if (!primaryParentBlock.has(b.id) && !placed.has(b.id)) {
          const sw = subtreeWidth.get(b.id)!;
          placeSubtree(b, rootCursorX + sw / 2);
          rootCursorX += sw + MIN_UNIT_GAP;
        }
      }
    }

    // 5. Upward alignment pass for secondary/in-law ancestor blocks & uncrossed spouse order
    for (let g = maxGen; g >= 1; g--) {
      const rowBlocks = blocksByGen.get(g) ?? [];
      rowBlocks.sort((a, b) => a.x - b.x);
      resolveRowOverlaps(rowBlocks);

      for (const b of rowBlocks) {
        if (b.memberIds.length === 2) {
          const [mLeft, mRight] = b.memberIds;
          const pLeft = getParentsOf(mLeft, compRels).filter(
            (p) => globalGeneration.get(p) === g - 1
          );
          const pRight = getParentsOf(mRight, compRels).filter(
            (p) => globalGeneration.get(p) === g - 1
          );
          if (pLeft.length > 0 && pRight.length > 0) {
            const bLeftParent = blockOfMember.get(pLeft[0]);
            const bRightParent = blockOfMember.get(pRight[0]);
            if (bLeftParent && bRightParent && bLeftParent !== bRightParent) {
              if (
                primaryParentBlock.get(b.id) === bLeftParent &&
                childBlocksMap.get(bRightParent.id)?.length === 0
              ) {
                const rightPartnerCenter = b.x + getMemberCenterOffsetInBlock(b, mRight);
                const parentAnchorOffset = getParentAnchorOffsetInBlock(bRightParent, pRight);
                bRightParent.x = rightPartnerCenter - parentAnchorOffset;
              } else if (
                primaryParentBlock.get(b.id) === bRightParent &&
                childBlocksMap.get(bLeftParent.id)?.length === 0
              ) {
                const leftPartnerCenter = b.x + getMemberCenterOffsetInBlock(b, mLeft);
                const parentAnchorOffset = getParentAnchorOffsetInBlock(bLeftParent, pLeft);
                bLeftParent.x = leftPartnerCenter - parentAnchorOffset;
              }
              if (bLeftParent.x > bRightParent.x) {
                b.memberIds = [mRight, mLeft];
              }
            }
          }
        }
      }

      const upperBlocks = blocksByGen.get(g - 1) ?? [];
      for (const ub of upperBlocks) {
        const ubSet = new Set(ub.memberIds);
        const desiredUbStarts: number[] = [];
        for (const lb of rowBlocks) {
          for (const mid of lb.memberIds) {
            const ps = getParentsOf(mid, compRels).filter((p) => ubSet.has(p));
            if (ps.length > 0) {
              const childCenter = lb.x + getMemberCenterOffsetInBlock(lb, mid);
              const anchorOffset = getParentAnchorOffsetInBlock(ub, ps);
              desiredUbStarts.push(childCenter - anchorOffset);
            }
          }
        }
        if (desiredUbStarts.length > 0) {
          ub.x =
            (Math.min(...desiredUbStarts) + Math.max(...desiredUbStarts)) / 2;
        }
      }
      upperBlocks.sort((a, b) => a.x - b.x);
      resolveRowOverlaps(upperBlocks);
    }

    // 6. Ensure 2-spouse blocks with parents in g-1 are ordered left-to-right to match their parents
    for (let g = 1; g <= maxGen; g++) {
      const rowBlocks = blocksByGen.get(g) ?? [];
      for (const b of rowBlocks) {
        if (b.memberIds.length === 2) {
          const [mLeft, mRight] = b.memberIds;
          const pLeft = getParentsOf(mLeft, compRels).filter(
            (p) => globalGeneration.get(p) === g - 1
          );
          const pRight = getParentsOf(mRight, compRels).filter(
            (p) => globalGeneration.get(p) === g - 1
          );
          if (pLeft.length > 0 && pRight.length > 0) {
            const bLeftParent = blockOfMember.get(pLeft[0]);
            const bRightParent = blockOfMember.get(pRight[0]);
            if (bLeftParent && bRightParent && bLeftParent !== bRightParent && bLeftParent.x > bRightParent.x) {
              b.memberIds = [mRight, mLeft];
            }
          }
        }
      }
    }

    for (let g = 0; g <= maxGen; g++) {
      const rowBlocks = blocksByGen.get(g) ?? [];
      rowBlocks.sort((a, b) => a.x - b.x);
      resolveRowOverlaps(rowBlocks);
    }

    let minX = Infinity;
    let maxX = -Infinity;
    for (let g = 0; g <= maxGen; g++) {
      for (const b of blocksByGen.get(g) ?? []) {
        minX = Math.min(minX, b.x);
        maxX = Math.max(maxX, b.x + b.width);
      }
    }
    if (!Number.isFinite(minX)) minX = 0;
    const shiftX = componentOffsetX - minX;

    for (let g = 0; g <= maxGen; g++) {
      for (const b of blocksByGen.get(g) ?? []) {
        b.x += shiftX;
        allBlocks.push(b);
        b.memberIds.forEach((mid, idx) => {
          const mx = b.x + idx * (MEMBER_NODE_WIDTH + SPOUSE_GAP);
          globalMemberX.set(mid, mx);

          const hasLeftMerge = idx > 0 && b.adjacentJoinIds[idx - 1] !== null;
          const hasRightMerge =
            idx < b.memberIds.length - 1 && b.adjacentJoinIds[idx] !== null;
          const side: SpouseMergeSide =
            hasLeftMerge && hasRightMerge
              ? 'both'
              : hasRightMerge
                ? 'left'
                : hasLeftMerge
                  ? 'right'
                  : 'none';
          globalSpouseSide.set(mid, side);
        });
      }
    }

    componentOffsetX += maxX - minX + COMPONENT_GAP;
  }

  // 6. Construct React Flow Nodes & Edges
  const nodes: AppFlowNode[] = [];
  const edges: AppFlowEdge[] = [];
  const activeJoinNodes = new Map<
    string,
    { x: number; y: number; leftId: string; rightId: string }
  >();

  const childrenOfPair = new Map<string, string[]>();
  for (const m of members) {
    const pIds = getParentsOf(m.id, validRelationships);
    if (pIds.length >= 2) {
      for (let i = 0; i < pIds.length; i++) {
        for (let j = i + 1; j < pIds.length; j++) {
          const key = makeJoinId(pIds[i], pIds[j]);
          const arr = childrenOfPair.get(key) ?? [];
          arr.push(m.id);
          childrenOfPair.set(key, arr);
        }
      }
    }
  }

  // Emit Member Nodes
  for (const member of members) {
    const gen = globalGeneration.get(member.id) ?? 0;
    const x = globalMemberX.get(member.id) ?? 0;
    const y = gen * GENERATION_HEIGHT;

    nodes.push({
      id: member.id,
      type: 'familyMember',
      position: { x, y },
      width: MEMBER_NODE_WIDTH,
      height: MEMBER_NODE_HEIGHT,
      zIndex: 2,
      draggable: false,
      selectable: true,
      data: {
        member,
        generation: gen,
        spouseSide: globalSpouseSide.get(member.id) ?? 'none',
        hasDescendants: (fullChildrenMap.get(member.id)?.length ?? 0) > 0,
        isCollapsed: collapsedSet.has(member.id),
        isMenuOpen: callbacks.openMenuMemberId === member.id,
        isSelected: callbacks.selectedMemberId === member.id,
        isNew: callbacks.newMemberIds.has(member.id),
        isDeleting: callbacks.deletingMemberIds.has(member.id),
        onOpenMenu: callbacks.onOpenMenu,
        onSelect: callbacks.onSelect,
        onToggleCollapse: callbacks.onToggleCollapse ?? (() => {}),
      },
    });
  }

  // Emit Purple Spouse Intersection Lens Nodes directly over the merged overlap of spouse pairs
  const renderedSpouseKeys = new Set<string>();
  for (const block of allBlocks) {
    const genY = block.generation * GENERATION_HEIGHT;
    for (let i = 0; i < block.memberIds.length - 1; i++) {
      const joinId = block.adjacentJoinIds[i];
      if (!joinId) continue;
      const leftId = block.memberIds[i];
      const rightId = block.memberIds[i + 1];
      const leftMember = memberMap.get(leftId)!;
      const rightMember = memberMap.get(rightId)!;
      const leftX = globalMemberX.get(leftId)!;

      // Exact overlap zone where Left Spouse and Right Spouse physically intersect
      const joinX = leftX + MEMBER_NODE_WIDTH - SPOUSE_OVERLAP;
      const joinY = genY;

      const isNew =
        callbacks.newMemberIds.has(leftId) || callbacks.newMemberIds.has(rightId);
      const isDeleting =
        callbacks.deletingMemberIds.has(leftId) ||
        callbacks.deletingMemberIds.has(rightId);
      const hasChildren = (childrenOfPair.get(joinId)?.length ?? 0) > 0;

      nodes.push({
        id: joinId,
        type: 'spouseConnector',
        position: { x: joinX, y: joinY },
        width: SPOUSE_OVERLAP,
        height: SPOUSE_LENS_BOTTOM_Y,
        zIndex: 10,
        draggable: false,
        selectable: false,
        focusable: false,
        data: {
          leftSpouseId: leftId,
          rightSpouseId: rightId,
          leftName: leftMember.name,
          rightName: rightMember.name,
          leftGender: leftMember.gender,
          rightGender: rightMember.gender,
          hasChildren,
          isNew,
          isDeleting,
        },
      });

      activeJoinNodes.set(joinId, {
        x: joinX + SPOUSE_OVERLAP / 2,
        y: joinY + SPOUSE_LENS_BOTTOM_Y,
        leftId,
        rightId,
      });
      renderedSpouseKeys.add(joinId);
    }
  }

  // Fallback arc only for non-adjacent poly-spouse ring edges
  for (const r of validRelationships) {
    if (r.type !== 'spouse') continue;
    const key = makeJoinId(r.source, r.target);
    if (renderedSpouseKeys.has(key)) continue;
    renderedSpouseKeys.add(key);
    const sx = globalMemberX.get(r.source) ?? 0;
    const tx = globalMemberX.get(r.target) ?? 0;
    const leftId = sx <= tx ? r.source : r.target;
    const rightId = sx <= tx ? r.target : r.source;
    edges.push({
      id: `edge:arc:${key}`,
      source: leftId,
      sourceHandle: 'top',
      target: rightId,
      targetHandle: 'top',
      type: 'relationship',
      selectable: false,
      focusable: false,
      data: {
        kind: 'spouse-arc',
        arcOffset: -36,
        isNew: callbacks.newMemberIds.has(leftId) || callbacks.newMemberIds.has(rightId),
        isDeleting:
          callbacks.deletingMemberIds.has(leftId) || callbacks.deletingMemberIds.has(rightId),
      },
    });
  }

  // 7. Parent -> Child Edges (branching downward from the purple spouse intersection or single parent)
  interface ParentBusGroup {
    sourceNodeId: string;
    sourceHandle: string;
    sourceCenterX: number;
    targetGen: number;
    childIds: string[];
    minX: number;
    maxX: number;
    busY: number;
  }

  const busGroupsMap = new Map<string, ParentBusGroup>();

  for (const child of members) {
    const childGen = globalGeneration.get(child.id) ?? 0;
    const parents = getParentsOf(child.id, validRelationships);
    if (parents.length === 0) continue;

    let matchedJoinId: string | null = null;
    if (parents.length >= 2) {
      for (let i = 0; i < parents.length && !matchedJoinId; i++) {
        for (let j = i + 1; j < parents.length && !matchedJoinId; j++) {
          const candidate = makeJoinId(parents[i], parents[j]);
          if (activeJoinNodes.has(candidate)) {
            matchedJoinId = candidate;
          }
        }
      }
    }

    const childCenterX = (globalMemberX.get(child.id) ?? 0) + MEMBER_NODE_WIDTH / 2;

    if (matchedJoinId) {
      const joinInfo = activeJoinNodes.get(matchedJoinId)!;
      const groupKey = `${matchedJoinId}@gen${childGen}`;
      const existing = busGroupsMap.get(groupKey);
      if (existing) {
        existing.childIds.push(child.id);
        existing.minX = Math.min(existing.minX, childCenterX);
        existing.maxX = Math.max(existing.maxX, childCenterX);
      } else {
        busGroupsMap.set(groupKey, {
          sourceNodeId: matchedJoinId,
          sourceHandle: 'bottom',
          sourceCenterX: joinInfo.x,
          targetGen: childGen,
          childIds: [child.id],
          minX: Math.min(joinInfo.x, childCenterX),
          maxX: Math.max(joinInfo.x, childCenterX),
          busY: childGen * GENERATION_HEIGHT - 54,
        });
      }
    } else {
      for (const pid of parents) {
        const pCenterX = (globalMemberX.get(pid) ?? 0) + MEMBER_NODE_WIDTH / 2;
        const groupKey = `single:${pid}@gen${childGen}`;
        const existing = busGroupsMap.get(groupKey);
        if (existing) {
          existing.childIds.push(child.id);
          existing.minX = Math.min(existing.minX, childCenterX);
          existing.maxX = Math.max(existing.maxX, childCenterX);
        } else {
          busGroupsMap.set(groupKey, {
            sourceNodeId: pid,
            sourceHandle: 'bottom',
            sourceCenterX: pCenterX,
            targetGen: childGen,
            childIds: [child.id],
            minX: Math.min(pCenterX, childCenterX),
            maxX: Math.max(pCenterX, childCenterX),
            busY: childGen * GENERATION_HEIGHT - 54,
          });
        }
      }
    }
  }

  const groupsByTargetGen = new Map<number, ParentBusGroup[]>();
  for (const bg of busGroupsMap.values()) {
    const arr = groupsByTargetGen.get(bg.targetGen) ?? [];
    arr.push(bg);
    groupsByTargetGen.set(bg.targetGen, arr);
  }

  for (const [targetGen, groups] of groupsByTargetGen.entries()) {
    groups.sort((a, b) => a.minX - b.minX);
    const laneMaxX: number[] = [];
    const baseBusY = targetGen * GENERATION_HEIGHT - 52;

    for (const g of groups) {
      const spanWidth = g.maxX - g.minX;
      if (spanWidth < 2) {
        g.busY = baseBusY;
        continue;
      }
      let assignedLane = -1;
      for (let lane = 0; lane < laneMaxX.length; lane++) {
        if (g.minX > laneMaxX[lane] + 16) {
          assignedLane = lane;
          laneMaxX[lane] = g.maxX;
          break;
        }
      }
      if (assignedLane === -1) {
        assignedLane = laneMaxX.length;
        laneMaxX.push(g.maxX);
      }
      g.busY = baseBusY - assignedLane * 14;
    }
  }

  for (const bg of busGroupsMap.values()) {
    const targetId = bg.childIds[0];
    const isNew =
      bg.childIds.some((childId) => callbacks.newMemberIds.has(childId)) ||
      callbacks.newMemberIds.has(bg.sourceNodeId);
    const isDeleting =
      bg.childIds.every((childId) => callbacks.deletingMemberIds.has(childId)) ||
      callbacks.deletingMemberIds.has(bg.sourceNodeId);

    edges.push({
      id: `edge:branch:${bg.sourceNodeId}@gen${bg.targetGen}`,
      source: bg.sourceNodeId,
      sourceHandle: bg.sourceHandle,
      target: targetId,
      targetHandle: 'top',
      type: 'relationship',
      selectable: false,
      focusable: false,
      data: {
        kind: 'parent-child',
        busY: bg.busY,
        branchXs: bg.childIds
          .map((childId) => (globalMemberX.get(childId) ?? 0) + MEMBER_NODE_WIDTH / 2)
          .sort((a, b) => a - b),
        isNew,
        isDeleting,
      },
    });
  }

  // 8. Root-level Sibling Clusters (when imported JSON has explicit 'sibling' edges without parents)
  const unparentedVisited = new Set<string>();
  for (const m of members) {
    if (unparentedVisited.has(m.id)) continue;
    if (getParentsOf(m.id, validRelationships).length > 0) continue;

    const cluster: string[] = [];
    const q = [m.id];
    unparentedVisited.add(m.id);
    while (q.length > 0) {
      const curr = q.shift()!;
      cluster.push(curr);
      for (const r of validRelationships) {
        if (r.type !== 'sibling') continue;
        const other = r.source === curr ? r.target : r.target === curr ? r.source : null;
        if (
          other &&
          !unparentedVisited.has(other) &&
          getParentsOf(other, validRelationships).length === 0
        ) {
          unparentedVisited.add(other);
          q.push(other);
        }
      }
    }

    if (cluster.length > 1) {
      cluster.sort((a, b) => (globalMemberX.get(a) ?? 0) - (globalMemberX.get(b) ?? 0));
      const gen = globalGeneration.get(cluster[0]) ?? 0;
      const centers = cluster.map((id) => (globalMemberX.get(id) ?? 0) + MEMBER_NODE_WIDTH / 2);
      const midX = (Math.min(...centers) + Math.max(...centers)) / 2;
      const hubY = gen * GENERATION_HEIGHT - 46;
      const hubId = `sibhub:${cluster.join('+')}`;
      const isNew = cluster.some((id) => callbacks.newMemberIds.has(id));
      const isDeleting = cluster.some((id) => callbacks.deletingMemberIds.has(id));

      nodes.push({
        id: hubId,
        type: 'siblingHub',
        position: { x: midX - SIBLING_HUB_SIZE / 2, y: hubY - SIBLING_HUB_SIZE / 2 },
        width: SIBLING_HUB_SIZE,
        height: SIBLING_HUB_SIZE,
        draggable: false,
        selectable: false,
        focusable: false,
        data: {
          siblingIds: cluster,
          isNew,
          isDeleting,
        },
      });

      edges.push({
        id: `edge:branches:${hubId}`,
        source: hubId,
        sourceHandle: 'bottom',
        target: cluster[0],
        targetHandle: 'top',
        type: 'relationship',
        selectable: false,
        focusable: false,
        data: {
          kind: 'sibling-branch',
          busY: hubY + SIBLING_HUB_SIZE / 2,
          branchXs: centers,
          isNew,
          isDeleting,
        },
      });
    }
  }

  // 9. Summarize generations for navigation pills
  const genSummaryMap = new Map<number, string[]>();
  for (const m of members) {
    const g = globalGeneration.get(m.id) ?? 0;
    const arr = genSummaryMap.get(g) ?? [];
    arr.push(m.id);
    genSummaryMap.set(g, arr);
  }
  const sortedLevels = Array.from(genSummaryMap.keys()).sort((a, b) => a - b);
  const generations = sortedLevels.map((level) => ({
    level,
    y: level * GENERATION_HEIGHT,
    memberIds: genSummaryMap.get(level)!,
  }));

  void Position;

  return {
    nodes,
    edges,
    generationCount: generations.length,
    generations,
  };
}
