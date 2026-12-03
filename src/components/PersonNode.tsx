"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ChevronDown, ChevronRight, Pencil, Plus, User } from "lucide-react";
import type { PersonNodeData } from "@/lib/graphLayout";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getSideBadgeClasses(side: string, isViewer: boolean): string {
  if (isViewer) return "bg-teal-600 text-white";
  switch (side) {
    case "paternal":
      return "bg-amber-50 text-amber-800 border border-amber-200";
    case "maternal":
      return "bg-emerald-50 text-emerald-800 border border-emerald-200";
    case "in-law":
      return "bg-rose-50 text-rose-800 border border-rose-200";
    case "direct":
      return "bg-sky-50 text-sky-800 border border-sky-200";
    default:
      return "bg-slate-100 text-slate-700 border border-slate-200";
  }
}

function getSideAccentClass(side: string, isViewer: boolean): string {
  if (isViewer) return "border-l-teal-600";
  switch (side) {
    case "paternal":
      return "border-l-amber-400";
    case "maternal":
      return "border-l-emerald-500";
    case "in-law":
      return "border-l-rose-400";
    case "direct":
      return "border-l-sky-500";
    default:
      return "border-l-slate-300";
  }
}

function getSideRingClass(side: string, isViewer: boolean): string {
  if (isViewer) return "ring-teal-600";
  switch (side) {
    case "paternal":
      return "ring-amber-400";
    case "maternal":
      return "ring-emerald-500";
    case "in-law":
      return "ring-rose-400";
    case "direct":
      return "ring-sky-500";
    default:
      return "ring-slate-300";
  }
}

export const PersonNode = memo(function PersonNode({ data }: NodeProps) {
  const {
    person,
    relationship,
    viewMode = "cards",
    isViewer,
    isSelected,
    isOnActivePath,
    isDimmed,
    isPendingSuggestion,
    hiddenInLawCount,
    isInLawExpanded,
    onToggleInLaw,
    onQuickAdd,
  } = data as PersonNodeData;

  const avatarBg =
    person.gender === "female"
      ? "bg-rose-100 text-rose-700"
      : person.gender === "male"
        ? "bg-sky-100 text-sky-700"
        : "bg-slate-100 text-slate-700";

  const opacityClass = isDimmed
    ? "opacity-30"
    : isPendingSuggestion
      ? "opacity-65 hover:opacity-95"
      : "opacity-100";

  if (viewMode === "bubbles") {
    const ringColor = isPendingSuggestion
      ? "ring-amber-400"
      : isSelected
        ? "ring-teal-600"
        : getSideRingClass(relationship.side, isViewer);

    return (
      <div
        className={`group relative flex w-[84px] cursor-pointer flex-col items-center transition-all duration-200 ${opacityClass}`}
      >
        <Handle
          id="top"
          type="target"
          position={Position.Top}
          className="!h-1.5 !w-1.5 !border-white !bg-slate-300"
        />
        <Handle
          id="left"
          type="source"
          position={Position.Left}
          className="!h-1.5 !w-1.5 !border-none !bg-transparent"
        />
        <Handle
          id="right"
          type="source"
          position={Position.Right}
          className="!h-1.5 !w-1.5 !border-none !bg-transparent"
        />

        {/* Floating Hover Popover */}
        <div className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 hidden w-48 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-2.5 text-left shadow-xl group-hover:block">
          <p className="truncate text-xs font-semibold text-slate-900">{person.name}</p>
          {relationship.label !== "" && (
            <span
              className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${getSideBadgeClasses(
                relationship.side,
                isViewer
              )}`}
            >
              {relationship.label}
            </span>
          )}
          <p className="mt-1 text-[10px] text-slate-500">{relationship.englishLabel}</p>
          {(person.birthDate || person.birthYear) && (
            <p className="mt-0.5 text-[10px] text-slate-400">
              Born {person.birthDate ?? person.birthYear}
            </p>
          )}
        </div>

        {/* Face Bubble */}
        <div
          className={`relative flex h-[52px] w-[52px] items-center justify-center overflow-hidden rounded-full bg-white ring-[2.5px] transition-transform group-hover:scale-105 group-hover:shadow-md ${ringColor} ${
            isSelected ? "scale-105 shadow-lg ring-[3px]" : "shadow-sm"
          } ${isPendingSuggestion ? "border border-dashed border-amber-500" : ""}`}
        >
          {person.photoUrl ? (
            <img
              src={person.photoUrl}
              alt={person.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center text-sm font-bold ${avatarBg}`}
            >
              {person.name ? getInitials(person.name) : <User className="h-5 w-5" />}
            </div>
          )}
        </div>

        <p className="mt-1 w-full truncate text-center text-[11px] font-medium text-slate-700">
          {person.name.split(" ")[0]}
        </p>

        {hiddenInLawCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleInLaw(person.id);
            }}
            className="mt-0.5 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0 text-[9px] font-medium text-rose-700 hover:bg-rose-100"
          >
            {isInLawExpanded ? "− in-laws" : `+${hiddenInLawCount}`}
          </button>
        )}

        <Handle
          id="bottom"
          type="source"
          position={Position.Bottom}
          className="!h-1.5 !w-1.5 !border-white !bg-slate-300"
        />
      </div>
    );
  }

  const borderStyle = isPendingSuggestion
    ? isSelected
      ? "border-dashed border-amber-500 ring-2 ring-amber-400/30 shadow-md"
      : "border-dashed border-amber-400 shadow-sm hover:border-amber-500 hover:shadow-md hover:-translate-y-0.5"
    : isSelected
      ? "border-teal-600 ring-2 ring-teal-500/30 shadow-lg"
      : isViewer
        ? "border-teal-500 ring-2 ring-teal-500/20 shadow-md hover:border-teal-600 hover:-translate-y-0.5"
        : isOnActivePath
          ? "border-teal-500 shadow-md hover:border-teal-600 hover:-translate-y-0.5"
          : "border-slate-200 hover:border-teal-400 hover:shadow-md hover:-translate-y-0.5 shadow-sm";

  const sideAccent = getSideAccentClass(relationship.side, isViewer);

  return (
    <div
      className={`group relative w-[220px] cursor-pointer rounded-xl border border-l-4 ${sideAccent} bg-white px-3 py-2.5 transition-all duration-200 ${borderStyle} ${opacityClass}`}
    >
      {/* Quick-add hover buttons */}
      <button
        type="button"
        title="Add / Suggest Parent"
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(person.id, "parent");
        }}
        className="absolute -top-2.5 left-1/2 z-10 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 opacity-0 shadow-sm transition-all hover:border-teal-500 hover:bg-teal-600 hover:text-white group-hover:opacity-100"
      >
        <Plus className="h-3 w-3" />
      </button>
      <button
        type="button"
        title="Add / Suggest Spouse"
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(person.id, "spouse");
        }}
        className="absolute -right-2.5 top-1/2 z-10 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 opacity-0 shadow-sm transition-all hover:border-rose-500 hover:bg-rose-500 hover:text-white group-hover:opacity-100"
      >
        <Plus className="h-3 w-3" />
      </button>
      <button
        type="button"
        title="Add / Suggest Child"
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(person.id, "child");
        }}
        className="absolute -bottom-2.5 left-1/2 z-10 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 opacity-0 shadow-sm transition-all hover:border-teal-500 hover:bg-teal-600 hover:text-white group-hover:opacity-100"
      >
        <Plus className="h-3 w-3" />
      </button>

      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-white !bg-slate-300"
      />
      <Handle
        id="left"
        type="source"
        position={Position.Left}
        className="!h-1.5 !w-1.5 !border-none !bg-transparent"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!h-1.5 !w-1.5 !border-none !bg-transparent"
      />

      <div className="flex items-start gap-2.5">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold ${avatarBg}`}
        >
          {person.photoUrl ? (
            <img
              src={person.photoUrl}
              alt={person.name}
              className="h-full w-full object-cover"
            />
          ) : person.name ? (
            getInitials(person.name)
          ) : (
            <User className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {person.name}
            </p>
            {(person.birthDate || person.birthYear) && (
              <span className="shrink-0 text-[11px] text-slate-400">
                {person.birthDate ? person.birthDate.slice(0, 4) : person.birthYear}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1">
            {relationship.label !== "" && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${getSideBadgeClasses(
                  relationship.side,
                  isViewer
                )}`}
              >
                {relationship.label}
                {relationship.isCustom && (
                  <Pencil className="h-2.5 w-2.5 opacity-75" />
                )}
              </span>
            )}
            {isPendingSuggestion && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Pending
              </span>
            )}
          </div>
        </div>
      </div>

      {hiddenInLawCount > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleInLaw(person.id);
          }}
          className="mt-2 flex w-full items-center justify-center gap-1 rounded-md border border-rose-200 bg-rose-50/70 px-2 py-0.5 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-100"
        >
          {isInLawExpanded ? (
            <>
              <ChevronDown className="h-3 w-3" />
              Hide in-laws ({hiddenInLawCount})
            </>
          ) : (
            <>
              <ChevronRight className="h-3 w-3" />+{hiddenInLawCount} in-laws
            </>
          )}
        </button>
      )}

      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-white !bg-slate-300"
      />
    </div>
  );
});
