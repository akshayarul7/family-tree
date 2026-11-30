"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, GitBranch, Lock, Mail, User } from "lucide-react";
import type { FamilyTreeData, Gender, PersonOption, PublicUser } from "@/types/family";

const LEGACY_STORAGE_KEY = "kudumbam-family-tree-v2";

interface AuthGateProps {
  needsSetup: boolean;
  peopleOptions: PersonOption[];
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthGate({ needsSetup, peopleOptions, onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<"signin" | "request">("signin");
  const [name, setName] = useState("");
  const [requestPersonId, setRequestPersonId] = useState(
    () => peopleOptions.find((p) => !p.hasAccount)?.id ?? ""
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [localTree, setLocalTree] = useState<FamilyTreeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!needsSetup) return;
    try {
      const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FamilyTreeData;
        if (parsed && Array.isArray(parsed.people) && parsed.people.length > 0) {
          setLocalTree(parsed);
          const defaultPerson =
            parsed.people.find((p) => p.id === parsed.defaultViewerId) ??
            parsed.people[0];
          if (defaultPerson) {
            setSelectedPersonId(defaultPerson.id);
            setName(defaultPerson.name);
            setGender(defaultPerson.gender);
          }
        }
      }
    } catch {
      // Ignore corrupt localStorage
    }
  }, [needsSetup]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (!needsSetup && mode === "request") {
        const res = await fetch("/api/auth/register-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ personId: requestPersonId, email, password }),
        });
        const data = (await res.json()) as { error?: string };
        setLoading(false);
        if (!res.ok) {
          setError(data.error ?? "Failed to submit request.");
          return;
        }
        setRequestSubmitted(true);
        return;
      }

      const endpoint = needsSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = needsSetup
        ? {
            name,
            email,
            password,
            gender,
            personId: selectedPersonId || undefined,
            initialTree: localTree ?? undefined,
          }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      let data: { user?: PublicUser; error?: string } = {};
      try {
        data = JSON.parse(text) as { user?: PublicUser; error?: string };
      } catch {
        // Non-JSON response (e.g. 500 error page)
      }
      if (!res.ok || !data.user) {
        setError(data.error ?? `Login failed (HTTP ${res.status}).`);
        setLoading(false);
        return;
      }
      onAuthenticated(data.user);
    } catch (err) {
      setError(
        err instanceof Error ? `Network error: ${err.message}` : "Network error. Please try again."
      );
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Kudumbam</h1>
            <p className="text-xs text-slate-500">
              {needsSetup
                ? "Create your Admin account to manage the family tree"
                : "Sign in or request access to view your family tree"}
            </p>
          </div>
        </div>

        {!needsSetup && (
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setRequestSubmitted(false);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                mode === "signin"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("request");
                setError(null);
                setRequestSubmitted(false);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                mode === "request"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Request Access
            </button>
          </div>
        )}

        {requestSubmitted ? (
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-5 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-teal-600" />
            <h2 className="text-sm font-semibold text-slate-900">Request Submitted</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Your account request has been sent to the family admin for verification. Once
              approved, you can sign in with your email and password!
            </p>
            <button
              type="button"
              onClick={() => {
                setRequestSubmitted(false);
                setMode("signin");
              }}
              className="mt-4 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700"
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          <>
            {needsSetup && localTree && localTree.people.length > 0 && (
              <div className="mb-4 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
                <p className="font-semibold">
                  Existing tree detected ({localTree.people.length} people)
                </p>
                <p className="mt-0.5 text-[11px] text-teal-700">
                  Your local tree will be automatically saved to your account. Pick who you
                  are:
                </p>
                <select
                  value={selectedPersonId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedPersonId(id);
                    const found = localTree.people.find((p) => p.id === id);
                    if (found) {
                      setName(found.name);
                      setGender(found.gender);
                    }
                  }}
                  className="mt-2 w-full rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
                >
                  {localTree.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {needsSetup && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Your Full Name
                  </label>
                  <div className="relative mt-1">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Akshay"
                      className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    />
                  </div>
                </div>
              )}

              {!needsSetup && mode === "request" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Who are you in the family tree?
                  </label>
                  <div className="relative mt-1">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      required
                      value={requestPersonId}
                      onChange={(e) => setRequestPersonId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      <option value="" disabled>
                        Select your name...
                      </option>
                      {peopleOptions.map((p) => (
                        <option key={p.id} value={p.id} disabled={p.hasAccount}>
                          {p.name}
                          {p.hasAccount ? " (Account already active)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {needsSetup && !selectedPersonId && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as Gender)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">Email</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Password</label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 4 characters"
                    className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : needsSetup
                    ? "Create Admin Account & Continue"
                    : mode === "request"
                      ? "Submit Access Request"
                      : "Sign In"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
