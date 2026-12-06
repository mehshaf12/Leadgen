"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Ban, Check, Loader2, Pencil, RotateCcw, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export type AccountRow = {
  id: string;
  name: string | null;
  email: string;
  createdAt: string;
  lastLoginAt: string | null;
  disabled: boolean;
  methods: string[];
  isAdmin: boolean;
  organization: {
    id: string;
    name: string;
    plan: string;
    leadLimit: number;
    leadsGenerated: number;
    searches: number;
    leadsSaved: number;
  };
};

type PatchResult = {
  name: string | null;
  disabled: boolean;
  organization: { plan: string; leadLimit: number; leadsGenerated: number };
};

type Job = {
  id: string;
  keyword: string;
  location: string;
  status: string;
  resultCount: number;
  errorMessage: string | null;
  createdAt: string;
};

type Filter = "all" | "active" | "disabled" | "limit";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

// UTC keeps the server and the browser printing the same date.
const formatDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "Never";

async function sendPatch(id: string, body: Record<string, unknown>): Promise<PatchResult> {
  const res = await fetch(`/api/admin/accounts/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? "Something went wrong.");
  return json.account as PatchResult;
}

function Avatar({ label }: { label: string }) {
  return (
    <span
      aria-hidden
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
      style={{ background: "var(--gradient-signature)" }}
    >
      {label.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function StatusBadge({ disabled }: { disabled: boolean }) {
  return disabled ? (
    <span className="rounded-full bg-destructive/15 px-2.5 py-1 text-[11px] text-destructive">
      Disabled
    </span>
  ) : (
    <span className="rounded-full bg-success/15 px-2.5 py-1 text-[11px] text-success">Active</span>
  );
}

function UsageMini({ used, limit }: { used: number; limit: number }) {
  const full = used >= limit;
  const ratio = limit > 0 ? Math.min(1, used / limit) : 0;

  return (
    <div className="w-28">
      <p className="mb-1 text-xs tabular-nums">
        <span className="font-medium">{used}</span>
        <span className="text-muted-foreground"> / {limit}</span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full"
          style={{
            width: `${ratio * 100}%`,
            background: full ? "var(--destructive)" : "var(--gradient-signature)",
          }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Edit drawer                                                               */
/* -------------------------------------------------------------------------- */

function AccountDrawer({
  row,
  onClose,
  onChanged,
}: {
  row: AccountRow;
  onClose: () => void;
  onChanged: (id: string, result: PatchResult) => void;
}) {
  const [name, setName] = useState(row.name ?? "");
  const [plan, setPlan] = useState(row.organization.plan);
  const [limit, setLimit] = useState(String(row.organization.leadLimit));
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [jobBusy, setJobBusy] = useState(false);
  const [jobRevision, setJobRevision] = useState(0);
  const [jobsError, setJobsError] = useState(false);
  const busy = saving || resetting || jobBusy;

  useEffect(() => {
    let cancelled = false;
    setJobsError(false);
    fetch(`/api/admin/accounts/${row.id}`, { cache: "no-store" })
      .then((res) => { if (!res.ok) throw new Error("Unavailable"); return res.json(); })
      .then((json) => {
        if (!cancelled) setJobs(json?.jobs ?? []);
      })
      .catch(() => {
        if (!cancelled) setJobsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [row.id, jobRevision]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function recoverSearch(job: Job, cancel: boolean) {
    if (busy) return;
    if (cancel && !window.confirm("Cancel this search? Credits will only be released when recovery confirms it is safe. Completed results are preserved.")) return;
    setJobBusy(true);
    setMessage(null);
    try {
      const result = await sendPatch(row.id, { action: "recover-search", jobId: job.id, cancel });
      onChanged(row.id, result);
      window.dispatchEvent(new Event("leadgen:usage-changed"));
      setMessage({ ok: true, text: "Search reconciled. Check for other active searches before retrying quota changes." });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Could not check search." });
    } finally {
      setJobBusy(false);
      setJobRevision(value => value + 1);
    }
  }

  async function save() {
    if (busy) return;
    const limitNumber = Number(limit);
    if (!Number.isInteger(limitNumber) || limitNumber < 0 || limitNumber > 100000) {
      setMessage({ ok: false, text: "The lead limit must be a whole number from 0 to 100000." });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const result = await sendPatch(row.id, {
        action: "update",
        name,
        plan,
        leadLimit: limitNumber,
      });
      onChanged(row.id, result);
      setMessage({ ok: true, text: "Saved." });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Couldn't save." });
    } finally {
      setSaving(false);
      setJobRevision(value => value + 1);
    }
  }

  async function resetLeads() {
    if (busy) return;
    if (!window.confirm("Reset this account's leads generated to 0? They will get their full allowance again.")) {
      return;
    }
    setResetting(true);
    setMessage(null);
    try {
      const result = await sendPatch(row.id, { action: "update", resetLeads: true });
      onChanged(row.id, result);
      setMessage({ ok: true, text: "Leads generated reset to 0." });
    } catch (error) {
      setMessage({ ok: false, text: error instanceof Error ? error.message : "Couldn't reset." });
    } finally {
      setResetting(false);
      setJobRevision(value => value + 1);
    }
  }

  return (
    <>
      <motion.button
        type="button"
        aria-label="Close"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[60] cursor-default bg-black/50"
      />
      <motion.aside
        role="dialog"
        aria-label="Edit account"
        initial={{ x: 48, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 48, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="fixed right-0 top-0 z-[70] flex h-[100dvh] w-full max-w-md flex-col overflow-y-auto overscroll-contain border-l border-border bg-background p-3.5 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl sm:p-6"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar label={row.name || row.email} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{row.name || "No name"}</p>
              <p className="truncate text-xs text-muted-foreground">{row.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
            Name
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
            Plan label
            <Input value={plan} onChange={(e) => setPlan(e.target.value)} maxLength={30} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
            Lead limit
            <Input
              type="number"
              min={0}
              max={100000}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
          </label>

          <div className="rounded-xl border border-border p-4">
            <p className="mb-3 text-xs text-muted-foreground">Leads generated</p>
            <UsageMini used={row.organization.leadsGenerated} limit={row.organization.leadLimit} />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetLeads}
              disabled={busy}
              className="mt-4"
            >
              {resetting ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
              Reset to 0
            </Button>
          </div>

          {message && (
            <p className={`text-sm ${message.ok ? "text-success" : "text-destructive"}`}>
              {message.text}
            </p>
          )}

          <Button type="button" onClick={save} disabled={busy}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            Save changes
          </Button>
        </div>

        <div className="mt-8 border-t border-border pt-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Recent searches</p>
            <button type="button" disabled={busy} onClick={() => setJobRevision(value => value + 1)} className="text-xs text-accent-cyan">Refresh</button>
          </div>
          {jobsError ? <p className="text-xs text-destructive">Could not load searches. Refresh to try again.</p> : jobs === null ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : jobs.length === 0 ? (
            <p className="text-xs text-muted-foreground">No searches yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {jobs.map((job) => (
                <li key={job.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-sm">
                      {job.keyword} in {job.location}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
                        job.status === "COMPLETED"
                          ? "bg-success/15 text-success"
                          : job.status === "FAILED"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-accent-cyan/15 text-accent-cyan"
                      }`}
                    >
                      {job.status.toLowerCase()}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(job.createdAt)}, {job.resultCount} leads
                  </p>
                  {(job.status === "RUNNING" || job.status === "PENDING") && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void recoverSearch(job, false)}>Check status</Button>
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void recoverSearch(job, true)}>Cancel search</Button>
                    </div>
                  )}
                  {job.errorMessage && (
                    <p className="mt-0.5 truncate text-xs text-destructive">{job.errorMessage}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </motion.aside>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Table                                                                     */
/* -------------------------------------------------------------------------- */

export function AccountsTable({ accounts }: { accounts: AccountRow[] }) {
  const [rows, setRows] = useState(accounts);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const applyResult = (id: string, result: PatchResult) =>
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? {
              ...row,
              name: result.name,
              disabled: result.disabled,
              organization: { ...row.organization, ...result.organization },
            }
          : row
      )
    );

  const atLimit = (row: AccountRow) => row.organization.leadsGenerated >= row.organization.leadLimit;

  const counts = useMemo(
    () => ({
      all: rows.length,
      active: rows.filter((row) => !row.disabled).length,
      disabled: rows.filter((row) => row.disabled).length,
      limit: rows.filter(atLimit).length,
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === "active" && row.disabled) return false;
      if (filter === "disabled" && !row.disabled) return false;
      if (filter === "limit" && !atLimit(row)) return false;
      if (!q) return true;
      return [row.name ?? "", row.email, row.organization.name].some((value) =>
        value.toLowerCase().includes(q)
      );
    });
  }, [rows, query, filter]);

  async function toggleDisabled(row: AccountRow) {
    const action = row.disabled ? "enable" : "disable";
    const who = row.name || row.email;
    const ok = window.confirm(
      action === "disable"
        ? `Disable ${who}? They will be signed out and can't log in until you enable them again.`
        : `Enable ${who}?`
    );
    if (!ok) return;

    setBusyId(row.id);
    setNotice(null);
    try {
      applyResult(row.id, await sendPatch(row.id, { action }));
      setNotice({ ok: true, text: `${who} ${action === "disable" ? "disabled" : "enabled"}.` });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "Something went wrong." });
    } finally {
      setBusyId(null);
    }
  }

  const editing = rows.find((row) => row.id === editingId) ?? null;

  const FILTERS: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "disabled", label: "Disabled" },
    { key: "limit", label: "At limit" },
  ];

  return (
    <div>
      {/* Search and filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, organization"
            className="pl-9 text-base sm:text-sm"
            aria-label="Search accounts"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
              className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                filter === item.key
                  ? "border-accent-violet/60 bg-accent-violet/20 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label} <span className="tabular-nums opacity-60">{counts[item.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p className={`mb-3 text-sm ${notice.ok ? "text-success" : "text-destructive"}`} role="status">
          {notice.text}
        </p>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card/80">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th className="px-4 py-3 font-medium">Account</th>
              <th className="px-4 py-3 font-medium">Organization</th>
              <th className="px-4 py-3 font-medium">Leads generated</th>
              <th className="px-4 py-3 font-medium">Searches</th>
              <th className="px-4 py-3 font-medium">Joined</th>
              <th className="px-4 py-3 font-medium">Last login</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No accounts match.
                </td>
              </tr>
            )}
            {filtered.map((row) => (
              <tr
                key={row.id}
                className={`border-b border-border last:border-0 ${row.disabled ? "opacity-60" : ""}`}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar label={row.name || row.email} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-sm font-medium">
                        {row.name || "No name"}
                        {row.isAdmin && (
                          <span className="rounded-full bg-accent-violet/20 px-2 py-0.5 text-[10px] text-accent-violet">
                            Admin
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{row.email}</p>
                      {row.methods.length > 0 && (
                        <p className="text-[11px] text-muted-foreground">{row.methods.join(" + ")}</p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <p className="text-sm">{row.organization.name}</p>
                  <p className="text-xs text-muted-foreground">{row.organization.plan}</p>
                </td>
                <td className="px-4 py-3">
                  <UsageMini used={row.organization.leadsGenerated} limit={row.organization.leadLimit} />
                </td>
                <td className="px-4 py-3 tabular-nums">{row.organization.searches}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(row.createdAt)}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(row.lastLoginAt)}</td>
                <td className="px-4 py-3">
                  <StatusBadge disabled={row.disabled} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditingId(row.id)}>
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyId === row.id || row.isAdmin}
                      title={row.isAdmin ? "You can't disable the admin account" : undefined}
                      onClick={() => toggleDisabled(row)}
                    >
                      {busyId === row.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : row.disabled ? (
                        <Check className="size-3.5" />
                      ) : (
                        <Ban className="size-3.5" />
                      )}
                      {row.disabled ? "Enable" : "Disable"}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        Showing {filtered.length} of {rows.length} accounts (the newest 500 are loaded).
      </p>

      <AnimatePresence>
        {editing && (
          <AccountDrawer
            key={editing.id}
            row={editing}
            onClose={() => setEditingId(null)}
            onChanged={applyResult}
          />
        )}
      </AnimatePresence>
    </div>
  );
}