"use client";

import React from "react";
import { Check, Clock, X, XCircle } from "lucide-react";
import type { EditSuggestion, UserRole } from "@/types/family";

interface SuggestionsModalProps {
  role: UserRole;
  suggestions: EditSuggestion[];
  onClose: () => void;
  onReview: (id: string, action: "approve" | "reject") => Promise<void>;
}

export function SuggestionsModal({
  role,
  suggestions,
  onClose,
  onReview,
}: SuggestionsModalProps) {
  const pending = suggestions.filter((s) => s.status === "pending");
  const reviewed = suggestions.filter((s) => s.status !== "pending");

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
                : "Track edits you suggested for the admin to review."}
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
                  {pending.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{s.summary}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Suggested by {s.submittedByName} ·{" "}
                            {new Date(s.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          <Clock className="h-3 w-3" /> Pending
                        </span>
                      </div>

                      {role === "admin" && (
                        <div className="mt-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onReview(s.id, "reject")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => onReview(s.id, "approve")}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve & Apply
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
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
