"use client";

import React, { useState } from "react";
import { Check, Clock, Shield, Trash2, UserPlus, X, XCircle } from "lucide-react";
import type { Person, PublicAccountRequest, PublicUser } from "@/types/family";

interface AccountsModalProps {
  people: Person[];
  users: PublicUser[];
  requests: PublicAccountRequest[];
  currentUserId: string;
  onClose: () => void;
  onReviewRequest: (
    requestId: string,
    action: "approve" | "reject",
    personId?: string
  ) => Promise<string | null>;
  onCreateUser: (payload: {
    personId: string;
    email: string;
    password: string;
  }) => Promise<string | null>;
  onDeleteUser: (userId: string) => Promise<void>;
}

export function AccountsModal({
  people,
  users,
  requests,
  currentUserId,
  onClose,
  onReviewRequest,
  onCreateUser,
  onDeleteUser,
}: AccountsModalProps) {
  const [personId, setPersonId] = useState(people[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Per-request selected personId for linking on approval
  const [linkByRequestId, setLinkByRequestId] = useState<Record<string, string>>({});
  const [reqError, setReqError] = useState<string | null>(null);

  const pendingRequests = requests.filter((r) => r.status === "pending");

  const getDefaultPersonForRequest = (req: PublicAccountRequest): string => {
    if (linkByRequestId[req.id]) return linkByRequestId[req.id];
    if (req.personId && people.some((p) => p.id === req.personId)) {
      return req.personId;
    }
    const nameMatch = people.find((p) =>
      p.name.toLowerCase().includes(req.name.toLowerCase())
    );
    return nameMatch?.id ?? people[0]?.id ?? "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const err = await onCreateUser({ personId, email, password });
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      setEmail("");
      setPassword("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Family Accounts</h2>
            <p className="text-xs text-slate-500">
              Verify access requests or create logins linked to people in the tree.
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

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Pending Self-Registration Requests */}
          {pendingRequests.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                <Clock className="h-3.5 w-3.5" />
                Pending Access Requests ({pendingRequests.length})
              </h3>
              {reqError && (
                <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                  {reqError}
                </p>
              )}
              {pendingRequests.map((req) => {
                const chosenPersonId = getDefaultPersonForRequest(req);
                return (
                  <div
                    key={req.id}
                    className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {req.name}{" "}
                        <span className="font-normal text-slate-500">({req.email})</span>
                      </p>
                      {req.note && (
                        <p className="mt-1 rounded bg-white/80 px-2 py-1 text-[11px] italic text-slate-600">
                          &ldquo;{req.note}&rdquo;
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600">
                        Verify & Link to Person in Tree:
                      </label>
                      <select
                        value={chosenPersonId}
                        onChange={(e) =>
                          setLinkByRequestId((prev) => ({
                            ...prev,
                            [req.id]: e.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {people.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setReqError(null);
                          const err = await onReviewRequest(req.id, "reject");
                          if (err) setReqError(err);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={!chosenPersonId}
                        onClick={async () => {
                          setReqError(null);
                          const err = await onReviewRequest(
                            req.id,
                            "approve",
                            chosenPersonId
                          );
                          if (err) setReqError(err);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve & Create Account
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <UserPlus className="h-3.5 w-3.5 text-teal-600" />
              Directly Create Family Login
            </h3>

            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                Link to Person in Tree
              </label>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-600">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mom@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 4 chars"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

            <button
              type="submit"
              disabled={loading || people.length === 0}
              className="w-full rounded-lg bg-teal-600 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {loading ? "Creating..." : "Create Family Login"}
            </button>
          </form>

          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Existing Accounts ({users.length})
            </h3>
            {users.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-900">{u.name}</span>
                    {u.role === "admin" && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-medium text-teal-800">
                        <Shield className="h-2.5 w-2.5" /> Admin
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">{u.email}</p>
                </div>
                {u.id !== currentUserId && (
                  <button
                    type="button"
                    onClick={() => onDeleteUser(u.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Remove account"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
