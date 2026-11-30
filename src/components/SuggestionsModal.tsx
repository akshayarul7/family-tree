"use client";

import React, { useState } from "react";
import { Check, Clock, Pencil, Trash2, X, XCircle } from "lucide-react";
import type {
  AddPersonPayload,
  EditSuggestion,
  Gender,
  Person,
  UserRole,
} from "@/types/family";

interface SuggestionsModalProps {
  role: UserRole;
  currentUserId: string;
  suggestions: EditSuggestion[];
  onClose: () => void;
  onReview: (id: string, action: "approve" | "reject") => Promise<string | null>;
  onEditSuggestion: (
    id: string,
    updates: { name: string; gender: Gender; birthDate?: string }
  ) => Promise<string | null>;
  onDeleteSuggestion: (id: string) => Promise<void>;
}

export function SuggestionsModal({
  role,
  currentUserId,
  suggestions,
  onClose,
  onReview,
  onEditSuggestion,
  onDeleteSuggestion,
}: SuggestionsModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [genderDraft, setGenderDraft] = useState<Gender>("male");
  const [birthDateDraft, setBirthDateDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pending = suggestions.filter((s) => s.status === "pending");
  const reviewed = suggestions.filter((s) => s.status !== "pending");

  const startEdit = (s: EditSuggestion) => {
    const p = s.payload as AddPersonPayload | Person;
    setEditingId(s.id);
    setNameDraft(p.name ?? "");
    setGenderDraft(p.gender ?? "male");
    setBirthDateDraft(p.birthDate ?? "");
    setError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    setError(null);
    const err = await onEditSuggestion(id, {
      name: nameDraft,
      gender: genderDraft,
      birthDate: birthDateDraft || undefined,
    });
    if (err) {
      setError(err);
    } else {
      setEditingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {role === "admin" ? "Review Edit Suggestions" : "My Edit Suggestions"}
            </h2>
            <p className="text-xs text-slate-500">
              {role === "admin"
                ? "Approve or reject changes suggested by family members."
                : "Edit, withdraw, or track your pending suggestions."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          {suggestions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No edit suggestions yet.
            </p>
          ) : (
            <>
              {pending.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                    Pending ({pending.length})
                  </h3>
                  {pending.map((s) => {
                    const isOwner = s.submittedByUserId === currentUserId;
                    const canEdit = isOwner && s.type !== "delete_person";
                    const isEditing = editingId === s.id;

                    return (
                      <div
                        key={s.id}
                        className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => handleSaveEdit(e, s.id)}
                            className="space-y-2.5"
                          >
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600">
                                Name
                              </label>
                              <input
                                type="text"
                                required
                                value={nameDraft}
                                onChange={(e) => setNameDraft(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600">
                                  Gender
                                </label>
                                <select
                                  value={genderDraft}
                                  onChange={(e) => setGenderDraft(e.target.value as Gender)}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                >
                                  <option value="male">Male</option>
                                  <option value="female">Female</option>
                                  <option value="other">Other</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600">
                                  Birthday
                                </label>
                                <input
                                  type="date"
                                  value={birthDateDraft}
                                  onChange={(e) => setBirthDateDraft(e.target.value)}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800"
                              >
                                Save
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-semibold text-slate-900">
                                  {s.summary}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  Suggested by {s.submittedByName} ·{" "}
                                  {new Date(s.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                                <Clock className="h-3 w-3" /> Pending
                              </span>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => startEdit(s)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    Edit
                                  </button>
                                )}
                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteSuggestion(s.id)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    Delete
                                  </button>
                                )}
                              </div>

                              {role === "admin" && (
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setError(null);
                                      const err = await onReview(s.id, "reject");
                                      if (err) setError(err);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Reject
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      setError(null);
                                      const err = await onReview(s.id, "approve");
                                      if (err) setError(err);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Approve & Apply
                                  </button>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {reviewed.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    History ({reviewed.length})
                  </h3>
                  {reviewed.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-medium text-slate-800">{s.summary}</p>
                        <p className="text-[11px] text-slate-500">
                          By {s.submittedByName}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          s.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {s.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
