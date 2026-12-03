"use client";

import React, { useMemo, useState } from "react";
import { Cake, Calendar as CalendarIcon, ChevronLeft, ChevronRight, User } from "lucide-react";
import { resolveRelationshipLabel } from "@/lib/kinship";
import type { FamilyTreeData, Person } from "@/types/family";

interface BirthdaysViewProps {
  data: FamilyTreeData;
  viewerId: string;
  onSelectPersonOnTree: (personId: string) => void;
}

interface BirthdayEntry {
  person: Person;
  month: number; // 0-indexed (0..11)
  day: number; // 1..31
  birthYear: number;
  label: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function BirthdaysView({
  data,
  viewerId,
  onSelectPersonOnTree,
}: BirthdaysViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const { entries, missingBirthday } = useMemo(() => {
    const list: BirthdayEntry[] = [];
    const missing: Person[] = [];

    for (const p of data.people) {
      if (!p.birthDate) {
        missing.push(p);
        continue;
      }
      const [yStr, mStr, dStr] = p.birthDate.split("-");
      const y = Number(yStr);
      const m = Number(mStr) - 1;
      const d = Number(dStr);
      if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
        missing.push(p);
        continue;
      }
      const rel = resolveRelationshipLabel(data, viewerId, p.id);
      list.push({
        person: p,
        month: m,
        day: d,
        birthYear: y,
        label: rel.label,
      });
    }

    return { entries: list, missingBirthday: missing };
  }, [data, viewerId]);

  const upcoming = useMemo(() => {
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return entries
      .map((e) => {
        let nextDate = new Date(now.getFullYear(), e.month, e.day);
        if (nextDate < todayStart) {
          nextDate = new Date(now.getFullYear() + 1, e.month, e.day);
        }
        const diffDays = Math.round(
          (nextDate.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24)
        );
        const turningAge = nextDate.getFullYear() - e.birthYear;
        return { ...e, nextDate, diffDays, turningAge };
      })
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [entries, now]);

  const entriesByDay = useMemo(() => {
    const map = new Map<number, BirthdayEntry[]>();
    for (const e of entries) {
      if (e.month === viewMonth) {
        if (!map.has(e.day)) map.set(e.day, []);
        map.get(e.day)!.push(e);
      }
    }
    return map;
  }, [entries, viewMonth]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayOfMonth + daysInMonth) / 7) * 7;

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto bg-slate-50 p-4 lg:flex-row lg:p-6">
      {/* Main Calendar Grid */}
      <div className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <CalendarIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h2>
              <p className="text-xs text-slate-500">
                {entriesByDay.size > 0
                  ? `${Array.from(entriesByDay.values()).reduce((sum, a) => sum + a.length, 0)} birthday(s) this month`
                  : "No birthdays this month"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/70">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        <div className="grid flex-1 grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100">
          {Array.from({ length: totalCells }).map((_, idx) => {
            const dayNum = idx - firstDayOfMonth + 1;
            const inMonth = dayNum >= 1 && dayNum <= daysInMonth;
            const isToday =
              inMonth &&
              viewYear === now.getFullYear() &&
              viewMonth === now.getMonth() &&
              dayNum === now.getDate();
            const dayBirthdays = inMonth ? entriesByDay.get(dayNum) ?? [] : [];

            return (
              <div
                key={idx}
                className={`min-h-[84px] p-1.5 sm:min-h-[104px] sm:p-2 ${
                  inMonth ? "bg-white" : "bg-slate-50/50"
                }`}
              >
                {inMonth && (
                  <>
                    <div className="flex justify-end">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                          isToday
                            ? "bg-teal-600 font-bold text-white"
                            : "text-slate-600"
                        }`}
                      >
                        {dayNum}
                      </span>
                    </div>
                    <div className="mt-1 space-y-1">
                      {dayBirthdays.map((b) => {
                        const turning = viewYear - b.birthYear;
                        return (
                          <button
                            key={b.person.id}
                            type="button"
                            onClick={() => onSelectPersonOnTree(b.person.id)}
                            className="flex w-full items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50/80 px-1.5 py-1 text-left transition-colors hover:border-teal-400 hover:bg-teal-50"
                            title={`${b.person.name}${b.label ? ` (${b.label})` : ""} — Turning ${turning}`}
                          >
                            <div className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-amber-100 text-[9px] font-bold text-amber-800">
                              {b.person.photoUrl ? (
                                <img
                                  src={b.person.photoUrl}
                                  alt={b.person.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                getInitials(b.person.name)
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-semibold text-slate-900">
                                {b.person.name.split(" ")[0]}
                              </p>
                              <p className="truncate text-[9px] text-slate-500">
                                {b.label ? `${b.label} · ` : ""}
                                {turning >= 0 ? `Turns ${turning}` : ""}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming Birthdays Sidebar */}
      <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-80">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Cake className="h-4 w-4 text-rose-500" />
            Upcoming Birthdays
          </h3>

          {upcoming.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No birthdays added yet. Click any person on the tree and edit their Birthday
              to see them here.
            </p>
          ) : (
            <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {upcoming.map((item) => (
                <button
                  key={item.person.id}
                  type="button"
                  onClick={() => onSelectPersonOnTree(item.person.id)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-left transition-colors hover:border-teal-300 hover:bg-teal-50/40"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-100 text-xs font-bold text-teal-800">
                    {item.person.photoUrl ? (
                      <img
                        src={item.person.photoUrl}
                        alt={item.person.name}
                        className="h-full w-full object-cover"
                      />
                    ) : item.person.name ? (
                      getInitials(item.person.name)
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {item.person.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {MONTH_NAMES[item.month].slice(0, 3)} {item.day}
                      {item.label ? ` · ${item.label}` : ""}
                      {item.turningAge >= 0 ? ` · Turns ${item.turningAge}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      item.diffDays === 0
                        ? "bg-rose-100 text-rose-700"
                        : item.diffDays <= 14
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    {item.diffDays === 0
                      ? "Today!"
                      : item.diffDays === 1
                        ? "Tomorrow"
                        : `${item.diffDays}d`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {missingBirthday.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Missing Birthdays ({missingBirthday.length})
            </h4>
            <p className="mt-1 text-[11px] text-slate-400">
              Click a name to jump to their card and add their birthday:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {missingBirthday.slice(0, 18).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPersonOnTree(p.id)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                >
                  {p.name}
                </button>
              ))}
              {missingBirthday.length > 18 && (
                <span className="px-1.5 py-1 text-[11px] text-slate-400">
                  +{missingBirthday.length - 18} more
                </span>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
