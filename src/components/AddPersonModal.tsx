"use client";

import React, { useState } from "react";
import { Camera, X } from "lucide-react";
import { resizeImageFileToDataUrl } from "@/lib/imageResize";
import type { Gender, Person, RelativeRole, UserRole } from "@/types/family";

interface AddPersonModalProps {
  userRole?: UserRole;
  anchorPerson?: Person;
  role?: RelativeRole;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    gender: Gender;
    birthDate?: string;
    birthYear?: number;
    photoUrl?: string;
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
  const [birthDate, setBirthDate] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);

  const baseTitle =
    anchorPerson && role ? `${ROLE_TITLES[role]} of ${anchorPerson.name}` : "Add Family Member";
  const title = userRole === "admin" ? baseTitle : `Suggest: ${baseTitle}`;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageFileToDataUrl(file, 128);
      setPhotoUrl(resized);
    } catch {
      // Ignore invalid image
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const derivedYear = birthDate ? Number(birthDate.slice(0, 4)) : undefined;
    onSubmit({
      name: name.trim(),
      gender,
      birthDate: birthDate || undefined,
      birthYear: Number.isFinite(derivedYear) ? derivedYear : undefined,
      photoUrl,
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
          <div className="flex items-center gap-3">
            <label className="relative flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-teal-500 hover:text-teal-600">
              {photoUrl ? (
                <img src={photoUrl} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-5 w-5" />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            <div className="flex-1">
              <p className="text-xs font-medium text-slate-700">Profile Photo (optional)</p>
              <p className="text-[11px] text-slate-400">
                Shown in Face Bubble & Card views
              </p>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl(undefined)}
                  className="mt-0.5 text-[11px] font-medium text-rose-600 hover:underline"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>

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
                Birthday
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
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
