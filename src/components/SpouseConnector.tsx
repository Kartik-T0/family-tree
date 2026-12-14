import { memo, useId } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { motion } from 'framer-motion';
import type { SpouseConnectorData } from '../types/family';
import {
  MEMBER_BORDER_RADIUS,
  MEMBER_NODE_HEIGHT,
  MEMBER_NODE_WIDTH,
  SPOUSE_LENS_BOTTOM_Y,
  SPOUSE_OVERLAP,
} from '../utils/layoutEngine';

type SpouseConnectorFlowNode = Node<SpouseConnectorData, 'spouseConnector'>;

/**
 * Renders the exact geometric Venn intersection region where two spouse capsule nodes physically merge,
 * coloring their overlapping intersection purple and serving as the shared anchor for their children.
 */
function SpouseConnectorComponent({ data }: NodeProps<SpouseConnectorFlowNode>) {
  const { leftGender, rightGender, isNew, isDeleting } = data;
  const uid = useId();
  const clipLeftId = `${uid}-left`;
  const clipRightId = `${uid}-right`;

  // Exact 50/50 RGB color mixture of the two spouse node fills (#60A5FA & #F472B6)
  const mixedFill =
    leftGender === rightGender
      ? leftGender === 'male'
        ? '#60A5FA'
        : '#F472B6'
      : '#AA8CD8';
  const mixedStroke =
    leftGender === rightGender
      ? leftGender === 'male'
        ? '#3B82F6'
        : '#EC4899'
      : '#9464C8';

  const leftOffset = -(MEMBER_NODE_WIDTH - SPOUSE_OVERLAP);

  return (
    <div
      className="pointer-events-none relative select-none"
      style={{ width: SPOUSE_OVERLAP, height: SPOUSE_LENS_BOTTOM_Y }}
    >
      {/* Children branch directly downward from the bottom vertex of the purple intersection lens */}
      <Handle id="bottom" type="source" position={Position.Bottom} />

      <motion.svg
        width={SPOUSE_OVERLAP}
        height={MEMBER_NODE_HEIGHT}
        viewBox={`0 0 ${SPOUSE_OVERLAP} ${MEMBER_NODE_HEIGHT}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none block overflow-visible"
        initial={isNew ? { opacity: 0, scale: 0.65 } : { opacity: 1, scale: 1 }}
        animate={
          isDeleting
            ? { opacity: 0, scale: 0.45 }
            : { opacity: 1, scale: 1 }
        }
        transition={
          isDeleting
            ? { duration: 0.22 }
            : { type: 'spring', stiffness: 380, damping: 25 }
        }
      >
        <defs>
          <clipPath id={clipLeftId}>
            <rect
              x={leftOffset}
              y={0}
              width={MEMBER_NODE_WIDTH}
              height={MEMBER_NODE_HEIGHT}
              rx={MEMBER_BORDER_RADIUS}
            />
          </clipPath>
          <clipPath id={clipRightId}>
            <rect
              x={0}
              y={0}
              width={MEMBER_NODE_WIDTH}
              height={MEMBER_NODE_HEIGHT}
              rx={MEMBER_BORDER_RADIUS}
            />
          </clipPath>
        </defs>

        {/* Exact 50/50 mixture of Left Spouse ∩ Right Spouse */}
        <rect
          x={0}
          y={0}
          width={MEMBER_NODE_WIDTH}
          height={MEMBER_NODE_HEIGHT}
          rx={MEMBER_BORDER_RADIUS}
          clipPath={`url(#${clipLeftId})`}
          fill={mixedFill}
        />

        {/* Crisp boundary arcs along both sides of the intersection lens */}
        <rect
          x={0}
          y={0}
          width={MEMBER_NODE_WIDTH}
          height={MEMBER_NODE_HEIGHT}
          rx={MEMBER_BORDER_RADIUS}
          clipPath={`url(#${clipLeftId})`}
          fill="none"
          stroke={mixedStroke}
          strokeWidth="1.75"
        />
        <rect
          x={leftOffset}
          y={0}
          width={MEMBER_NODE_WIDTH}
          height={MEMBER_NODE_HEIGHT}
          rx={MEMBER_BORDER_RADIUS}
          clipPath={`url(#${clipRightId})`}
          fill="none"
          stroke={mixedStroke}
          strokeWidth="1.75"
        />
      </motion.svg>
    </div>
  );
}

export const SpouseConnector = memo(SpouseConnectorComponent);
