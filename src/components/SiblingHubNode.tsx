import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { motion } from 'framer-motion';
import type { SiblingHubData } from '../types/family';

type SiblingHubFlowNode = Node<SiblingHubData, 'siblingHub'>;

function SiblingHubComponent({ data }: NodeProps<SiblingHubFlowNode>) {
  const { isNew, isDeleting } = data;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: 12, height: 12 }}
      title="Shared sibling bond"
    >
      <Handle id="bottom" type="source" position={Position.Bottom} />
      <motion.div
        initial={isNew ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
        animate={isDeleting ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="h-2.5 w-2.5 rounded-full border border-stone-400 bg-canvas shadow-sm"
      />
    </div>
  );
}

export const SiblingHubNode = memo(SiblingHubComponent);
