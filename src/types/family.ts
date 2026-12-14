import type { Edge, Node } from '@xyflow/react';

export type Gender = 'male' | 'female';

export interface FamilyMember {
  id: string;
  name: string;
  gender: Gender;
  birthDate?: string;
  /** Explicit deceased marker. A member is also treated as deceased if deathDate is present. */
  isDeceased?: boolean;
  deathDate?: string;
  photoUrl?: string;
  additionalInfo?: string;
}

export type RelationshipType = 'spouse' | 'parent' | 'sibling';

export interface FamilyRelationship {
  source: string;
  target: string;
  type: RelationshipType;
}

export interface FamilyTreeData {
  members: FamilyMember[];
  relationships: FamilyRelationship[];
}

export type RelativeRelation = 'parent' | 'child' | 'spouse';

export type SpouseMergeSide = 'none' | 'left' | 'right' | 'both';

export interface AddMemberOptions {
  targetMemberId?: string;
  relation?: RelativeRelation;
  coParentId?: string | null;
  linkExistingParentAsSpouse?: boolean;
  adoptTargetChildren?: boolean;
}

export interface FamilyNodeData extends Record<string, unknown> {
  member: FamilyMember;
  generation: number;
  spouseSide: SpouseMergeSide;
  hasDescendants: boolean;
  isCollapsed: boolean;
  isMenuOpen: boolean;
  isSelected: boolean;
  isNew: boolean;
  isDeleting: boolean;
  onOpenMenu: (memberId: string, triggerEl: HTMLButtonElement) => void;
  onSelect: (memberId: string) => void;
  onToggleCollapse: (memberId: string) => void;
}

export interface SpouseConnectorData extends Record<string, unknown> {
  leftSpouseId: string;
  rightSpouseId: string;
  leftName: string;
  rightName: string;
  leftGender: Gender;
  rightGender: Gender;
  hasChildren: boolean;
  isNew: boolean;
  isDeleting: boolean;
}

export interface SiblingHubData extends Record<string, unknown> {
  siblingIds: string[];
  isNew: boolean;
  isDeleting: boolean;
}

export interface RelationshipEdgeData extends Record<string, unknown> {
  kind: 'parent-child' | 'sibling-branch' | 'spouse-arc';
  gender?: Gender;
  busY?: number;
  branchXs?: number[];
  arcOffset?: number;
  isNew?: boolean;
  isDeleting?: boolean;
}

export type AppFlowNode =
  | Node<FamilyNodeData, 'familyMember'>
  | Node<SpouseConnectorData, 'spouseConnector'>
  | Node<SiblingHubData, 'siblingHub'>;

export type AppFlowEdge = Edge<RelationshipEdgeData, 'relationship'>;
