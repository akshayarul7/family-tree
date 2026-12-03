"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  Bell,
  Calendar,
  CircleUser,
  Crosshair,
  Download,
  Eye,
  GitBranch,
  LayoutGrid,
  LogOut,
  Search,
  Shield,
  Upload,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { BLANK_FAMILY_DATA } from "@/data/seedFamily";
import { overlayPendingSuggestions } from "@/lib/overlayPending";
import {
  applyAddPerson,
  applyDeletePerson,
  applyUpdatePerson,
} from "@/lib/treeMutations";
import {
  applyPathHighlight,
  BUBBLE_NODE_HEIGHT,
  BUBBLE_NODE_WIDTH,
  buildLayoutedGraph,
  PERSON_NODE_HEIGHT,
  PERSON_NODE_WIDTH,
  type TreeViewMode,
} from "@/lib/graphLayout";
import { resolveRelationshipLabel } from "@/lib/kinship";
import type {
  AddPersonPayload,
  EditSuggestion,
  FamilyTreeData,
  Gender,
  Person,
  PersonOption,
  PublicAccountRequest,
  PublicUser,
  RelativeRole,
} from "@/types/family";
import { PersonNode } from "@/components/PersonNode";
import { UnionNode } from "@/components/UnionNode";
import { InspectorDrawer } from "@/components/InspectorDrawer";
import { AddPersonModal } from "@/components/AddPersonModal";
import { AuthGate } from "@/components/AuthGate";
import { SuggestionsModal } from "@/components/SuggestionsModal";
import { AccountsModal } from "@/components/AccountsModal";
import { BirthdaysView } from "@/components/BirthdaysView";

const nodeTypes = {
  person: PersonNode,
  union: UnionNode,
};

interface FamilyTreeCanvasProps {
  currentUser: PublicUser;
  onLogout: () => void;
}

function FamilyTreeCanvas({ currentUser, onLogout }: FamilyTreeCanvasProps) {
  const { setCenter, fitView } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isAdmin = currentUser.role === "admin";

  const [data, setData] = useState<FamilyTreeData>(BLANK_FAMILY_DATA);
  const [suggestions, setSuggestions] = useState<EditSuggestion[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [accountRequests, setAccountRequests] = useState<PublicAccountRequest[]>([]);
  const [simulateMemberMode, setSimulateMemberMode] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    onUndo?: () => Promise<void> | void;
  } | null>(null);

  const effectiveRole: "admin" | "member" =
    isAdmin && !simulateMemberMode ? "admin" : "member";

  const [viewerId, setViewerId] = useState<string>(currentUser.personId);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [hoveredPersonId, setHoveredPersonId] = useState<string | null>(null);
  const [expandedInLawIds, setExpandedInLawIds] = useState<Set<string>>(() => new Set());
  const [expandAllInLaws, setExpandAllInLaws] = useState(false);
  const [activeTab, setActiveTab] = useState<"tree" | "birthdays">("tree");
  const [viewMode, setViewMode] = useState<TreeViewMode>("cards");
  const [showOnlyPath, setShowOnlyPath] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [sideFilter, setSideFilter] = useState<"all" | "blood" | "in-law">("all");
  const [searchOpen, setSearchOpen] = useState(false);

  const [addModal, setAddModal] = useState<{
    open: boolean;
    anchorPersonId?: string;
    role?: RelativeRole;
  }>({ open: false });
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);

  const [layoutNodes, setLayoutNodes] = useState<Node[]>([]);
  const [layoutEdges, setLayoutEdges] = useState<Edge[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const showToast = useCallback(
    (message: string, onUndo?: () => Promise<void> | void) => {
      const next = { message, onUndo };
      setToast(next);
      setTimeout(() => {
        setToast((curr) => (curr === next ? null : curr));
      }, onUndo ? 6000 : 3500);
    },
    []
  );

  const fetchAll = useCallback(async () => {
    const [treeRes, sugRes] = await Promise.all([
      fetch("/api/tree"),
      fetch("/api/suggestions"),
    ]);
    if (treeRes.ok) {
      const { tree } = (await treeRes.json()) as { tree: FamilyTreeData };
      setData(tree);
    }
    if (sugRes.ok) {
      const { suggestions: list } = (await sugRes.json()) as {
        suggestions: EditSuggestion[];
      };
      setSuggestions(list);
    }
    if (isAdmin) {
      const [usersRes, reqRes] = await Promise.all([
        fetch("/api/auth/users"),
        fetch("/api/auth/requests"),
      ]);
      if (usersRes.ok) {
        const { users: userList } = (await usersRes.json()) as { users: PublicUser[] };
        setUsers(userList);
      }
      if (reqRes.ok) {
        const { requests: reqList } = (await reqRes.json()) as {
          requests: PublicAccountRequest[];
        };
        setAccountRequests(reqList);
      }
    }
  }, [isAdmin]);

  useEffect(() => {
    setViewerId(currentUser.personId);
    setSelectedPersonId(null);
    fetchAll();
  }, [currentUser, fetchAll]);

  const handleToggleInLaw = useCallback((personId: string) => {
    setExpandedInLawIds((prev) => {
      const next = new Set(prev);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  }, []);

  const { displayTree, pendingPersonToSuggestionId } = useMemo(
    () => overlayPendingSuggestions(data, suggestions, currentUser.id),
    [data, suggestions, currentUser.id]
  );

  const pendingPersonIds = useMemo(
    () => new Set(pendingPersonToSuggestionId.keys()),
    [pendingPersonToSuggestionId]
  );

  const handleQuickAdd = useCallback((personId: string, role: RelativeRole) => {
    setAddModal({ open: true, anchorPersonId: personId, role });
  }, []);

  useEffect(() => {
    if (!selectedPersonId) setShowOnlyPath(false);
  }, [selectedPersonId]);

  useEffect(() => {
    let cancelled = false;
      buildLayoutedGraph({
        data: displayTree,
        viewerId,
        selectedPersonId: showOnlyPath ? selectedPersonId : null,
        expandedInLawIds,
        expandAllInLaws,
        viewMode,
        showOnlyPath,
        pendingPersonIds,
        onToggleInLaw: handleToggleInLaw,
        onQuickAdd: handleQuickAdd,
      }).then((result) => {
        if (cancelled) return;
        setLayoutNodes(result.nodes);
        setLayoutEdges(result.edges);
        if (showOnlyPath) {
          setTimeout(() => fitView({ padding: 0.25, duration: 350 }), 40);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    displayTree,
    viewerId,
    selectedPersonId,
    expandedInLawIds,
    expandAllInLaws,
    viewMode,
    showOnlyPath,
    pendingPersonIds,
    handleToggleInLaw,
    handleQuickAdd,
    fitView,
  ]);

  // Synchronously apply selection or hover path preview without re-running ELK
  useEffect(() => {
    const highlighted = applyPathHighlight({
      nodes: layoutNodes,
      edges: layoutEdges,
      data: displayTree,
      viewerId,
      selectedPersonId,
      hoveredPersonId,
    });
    setNodes(highlighted.nodes);
    setEdges(highlighted.edges);
  }, [
    layoutNodes,
    layoutEdges,
    displayTree,
    viewerId,
    selectedPersonId,
    hoveredPersonId,
    setNodes,
    setEdges,
  ]);

  const focusNodeOnCanvas = useCallback(
    (personId: string) => {
      const target = nodes.find((n) => n.id === personId);
      if (!target) return;
      const w = viewMode === "bubbles" ? BUBBLE_NODE_WIDTH : PERSON_NODE_WIDTH;
      const h = viewMode === "bubbles" ? BUBBLE_NODE_HEIGHT : PERSON_NODE_HEIGHT;
      setCenter(target.position.x + w / 2, target.position.y + h / 2, {
        zoom: 1.05,
        duration: 450,
      });
    },
    [nodes, setCenter, viewMode]
  );

  const initialCenteredRef = useRef(false);
  useEffect(() => {
    if (!initialCenteredRef.current && nodes.length > 0) {
      initialCenteredRef.current = true;
      setTimeout(() => {
        fitView({ padding: 0.18, duration: 400 });
      }, 60);
    }
  }, [nodes, fitView]);

  const selectedPerson = useMemo(
    () => displayTree.people.find((p) => p.id === selectedPersonId) ?? null,
    [displayTree.people, selectedPersonId]
  );

  const selectedPendingSuggestion = useMemo(() => {
    if (!selectedPersonId) return undefined;
    const sugId = pendingPersonToSuggestionId.get(selectedPersonId);
    return sugId ? suggestions.find((s) => s.id === sugId) : undefined;
  }, [selectedPersonId, pendingPersonToSuggestionId, suggestions]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q && sideFilter === "all") return [];

    return displayTree.people
      .map((p) => ({
        person: p,
        rel: resolveRelationshipLabel(displayTree, viewerId, p.id),
      }))
      .filter(({ person, rel }) => {
        if (sideFilter === "in-law" && rel.side !== "in-law") return false;
        if (sideFilter === "blood" && rel.side === "in-law") return false;
        if (!q) return true;
        return (
          person.name.toLowerCase().includes(q) ||
          rel.label.toLowerCase().includes(q) ||
          rel.englishLabel.toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [displayTree, viewerId, searchQuery, sideFilter]);

  const handleSaveCustomLabel = async (targetPersonId: string, label: string) => {
    const res = await fetch("/api/labels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetPersonId, label, viewerId }),
    });
    if (res.ok) {
      const { customLabels } = (await res.json()) as {
        customLabels: FamilyTreeData["customLabels"];
      };
      setData((prev) => ({ ...prev, customLabels }));
    }
  };

  const handleClearCustomLabel = async (targetPersonId: string) => {
    const prevLabel = data.customLabels.find(
      (c) => c.viewerId === viewerId && c.targetPersonId === targetPersonId
    )?.label;
    const res = await fetch("/api/labels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetPersonId, clear: true, viewerId }),
    });
    if (res.ok) {
      const { customLabels } = (await res.json()) as {
        customLabels: FamilyTreeData["customLabels"];
      };
      setData((prev) => ({ ...prev, customLabels }));
      if (prevLabel !== undefined) {
        showToast("Label reset to default.", () =>
          handleSaveCustomLabel(targetPersonId, prevLabel)
        );
      }
    }
  };

  const handleUpdatePerson = async (updated: Person) => {
    if (effectiveRole === "admin") {
      const prevData = data;
      setData((curr) => applyUpdatePerson(curr, updated));
      const res = await fetch("/api/tree/mutate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_person", payload: updated }),
      });
      if (res.ok) {
        const { tree } = (await res.json()) as { tree: FamilyTreeData };
        setData(tree);
      } else {
        setData(prevData);
        showToast("Failed to update person.");
      }
    } else {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "update_person",
          targetPersonId: updated.id,
          payload: updated,
        }),
      });
      if (res.ok) {
        const { suggestion } = (await res.json()) as { suggestion: EditSuggestion };
        setSuggestions((prev) => [suggestion, ...prev]);
        showToast("Edit suggestion sent to admin for approval.");
      }
    }
  };

  const handleDeletePerson = async (personId: string) => {
    if (effectiveRole === "admin") {
      const prevData = data;
      const prevSelected = selectedPersonId;
      setData((curr) => applyDeletePerson(curr, personId));
      if (selectedPersonId === personId) setSelectedPersonId(null);

      const res = await fetch("/api/tree/mutate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_person", personId }),
      });
      if (res.ok) {
        const { tree } = (await res.json()) as { tree: FamilyTreeData };
        setData(tree);
        const removedName =
          prevData.people.find((p) => p.id === personId)?.name ?? "Person";
        showToast(`Removed ${removedName}.`, async () => {
          setData(prevData);
          await fetch("/api/tree/mutate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "import_tree", tree: prevData }),
          });
        });
      } else {
        setData(prevData);
        setSelectedPersonId(prevSelected);
        showToast("Failed to remove person.");
      }
    } else {
      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "delete_person", targetPersonId: personId }),
      });
      if (res.ok) {
        const { suggestion } = (await res.json()) as { suggestion: EditSuggestion };
        setSuggestions((prev) => [suggestion, ...prev]);
        showToast("Removal suggestion sent to admin for approval.");
      }
    }
  };

  const handleAddPersonSubmit = async (payload: {
    name: string;
    gender: Gender;
    birthDate?: string;
    birthYear?: number;
    photoUrl?: string;
    anchorPersonId?: string;
    role?: RelativeRole;
  }) => {
    const provisionalPersonId = `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const fullPayload: AddPersonPayload = { ...payload, provisionalPersonId };

    if (effectiveRole === "admin") {
      const prevData = data;
      const optimistic = applyAddPerson(data, fullPayload);
      setData(optimistic.nextTree);
      setSelectedPersonId(optimistic.newPersonId);

      const res = await fetch("/api/tree/mutate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_person",
          payload: fullPayload,
        }),
      });
      if (res.ok) {
        const { tree } = (await res.json()) as { tree: FamilyTreeData };
        setData(tree);
      } else {
        setData(prevData);
        setSelectedPersonId(null);
        showToast("Failed to add person.");
      }
    } else {
      const tempId = `temp-${Date.now()}`;
      const optimisticSug: EditSuggestion = {
        id: tempId,
        submittedByUserId: currentUser.id,
        submittedByName: currentUser.name,
        type: "add_person",
        payload: fullPayload,
        summary: `Add person: ${payload.name}`,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      setSuggestions((prev) => [optimisticSug, ...prev]);
      setSelectedPersonId(provisionalPersonId);

      const res = await fetch("/api/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "add_person",
          payload: fullPayload,
        }),
      });
      if (res.ok) {
        const { suggestion } = (await res.json()) as { suggestion: EditSuggestion };
        setSuggestions((prev) =>
          prev.map((s) => (s.id === tempId ? suggestion : s))
        );
        showToast("Added as pending! Waiting for admin approval.");
      } else {
        setSuggestions((prev) => prev.filter((s) => s.id !== tempId));
        setSelectedPersonId(null);
        showToast("Failed to submit suggestion.");
      }
    }
  };

  const handleReviewSuggestion = async (
    id: string,
    action: "approve" | "reject"
  ): Promise<string | null> => {
    const res = await fetch(`/api/suggestions/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const body = (await res.json()) as {
      suggestion?: EditSuggestion;
      tree?: FamilyTreeData;
      error?: string;
    };
    if (!res.ok) {
      return body.error ?? "Failed to review suggestion.";
    }
    if (body.tree) setData(body.tree);
    if (body.suggestion) {
      setSuggestions((prev) => prev.map((s) => (s.id === id ? body.suggestion! : s)));
    }
    showToast(action === "approve" ? "Suggestion approved and applied!" : "Suggestion rejected.");
    return null;
  };

  const handleEditSuggestion = async (
    id: string,
    updates: { name: string; gender: Gender; birthDate?: string }
  ): Promise<string | null> => {
    const res = await fetch(`/api/suggestions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    const body = (await res.json()) as { suggestion?: EditSuggestion; error?: string };
    if (!res.ok || !body.suggestion) {
      return body.error ?? "Failed to update suggestion.";
    }
    setSuggestions((prev) => prev.map((s) => (s.id === id ? body.suggestion! : s)));
    showToast("Suggestion updated.");
    return null;
  };

  const handleDeleteSuggestion = async (id: string) => {
    const prevSuggestions = suggestions;
    const deletedSug = prevSuggestions.find((s) => s.id === id);
    setSuggestions((prev) => prev.filter((s) => s.id !== id));
    if (selectedPendingSuggestion?.id === id) {
      setSelectedPersonId(null);
    }

    const res = await fetch(`/api/suggestions/${id}`, { method: "DELETE" });
    if (res.ok) {
      const { deletedIds } = (await res.json()) as { deletedIds: string[] };
      const delSet = new Set(deletedIds);
      setSuggestions((prev) => prev.filter((s) => !delSet.has(s.id)));
      if (selectedPendingSuggestion && delSet.has(selectedPendingSuggestion.id)) {
        setSelectedPersonId(null);
      }
      if (deletedSug && deletedSug.type === "add_person") {
        showToast("Suggestion deleted.", async () => {
          const reRes = await fetch("/api/suggestions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "add_person",
              payload: deletedSug.payload as AddPersonPayload,
            }),
          });
          if (reRes.ok) {
            const { suggestion } = (await reRes.json()) as {
              suggestion: EditSuggestion;
            };
            setSuggestions((prev) => [suggestion, ...prev]);
          }
        });
      } else {
        showToast("Suggestion deleted.");
      }
    } else {
      setSuggestions(prevSuggestions);
      showToast("Failed to delete suggestion.");
    }
  };

  const handleCreateUser = async (payload: {
    personId: string;
    email: string;
    password: string;
  }): Promise<string | null> => {
    const res = await fetch("/api/auth/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await res.json()) as { user?: PublicUser; error?: string };
    if (!res.ok || !body.user) {
      return body.error ?? "Failed to create account.";
    }
    setUsers((prev) => [...prev, body.user!]);
    showToast(`Login created for ${body.user.name}!`);
    return null;
  };

  const handleDeleteUser = async (userId: string) => {
    const res = await fetch(`/api/auth/users?userId=${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    }
  };

  const handleReviewRequest = async (
    requestId: string,
    action: "approve" | "reject",
    personId?: string
  ): Promise<string | null> => {
    const res = await fetch(`/api/auth/requests/${requestId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, personId }),
    });
    const body = (await res.json()) as {
      request?: PublicAccountRequest;
      user?: PublicUser;
      error?: string;
    };
    if (!res.ok) {
      return body.error ?? "Failed to review request.";
    }
    if (body.request) {
      setAccountRequests((prev) =>
        prev.map((r) => (r.id === requestId ? body.request! : r))
      );
    }
    if (body.user) {
      setUsers((prev) => [...prev, body.user!]);
      showToast(`Approved access for ${body.user.name}!`);
    } else {
      showToast("Access request rejected.");
    }
    return null;
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "family-tree.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as FamilyTreeData;
        if (parsed && Array.isArray(parsed.people)) {
          const res = await fetch("/api/tree/mutate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "import_tree", tree: parsed }),
          });
          if (res.ok) {
            const { tree } = (await res.json()) as { tree: FamilyTreeData };
            setData(tree);
            setSelectedPersonId(null);
          }
        }
      } catch {
        alert("Invalid family tree JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const pendingCount = useMemo(
    () => suggestions.filter((s) => s.status === "pending").length,
    [suggestions]
  );

  const pendingRequestCount = useMemo(
    () => accountRequests.filter((r) => r.status === "pending").length,
    [accountRequests]
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50">
      {/* Top Navigation Bar */}
      <header className="z-20 flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-4 sm:py-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              <GitBranch className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900">Kudumbam</h1>
              <p className="text-[11px] text-slate-500">
                {currentUser.name}{" "}
                <span className="font-medium text-teal-700">
                  · {isAdmin ? "Admin" : "Family Member"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab("tree")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeTab === "tree"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Tree
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("birthdays")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                activeTab === "birthdays"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Birthdays
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="relative flex max-w-md flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search name or relation (e.g. Mama, Periyappa)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={sideFilter}
            onChange={(e) => {
              setSideFilter(e.target.value as "all" | "blood" | "in-law");
              setSearchOpen(true);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 focus:border-teal-500 focus:outline-none"
            title="Filter people"
          >
            <option value="all">All</option>
            <option value="blood">Blood</option>
            <option value="in-law">In-Laws</option>
          </select>

          {searchOpen && (searchQuery.trim() !== "" || sideFilter !== "all") && (
            <div className="absolute left-0 top-full z-30 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Matches ({searchResults.length})</span>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  Close
                </button>
              </div>
              {searchResults.length === 0 ? (
                <p className="px-3 py-3 text-xs text-slate-500">No matching family members.</p>
              ) : (
                searchResults.map(({ person, rel }) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      setSelectedPersonId(person.id);
                      setSearchOpen(false);
                      setTimeout(() => focusNodeOnCanvas(person.id), 120);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">{person.name}</p>
                      <p className="text-[11px] text-slate-500">{rel.englishLabel}</p>
                    </div>
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
                      {rel.label}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {isAdmin && data.people.length > 0 && (
            <div className="hidden items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 lg:flex">
              <Eye className="h-3.5 w-3.5 text-teal-700" />
              <span className="text-[11px] font-medium text-teal-800">Viewing as:</span>
              <select
                value={viewerId}
                onChange={(e) => {
                  setViewerId(e.target.value);
                  setSelectedPersonId(null);
                }}
                className="bg-transparent text-xs font-semibold text-teal-900 focus:outline-none"
              >
                {data.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Suggestions Queue Button */}
          <button
            type="button"
            onClick={() => setSuggestionsOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Bell className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden sm:inline">
              {isAdmin ? "Suggestions" : "My Suggestions"}
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                {pendingCount}
              </span>
            )}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setAccountsOpen(true)}
              title="Manage family login accounts & access requests"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <UserCog className="h-3.5 w-3.5 text-teal-700" />
              <span className="hidden sm:inline">Accounts</span>
              {pendingRequestCount > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {pendingRequestCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setAddModal({ open: true })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-teal-700"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {effectiveRole === "admin" ? "Add Person" : "Suggest Person"}
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleExportJson}
                title="Export JSON"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Import JSON"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </>
          )}

          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Toast Notification with Optional Undo */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onUndo;
                setToast(null);
                fn?.();
              }}
              className="rounded-full bg-teal-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/30"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Main Workspace */}
      {activeTab === "birthdays" ? (
        <BirthdaysView
          data={displayTree}
          viewerId={viewerId}
          onSelectPersonOnTree={(personId) => {
            setActiveTab("tree");
            setSelectedPersonId(personId);
            setTimeout(() => focusNodeOnCanvas(personId), 150);
          }}
        />
      ) : (
        <div className="relative flex flex-1 overflow-hidden">
        <div className="relative flex-1">
          {/* Floating Canvas Toolbar */}
          <div className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 sm:left-4 sm:top-4 sm:gap-2">
            <button
              type="button"
              onClick={() => focusNodeOnCanvas(viewerId)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur hover:bg-slate-50"
            >
              <Crosshair className="h-3.5 w-3.5 text-teal-600" />
              Center on Me
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode((m) => (m === "cards" ? "bubbles" : "cards"));
                setTimeout(() => fitView({ padding: 0.18, duration: 350 }), 120);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur transition-colors ${
                viewMode === "bubbles"
                  ? "border-teal-500 bg-teal-600 text-white"
                  : "border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50"
              }`}
              title="Switch between detailed Cards and compact Face Bubbles"
            >
              {viewMode === "bubbles" ? (
                <>
                  <CircleUser className="h-3.5 w-3.5" />
                  View: Bubbles
                </>
              ) : (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  View: Cards
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setExpandAllInLaws((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur transition-colors ${
                expandAllInLaws
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : "border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {expandAllInLaws ? "Collapse In-Laws" : "Expand All In-Laws"}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setSimulateMemberMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur transition-colors ${
                  simulateMemberMode
                    ? "border-amber-300 bg-amber-50 text-amber-800"
                    : "border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50"
                }`}
                title="Toggle between direct admin edits and testing member suggestions"
              >
                <Shield className="h-3.5 w-3.5" />
                {simulateMemberMode ? "Mode: Suggest (Test)" : "Mode: Direct Edit"}
              </button>
            )}
            {!isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1.5 text-[11px] text-slate-500 shadow-sm">
                <Shield className="h-3 w-3 text-teal-600" />
                Read-only · Edits go to Admin for approval
              </span>
            )}
            {selectedPersonId && (
              <button
                type="button"
                onClick={() => setShowOnlyPath((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur transition-colors ${
                  showOnlyPath
                    ? "border-teal-500 bg-teal-600 text-white"
                    : "border-slate-200 bg-white/95 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                {showOnlyPath ? "Showing Path Only" : "Show Only Path"}
              </button>
            )}
          </div>

          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => {
              if (node.type === "person") {
                setSelectedPersonId(node.id);
              }
            }}
            onNodeMouseEnter={(_, node) => {
              if (node.type === "person") {
                setHoveredPersonId(node.id);
              }
            }}
            onNodeMouseLeave={() => setHoveredPersonId(null)}
            onPaneClick={() => {
              setSelectedPersonId(null);
              setSearchOpen(false);
            }}
            minZoom={0.25}
            maxZoom={1.75}
            fitView
          >
            <Background gap={20} size={1} color="#e2e8f0" />
            <Controls showInteractive={false} />
            <MiniMap
              nodeStrokeWidth={3}
              zoomable
              pannable
              className="!rounded-xl !border !border-slate-200 !bg-white/90"
            />
          </ReactFlow>

          {data.people.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
              <div className="pointer-events-auto max-w-sm rounded-2xl border border-slate-200 bg-white/95 p-6 text-center shadow-lg backdrop-blur">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-600">
                  <GitBranch className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold text-slate-900">
                  Start Your Family Tree
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  Add yourself or family members to begin building the tree.
                </p>
                <button
                  type="button"
                  onClick={() => setAddModal({ open: true })}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-teal-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Person
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Inspector Drawer */}
        {selectedPerson && (
          <InspectorDrawer
            userRole={effectiveRole}
            data={displayTree}
            viewerId={viewerId}
            person={selectedPerson}
            pendingSuggestion={selectedPendingSuggestion}
            onClose={() => setSelectedPersonId(null)}
            onSelectPerson={(id) => {
              setSelectedPersonId(id);
              setTimeout(() => focusNodeOnCanvas(id), 120);
            }}
            onFocusPerson={focusNodeOnCanvas}
            onSwitchViewer={(id) => {
              setViewerId(id);
              setSelectedPersonId(null);
              setTimeout(() => focusNodeOnCanvas(id), 150);
            }}
            onSaveCustomLabel={handleSaveCustomLabel}
            onClearCustomLabel={handleClearCustomLabel}
            onUpdatePerson={handleUpdatePerson}
            onDeletePerson={handleDeletePerson}
            onEditPendingSuggestion={handleEditSuggestion}
            onDeletePendingSuggestion={handleDeleteSuggestion}
            onOpenAddRelative={(anchorId, role) =>
              setAddModal({ open: true, anchorPersonId: anchorId, role })
            }
          />
        )}
      </div>
      )}

      {/* Add / Suggest Person Modal */}
      {addModal.open && (
        <AddPersonModal
          userRole={effectiveRole}
          anchorPerson={displayTree.people.find((p) => p.id === addModal.anchorPersonId)}
          role={addModal.role}
          onClose={() => setAddModal({ open: false })}
          onSubmit={handleAddPersonSubmit}
        />
      )}

      {/* Suggestions Review Modal */}
      {suggestionsOpen && (
        <SuggestionsModal
          role={currentUser.role}
          currentUserId={currentUser.id}
          suggestions={suggestions}
          onClose={() => setSuggestionsOpen(false)}
          onReview={handleReviewSuggestion}
          onEditSuggestion={handleEditSuggestion}
          onDeleteSuggestion={handleDeleteSuggestion}
        />
      )}

      {/* Family Accounts Modal (Admin Only) */}
      {accountsOpen && isAdmin && (
        <AccountsModal
          people={data.people}
          users={users}
          requests={accountRequests}
          currentUserId={currentUser.id}
          onClose={() => setAccountsOpen(false)}
          onReviewRequest={handleReviewRequest}
          onCreateUser={handleCreateUser}
          onDeleteUser={handleDeleteUser}
        />
      )}
    </div>
  );
}

export function FamilyTreeApp() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [peopleOptions, setPeopleOptions] = useState<PersonOption[]>([]);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);

  const refreshAuthMe = useCallback(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then(
        (body: {
          user: PublicUser | null;
          needsSetup: boolean;
          peopleOptions?: PersonOption[];
        }) => {
          setCurrentUser(body.user);
          setNeedsSetup(body.needsSetup);
          setPeopleOptions(body.peopleOptions ?? []);
          setCheckingAuth(false);
        }
      )
      .catch(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    refreshAuthMe();
  }, [refreshAuthMe]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setCurrentUser(null);
    setNeedsSetup(false);
    refreshAuthMe();
  };

  if (checkingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-xs font-medium text-slate-500">
        Loading Kudumbam...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthGate
        needsSetup={needsSetup}
        peopleOptions={peopleOptions}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setNeedsSetup(false);
        }}
      />
    );
  }

  return (
    <ReactFlowProvider>
      <FamilyTreeCanvas currentUser={currentUser} onLogout={handleLogout} />
    </ReactFlowProvider>
  );
}
