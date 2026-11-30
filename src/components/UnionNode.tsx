"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Heart } from "lucide-react";
import type { UnionNodeData } from "@/lib/graphLayout";

export const UnionNode = memo(function UnionNode({ data }: NodeProps) {
  const { isOnActivePath, isDimmed } = data as UnionNodeData;

  return (
    <div
      className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border transition-all ${
        isOnActivePath
          ? "border-rose-500 bg-rose-50 text-rose-600 shadow-sm"
          : "border-slate-300 bg-white text-rose-400"
      } ${isDimmed ? "opacity-25" : "opacity-100"}`}
    >
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !border-none !bg-transparent"
      />
      <Handle
        id="right"
        type="target"
        position={Position.Right}
        className="!h-1.5 !w-1.5 !border-none !bg-transparent"
      />
      <Heart className="h-2.5 w-2.5 fill-current" />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-1.5 !w-1.5 !border-none !bg-transparent"
      />
    </div>
  );
});
