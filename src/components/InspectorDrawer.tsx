"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Camera,
  Crosshair,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { resizeImageFileToDataUrl } from "@/lib/imageResize";
import type {
  EditSuggestion,
  FamilyTreeData,
  Gender,
  Person,
  RelativeRole,
  UserRole,
} from "@/types/family";
import { resolveRelationshipLabel } from "@/lib/kinship";

export type { RelativeRole };

interface InspectorDrawerProps {
  userRole: UserRole;
  data: FamilyTreeData;
  viewerId: string;
  person: Person;
  pendingSuggestion?: EditSuggestion;
  onClose: () => void;
  onSelectPerson: (personId: string) => void;
  onFocusPerson: (personId: string) => void;
  onSwitchViewer: (personId: string) => void;
  onSaveCustomLabel: (targetPersonId: string, label: string) => void;
  onClearCustomLabel: (targetPersonId: string) => void;
  onUpdatePerson: (updated: Person) => void;
  onDeletePerson: (personId: string) => void;
  onEditPendingSuggestion?: (
    suggestionId: string,
    updates: { name: string; gender: Gender; birthDate?: string }
  ) => Promise<string | null>;
  onDeletePendingSuggestion?: (suggestionId: string) => Promise<void>;
  onOpenAddRelative: (anchorPersonId: string, role: RelativeRole) => void;
}

export function InspectorDrawer({
  userRole,
  data,
  viewerId,
  person,
  pendingSuggestion,
  onClose,
  onSelectPerson,
  onFocusPerson,
  onSwitchViewer,
  onSaveCustomLabel,
  onClearCustomLabel,
  onUpdatePerson,
  onDeletePerson,
  onEditPendingSuggestion,
  onDeletePendingSuggestion,
  onOpenAddRelative,
}: InspectorDrawerProps) {
  const relationship = resolveRelationshipLabel(data, viewerId, person.id);
  const isViewer = person.id === viewerId;
  const peopleMap = new Map(data.people.map((p) => [p.id, p]));

  const [editingLabel, setEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState(relationship.label);

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(person.name);
  const [genderDraft, setGenderDraft] = useState<Gender>(person.gender);
  const [birthDateDraft, setBirthDateDraft] = useState(person.birthDate ?? "");
  const [photoDraft, setPhotoDraft] = useState<string | undefined>(person.photoUrl);

  useEffect(() => {
    setEditingLabel(false);
    setLabelDraft(relationship.label);
    setEditingProfile(false);
    setNameDraft(person.name);
    setGenderDraft(person.gender);
    setBirthDateDraft(person.birthDate ?? "");
    setPhotoDraft(person.photoUrl);
  }, [person, relationship.label]);

  const handleSaveLabel = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCustomLabel(person.id, labelDraft.trim());
    setEditingLabel(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    if (pendingSuggestion && onEditPendingSuggestion) {
      await onEditPendingSuggestion(pendingSuggestion.id, {
        name: nameDraft.trim(),
        gender: genderDraft,
        birthDate: birthDateDraft || undefined,
      });
      setEditingProfile(false);
      return;
    }
    const derivedYear = birthDateDraft
      ? Number(birthDateDraft.slice(0, 4))
      : person.birthYear;
    onUpdatePerson({
      ...person,
      name: nameDraft.trim(),
      gender: genderDraft,
      birthDate: birthDateDraft || undefined,
      birthYear: Number.isFinite(derivedYear) ? derivedYear : undefined,
      photoUrl: photoDraft,
    });
    setEditingProfile(false);
  };

  const formattedBirthday = person.birthDate
    ? new Date(`${person.birthDate}T00:00:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : person.birthYear
      ? `b. ${person.birthYear}`
      : null;

  return (
    <aside className="fixed inset-x-0 bottom-0 z-30 flex max-h-[75vh] w-full flex-col rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl md:static md:h-full md:max-h-none md:w-[360px] md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:shadow-xl">
      {/* Mobile drag handle */}
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-200 md:hidden" />
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-slate-900">{person.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="capitalize">{person.gender}</span>
            {formattedBirthday && (
              <span className="inline-flex items-center gap-1">
                · <Calendar className="h-3 w-3" /> {formattedBirthday}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {pendingSuggestion && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
            <p className="font-semibold">Pending Admin Approval</p>
            <p className="mt-0.5 text-[11px] text-amber-700">
              Only you can see this person until approved. You can still add relatives
              to them, edit their details, or delete this suggestion.
            </p>
          </div>
        )}

        {/* Quick Actions */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onFocusPerson(person.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Crosshair className="h-3.5 w-3.5" />
            Focus on Canvas
          </button>
          {!isViewer && userRole === "admin" && (
            <button
              type="button"
              onClick={() => onSwitchViewer(person.id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100"
            >
              <Eye className="h-3.5 w-3.5" />
              View as {person.name.split(" ")[0]}
            </button>
          )}
        </div>

        {/* Relationship Section */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {isViewer ? "Current Center (Me)" : "What I Call Them"}
            </span>
            {!isViewer && !editingLabel && (
              <div className="flex items-center gap-1">
                {relationship.isCustom && (
                  <button
                    type="button"
                    onClick={() => onClearCustomLabel(person.id)}
                    title="Reset to smart Tamil default"
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingLabel(true)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                >
                  <Pencil className="h-3 w-3" />
                  Edit Label
                </button>
              </div>
            )}
          </div>

          {editingLabel ? (
            <form onSubmit={handleSaveLabel} className="mt-2 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={labelDraft}
                  onChange={(e) => setLabelDraft(e.target.value)}
                  placeholder="Leave blank to call by name..."
                  autoFocus
                  className="flex-1 rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700"
                >
                  Save
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSaveCustomLabel(person.id, "");
                  setEditingLabel(false);
                }}
                className="text-[11px] font-medium text-slate-500 underline hover:text-slate-800"
              >
                Keep blank (call by name)
              </button>
            </form>
          ) : (
            <div className="mt-1.5">
              <div className="flex items-center gap-2">
                {relationship.label === "" ? (
                  <span className="text-sm italic text-slate-500">
                    Call by name (blank)
                  </span>
                ) : (
                  <span className="text-base font-semibold text-slate-900">
                    {relationship.label}
                  </span>
                )}
                {relationship.isCustom && (
                  <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-medium text-teal-800">
                    Custom
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{relationship.englishLabel}</p>
            </div>
          )}

          {/* Connection Path Breadcrumb */}
          {!isViewer && relationship.path && relationship.path.length > 0 && (
            <div className="mt-3 border-t border-slate-200/80 pt-2.5">
              <p className="mb-1.5 text-[11px] font-medium text-slate-500">
                Connection path ({relationship.path.length}{" "}
                {relationship.path.length === 1 ? "step" : "steps"}):
              </p>
              <div className="flex flex-wrap items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => onSelectPerson(viewerId)}
                  className="rounded bg-teal-50 px-1.5 py-0.5 font-medium text-teal-800 hover:bg-teal-100"
                >
                  {peopleMap.get(viewerId)?.name.split(" ")[0] ?? "Me"}
                </button>
                {relationship.path.map((step, idx) => {
                  const target = peopleMap.get(step.toId);
                  return (
                    <React.Fragment key={`${step.edgeId}-${idx}`}>
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                        <ArrowRight className="h-3 w-3" />
                        <span className="italic">{step.relation}</span>
                        <ArrowRight className="h-3 w-3" />
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectPerson(step.toId)}
                        className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                          step.toId === person.id
                            ? "bg-slate-800 text-white"
                            : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {target?.name.split(" ")[0] ?? step.toId}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Add / Suggest Relative */}
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <UserPlus className="h-3.5 w-3.5" />
            {userRole === "admin" ? "Add Relative" : "Suggest Relative"}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["parent", "+ Add Parent"],
                ["spouse", "+ Add Spouse"],
                ["child", "+ Add Child"],
                ["sibling", "+ Add Sibling"],
              ] as [RelativeRole, string][]
            ).map(([role, text]) => (
              <button
                key={role}
                type="button"
                onClick={() => onOpenAddRelative(person.id, role)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/50 hover:text-teal-800"
              >
                {text}
              </button>
            ))}
          </div>
        </div>

        {/* Profile Details / Edit */}
        <div className="border-t border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Details
            </h3>
            {!editingProfile && (
              <button
                type="button"
                onClick={() => setEditingProfile(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <Pencil className="h-3 w-3" />
                {userRole === "admin" ? "Edit" : "Suggest Edit"}
              </button>
            )}
          </div>

          {editingProfile ? (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="flex items-center gap-3">
                <label className="relative flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-teal-500 hover:text-teal-600">
                  {photoDraft ? (
                    <img src={photoDraft} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        setPhotoDraft(await resizeImageFileToDataUrl(f, 128));
                      } catch {
                        // Ignore invalid image
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <div className="text-xs">
                  <p className="font-medium text-slate-700">Profile Photo</p>
                  {photoDraft && (
                    <button
                      type="button"
                      onClick={() => setPhotoDraft(undefined)}
                      className="text-[11px] text-rose-600 hover:underline"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Full Name</label>
                <input
                  type="text"
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">Gender</label>
                  <select
                    value={genderDraft}
                    onChange={(e) => setGenderDraft(e.target.value as Gender)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Birthday</label>
                  <input
                    type="date"
                    value={birthDateDraft}
                    onChange={(e) => setBirthDateDraft(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  {userRole === "admin" ? "Save Details" : "Submit Suggestion"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-2 text-sm text-slate-600">
              <p className="text-xs text-slate-500">
                {formattedBirthday ? `Birthday: ${formattedBirthday}` : "No birthday set."}
              </p>
              {!isViewer && (
                <button
                  type="button"
                  onClick={() => {
                    if (pendingSuggestion && onDeletePendingSuggestion) {
                      onDeletePendingSuggestion(pendingSuggestion.id);
                    } else {
                      onDeletePerson(person.id);
                    }
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {pendingSuggestion
                    ? "Delete Suggestion"
                    : userRole === "admin"
                      ? "Remove from Tree"
                      : "Suggest Removal"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
