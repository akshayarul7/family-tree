"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import type { Gender, Person, RelativeRole, UserRole } from "@/types/family";

interface AddPersonModalProps {
  userRole?: UserRole;
  anchorPerson?: Person;
  role?: RelativeRole;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    gender: Gender;
    birthYear?: number;
    location?: string;
    bio?: string;
    anchorPersonId?: string;
    role?: RelativeRole;
  }) => void;
}

const ROLE_TITLES: Record<RelativeRole, string> = {
  parent: "Add Parent",
  spouse: "Add Spouse",
  child: "Add Child",
  sibling: "Add Sibling",
};

export function AddPersonModal({
  userRole = "admin",
  anchorPerson,
  role,
  onClose,
  onSubmit,
}: AddPersonModalProps) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [birthYear, setBirthYear] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");

  const baseTitle = anchorPerson && role ? `${ROLE_TITLES[role]} of ${anchorPerson.name}` : "Add Family Member";
  const title = userRole === "admin" ? baseTitle : `Suggest: ${baseTitle}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedYear = birthYear.trim() ? Number(birthYear.trim()) : undefined;
    onSubmit({
      name: name.trim(),
      gender,
      birthYear: Number.isFinite(parsedYear) ? parsedYear : undefined,
      location: location.trim() || undefined,
      bio: bio.trim() || undefined,
      anchorPersonId: anchorPerson?.id,
      role,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Karthik Rajan"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Birth Year
              </label>
              <input
                type="number"
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="e.g. 1995"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Chennai, TN"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Notes / Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Optional notes..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700"
            >
              {userRole === "admin" ? "Add to Tree" : "Submit Suggestion"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
