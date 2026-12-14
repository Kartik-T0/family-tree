import { useEffect, useRef, useState } from 'react';
import type { AppFlowNode } from '../types/family';

/**
 * Smoothly interpolates existing node coordinates when the generational layout reorganizes,
 * keeping React Flow SVG edges locked at 60fps to every moving handle.
 */
export function useAnimatedNodes(targetNodes: AppFlowNode[]): AppFlowNode[] {
  const [renderedNodes, setRenderedNodes] = useState<AppFlowNode[]>(targetNodes);
  const currentPosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const targetIdSet = new Set(targetNodes.map((n) => n.id));
    for (const key of Array.from(currentPosRef.current.keys())) {
      if (!targetIdSet.has(key)) {
        currentPosRef.current.delete(key);
      }
    }

    const startPositions = new Map<string, { x: number; y: number }>();
    let needsAnimation = false;

    for (const node of targetNodes) {
      const existing = currentPosRef.current.get(node.id);
      if (!existing || prefersReducedMotion) {
        const pos = { x: node.position.x, y: node.position.y };
        currentPosRef.current.set(node.id, pos);
        startPositions.set(node.id, pos);
      } else {
        startPositions.set(node.id, { ...existing });
        const dx = Math.abs(existing.x - node.position.x);
        const dy = Math.abs(existing.y - node.position.y);
        if (dx > 0.5 || dy > 0.5) {
          needsAnimation = true;
        }
      }
    }

    if (!needsAnimation) {
      setRenderedNodes(targetNodes);
      return;
    }

    const duration = 420;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth quintic ease-out for organic bubble glide
      const eased = 1 - Math.pow(1 - progress, 5);

      const nextNodes = targetNodes.map((node) => {
        const start = startPositions.get(node.id) ?? node.position;
        const x = start.x + (node.position.x - start.x) * eased;
        const y = start.y + (node.position.y - start.y) * eased;
        currentPosRef.current.set(node.id, { x, y });
        return {
          ...node,
          position: { x, y },
        } as AppFlowNode;
      });

      setRenderedNodes(nextNodes);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [targetNodes]);

  return renderedNodes;
}
