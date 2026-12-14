import { memo } from 'react';
import { type EdgeProps } from '@xyflow/react';
import { motion } from 'framer-motion';
import type { AppFlowEdge } from '../types/family';

/**
 * Builds a clean rounded orthogonal generational descent path:
 * (sourceX, sourceY) -> vertical down to busY -> horizontal to targetX -> vertical down to targetY
 */
function buildGenerationalBranchPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  busY?: number
): string {
  const midY = busY !== undefined ? busY : sy + (ty - sy) * 0.55;
  const dx = tx - sx;

  if (Math.abs(dx) < 1.5) {
    return `M ${sx} ${sy} L ${tx} ${ty}`;
  }

  const dirX = dx > 0 ? 1 : -1;
  const v1 = Math.max(0, midY - sy);
  const v2 = Math.max(0, ty - midY);
  const r = Math.min(14, Math.abs(dx) / 2, v1 / 2, v2 / 2);
  const curve = 0.55228475;

  if (r < 2) {
    return `M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}`;
  }

  return [
    `M ${sx} ${sy}`,
    `L ${sx} ${midY - r}`,
    `C ${sx} ${midY - r + curve * r} ${sx + dirX * (r - curve * r)} ${midY} ${sx + dirX * r} ${midY}`,
    `L ${tx - dirX * r} ${midY}`,
    `C ${tx - dirX * r + dirX * curve * r} ${midY} ${tx} ${midY + r - curve * r} ${tx} ${midY + r}`,
    `L ${tx} ${ty}`,
  ].join(' ');
}

function buildBranchGroupPath(
  sx: number,
  sy: number,
  ty: number,
  busY: number,
  branchXs: number[]
): string {
  const sortedBranchXs = Array.from(new Set(branchXs)).sort((a, b) => a - b);
  if (sortedBranchXs.length === 0) {
    return buildGenerationalBranchPath(sx, sy, sx, ty, busY);
  }
  if (sortedBranchXs.length === 1) {
    return buildGenerationalBranchPath(sx, sy, sortedBranchXs[0], ty, busY);
  }

  const minX = sortedBranchXs[0];
  const maxX = sortedBranchXs[sortedBranchXs.length - 1];
  const verticalGap = Math.abs(busY - sy);
  const branchGap = Math.abs(ty - busY);
  const minimumBranchGap = Math.min(
    ...sortedBranchXs.slice(1).map((branchX, i) => branchX - sortedBranchXs[i])
  );
  const radius = Math.min(18, verticalGap / 2, branchGap / 2, minimumBranchGap / 2);
  const curve = 0.55228475;
  const segments: string[] = [];
  const busStartX = minX + radius;
  const busEndX = maxX - radius;
  const sourceJoinX = Math.max(busStartX, Math.min(busEndX, sx));

  if (verticalGap > 0.5) {
    if (radius > 1) {
      const direction =
        sourceJoinX === sx
          ? busEndX - sx >= radius
            ? 1
            : -1
          : sourceJoinX > sx
            ? 1
            : -1;
      const availableDistance =
        sourceJoinX === sx
          ? direction > 0
            ? busEndX - sx
            : sx - busStartX
          : Math.abs(sourceJoinX - sx);
      const turnX = sx + direction * Math.min(radius, availableDistance);
      const preTurnY = busY - Math.sign(busY - sy) * radius;
      const verticalDirection = Math.sign(busY - sy);
      segments.push(
        `M ${sx} ${sy} L ${sx} ${preTurnY} C ${sx} ${preTurnY + verticalDirection * curve * radius} ${turnX - direction * curve * radius} ${busY} ${turnX} ${busY}`
      );
      if (sourceJoinX !== sx && Math.abs(sourceJoinX - turnX) > 0.5) {
        segments.push(`L ${sourceJoinX} ${busY}`);
      }
    } else {
      segments.push(`M ${sx} ${sy} L ${sx} ${busY}`);
      if (Math.abs(sourceJoinX - sx) > 0.5) {
        segments.push(`L ${sourceJoinX} ${busY}`);
      }
    }
  }
  if (busEndX - busStartX > 0.5) {
    segments.push(`M ${busStartX} ${busY} L ${busEndX} ${busY}`);
  }
  for (let i = 0; i < sortedBranchXs.length; i++) {
    const branchX = sortedBranchXs[i];
    const direction = i === 0 ? -1 : 1;
    const startX = branchX - direction * radius;
    if (radius > 1) {
      segments.push(
        `M ${startX} ${busY} C ${startX + direction * curve * radius} ${busY} ${branchX} ${busY + radius - curve * radius} ${branchX} ${busY + radius} L ${branchX} ${ty}`
      );
    } else {
      segments.push(`M ${branchX} ${busY} L ${branchX} ${ty}`);
    }
  }

  return segments.join(' ');
}

function RelationshipEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
}: EdgeProps<AppFlowEdge>) {
  const kind = data?.kind ?? 'parent-child';
  const isNew = data?.isNew ?? false;
  const isDeleting = data?.isDeleting ?? false;

  let pathD = '';
  let strokeColor = '#ACA69B';
  let strokeWidth = 1.75;
  let strokeDasharray: string | undefined;

  if (kind === 'spouse-arc') {
    const arcY = Math.min(sourceY, targetY) + (data?.arcOffset ?? -36);
    pathD = `M ${sourceX} ${sourceY} C ${sourceX} ${arcY}, ${targetX} ${arcY}, ${targetX} ${targetY}`;
    strokeColor = '#8B5CF6';
    strokeWidth = 1.75;
    strokeDasharray = '4 3';
  } else if (kind === 'sibling-branch') {
    pathD = data?.branchXs
      ? buildBranchGroupPath(
          sourceX,
          sourceY,
          targetY,
          data.busY ?? sourceY + (targetY - sourceY) * 0.55,
          data.branchXs
        )
      : buildGenerationalBranchPath(sourceX, sourceY, targetX, targetY, data?.busY);
    strokeColor = '#B8B3A8';
    strokeWidth = 1.6;
    strokeDasharray = '4 3';
  } else {
    pathD = data?.branchXs
      ? buildBranchGroupPath(
          sourceX,
          sourceY,
          targetY,
          data.busY ?? sourceY + (targetY - sourceY) * 0.55,
          data.branchXs
        )
      : buildGenerationalBranchPath(sourceX, sourceY, targetX, targetY, data?.busY);
    strokeColor = '#ACA69B';
    strokeWidth = 1.75;
  }

  return (
    <g className="react-flow__edge-relationship">
      <motion.path
        id={id}
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={strokeDasharray}
        variants={{
          hidden: { pathLength: 0, opacity: 0 } as never,
          visible: { pathLength: 1, opacity: 1 } as never,
          deleting: { pathLength: 0.25, opacity: 0 } as never,
        }}
        initial={isNew ? 'hidden' : 'visible'}
        animate={isDeleting ? 'deleting' : 'visible'}
        transition={
          isDeleting
            ? { duration: 0.22, ease: 'easeIn' }
            : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
        }
      />
    </g>
  );
}

export const RelationshipEdge = memo(RelationshipEdgeComponent);
