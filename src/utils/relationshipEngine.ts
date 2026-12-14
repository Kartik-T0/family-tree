import type {
  AddMemberOptions,
  FamilyMember,
  FamilyRelationship,
  FamilyTreeData,
} from '../types/family';

export function generateMemberId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `m-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getParentsOf(memberId: string, relationships: FamilyRelationship[]): string[] {
  const parents = new Set<string>();
  for (const rel of relationships) {
    if (rel.type === 'parent' && rel.target === memberId) {
      parents.add(rel.source);
    }
  }
  return Array.from(parents);
}

export function getChildrenOf(memberId: string, relationships: FamilyRelationship[]): string[] {
  const children = new Set<string>();
  for (const rel of relationships) {
    if (rel.type === 'parent' && rel.source === memberId) {
      children.add(rel.target);
    }
  }
  return Array.from(children);
}

export function getSpousesOf(memberId: string, relationships: FamilyRelationship[]): string[] {
  const spouses = new Set<string>();
  for (const rel of relationships) {
    if (rel.type === 'spouse') {
      if (rel.source === memberId) spouses.add(rel.target);
      else if (rel.target === memberId) spouses.add(rel.source);
    }
  }
  return Array.from(spouses);
}

/**
 * Returns connected direct-sibling cluster (via explicit 'sibling' edges) including memberId.
 */
export function getDirectSiblingCluster(
  memberId: string,
  relationships: FamilyRelationship[]
): string[] {
  const visited = new Set<string>([memberId]);
  const queue = [memberId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const rel of relationships) {
      if (rel.type !== 'sibling') continue;
      const other = rel.source === curr ? rel.target : rel.target === curr ? rel.source : null;
      if (other && !visited.has(other)) {
        visited.add(other);
        queue.push(other);
      }
    }
  }
  return Array.from(visited);
}

/**
 * Returns all siblings of a member (either sharing at least one parent or linked via sibling cluster).
 */
export function getAllSiblingsOf(memberId: string, relationships: FamilyRelationship[]): string[] {
  const siblings = new Set<string>();
  const parents = getParentsOf(memberId, relationships);
  for (const pid of parents) {
    for (const cid of getChildrenOf(pid, relationships)) {
      if (cid !== memberId) siblings.add(cid);
    }
  }
  for (const sid of getDirectSiblingCluster(memberId, relationships)) {
    if (sid !== memberId) siblings.add(sid);
  }
  return Array.from(siblings);
}

function addUniqueRelationship(
  list: FamilyRelationship[],
  rel: FamilyRelationship
): FamilyRelationship[] {
  if (rel.source === rel.target) return list;
  const exists = list.some((r) => {
    if (r.type !== rel.type) return false;
    if (rel.type === 'parent') {
      return r.source === rel.source && r.target === rel.target;
    }
    return (
      (r.source === rel.source && r.target === rel.target) ||
      (r.source === rel.target && r.target === rel.source)
    );
  });
  return exists ? list : [...list, rel];
}

/**
 * Intelligently inserts a new member using the 3 core relationships ('parent' | 'child' | 'spouse')
 * while gender is determined separately on the member record.
 */
export function addMemberWithRelationship(
  data: FamilyTreeData,
  newMemberInput: Omit<FamilyMember, 'id'> & { id?: string },
  options?: AddMemberOptions
): { nextData: FamilyTreeData; createdMember: FamilyMember } {
  const createdMember: FamilyMember = {
    ...newMemberInput,
    id: newMemberInput.id || generateMemberId(),
  };

  const members = [...data.members, createdMember];
  let relationships = [...data.relationships];

  const targetId = options?.targetMemberId;
  const relation = options?.relation;

  if (!targetId || !relation) {
    return {
      nextData: { members, relationships },
      createdMember,
    };
  }

  const targetMember = data.members.find((m) => m.id === targetId);
  if (!targetMember) {
    return {
      nextData: { members, relationships },
      createdMember,
    };
  }

  switch (relation) {
    case 'parent': {
      const siblingCluster = getDirectSiblingCluster(targetId, relationships);
      const existingParents = getParentsOf(targetId, relationships);

      for (const sibId of siblingCluster) {
        relationships = addUniqueRelationship(relationships, {
          source: createdMember.id,
          target: sibId,
          type: 'parent',
        });
      }

      if (siblingCluster.length > 1) {
        const clusterSet = new Set(siblingCluster);
        relationships = relationships.filter(
          (r) => !(r.type === 'sibling' && clusterSet.has(r.source) && clusterSet.has(r.target))
        );
      }

      const shouldLinkSpouse = options?.linkExistingParentAsSpouse ?? existingParents.length === 1;
      if (shouldLinkSpouse && existingParents.length > 0) {
        const otherParentId = existingParents[0];
        relationships = addUniqueRelationship(relationships, {
          source: otherParentId,
          target: createdMember.id,
          type: 'spouse',
        });

        const otherParentChildren = getChildrenOf(otherParentId, relationships);
        for (const childId of otherParentChildren) {
          const childParents = getParentsOf(childId, relationships);
          if (childParents.length === 1 && childParents[0] === otherParentId) {
            relationships = addUniqueRelationship(relationships, {
              source: createdMember.id,
              target: childId,
              type: 'parent',
            });
          }
        }
      }
      break;
    }

    case 'child': {
      relationships = addUniqueRelationship(relationships, {
        source: targetId,
        target: createdMember.id,
        type: 'parent',
      });

      const spouses = getSpousesOf(targetId, relationships);
      const coParentId =
        options?.coParentId !== undefined
          ? options.coParentId
          : spouses.length === 1
            ? spouses[0]
            : spouses[0] ?? null;

      if (coParentId) {
        relationships = addUniqueRelationship(relationships, {
          source: coParentId,
          target: createdMember.id,
          type: 'parent',
        });
      }
      break;
    }

    case 'spouse': {
      relationships = addUniqueRelationship(relationships, {
        source: targetId,
        target: createdMember.id,
        type: 'spouse',
      });

      const shouldAdopt = options?.adoptTargetChildren ?? true;
      if (shouldAdopt) {
        const targetChildren = getChildrenOf(targetId, relationships);
        for (const childId of targetChildren) {
          const childParents = getParentsOf(childId, relationships);
          if (childParents.length === 1 && childParents[0] === targetId) {
            relationships = addUniqueRelationship(relationships, {
              source: createdMember.id,
              target: childId,
              type: 'parent',
            });
          }
        }
      }
      break;
    }
  }

  return {
    nextData: { members, relationships },
    createdMember,
  };
}

/**
 * Deletes a member and cleanly preserves sibling bonds if their sole recorded parent is removed.
 */
export function removeMemberFromTree(data: FamilyTreeData, memberId: string): FamilyTreeData {
  const children = getChildrenOf(memberId, data.relationships);
  const orphanSiblings: string[] = [];
  for (const cid of children) {
    const remainingParents = getParentsOf(cid, data.relationships).filter((p) => p !== memberId);
    if (remainingParents.length === 0) {
      orphanSiblings.push(cid);
    }
  }

  let relationships = data.relationships.filter(
    (r) => r.source !== memberId && r.target !== memberId
  );

  if (orphanSiblings.length > 1) {
    for (let i = 0; i < orphanSiblings.length - 1; i++) {
      relationships = addUniqueRelationship(relationships, {
        source: orphanSiblings[i],
        target: orphanSiblings[i + 1],
        type: 'sibling',
      });
    }
  }

  const members = data.members.filter((m) => m.id !== memberId);
  return { members, relationships };
}

export function updateMemberInTree(
  data: FamilyTreeData,
  updatedMember: FamilyMember
): FamilyTreeData {
  return {
    ...data,
    members: data.members.map((m) => (m.id === updatedMember.id ? updatedMember : m)),
  };
}
