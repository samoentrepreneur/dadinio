import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { format } from "date-fns";
import type { AdminUser } from "@/lib/supabase-db";
import { useAuth } from "@/lib/auth-context";

const API_BASE = "https://api.haitiannud.com";
const PAGE_SIZE = 50;

type MemberFilter = "all" | "vip" | "vip_expired" | "expiring" | "free" | "blocked";

interface MemberCounts {
  all: number;
  vip: number;
  vip_expired: number;
  expiring: number;
  free: number;
  blocked: number;
}

interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function getVipState(u: AdminUser): "vip_active" | "vip_expired" | "free" {
  if (u.plan !== "vip") return "free";
  if (!u.subscriptionEndsAt) return "vip_active";
  return new Date(u.subscriptionEndsAt).getTime() > Date.now() ? "vip_active" : "vip_expired";
}

export function UsersTab({ token = "" }: { token?: string }) {
  const { t } = useTranslation();
  const { appUser, session } = useAuth();
  const effectiveToken = token || session?.access_token || "";

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState<MemberFilter>("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationState>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [counts, setCounts] = useState<MemberCounts>({
    all: 0,
    vip: 0,
    vip_expired: 0,
    expiring: 0,
    free: 0,
    blocked: 0,
  });
  const [blockPending, setBlockPending] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadUsers = useCallback(async () => {
    if (!effectiveToken) return;
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const params = new URLSearchParams({
        filter,
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (debouncedSearch) {
        params.set("search", debouncedSearch);
      }

      const response = await fetch(`${API_BASE}/api/admin/users?${params.toString()}`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${effectiveToken}`,
        },
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur au chargement"));
      }

      setUsers(Array.isArray(data.users) ? data.users : []);
      if (data.pagination) {
        setPagination({
          page: Number(data.pagination.page) || 1,
          limit: Number(data.pagination.limit) || PAGE_SIZE,
          total: Number(data.pagination.total) || 0,
          totalPages: Math.max(1, Number(data.pagination.totalPages) || 1),
        });
      }
      if (data.counts) {
        setCounts({
          all: Number(data.counts.all) || 0,
          vip: Number(data.counts.vip) || 0,
          vip_expired: Number(data.counts.vip_expired) || 0,
          expiring: Number(data.counts.expiring) || 0,
          free: Number(data.counts.free) || 0,
          blocked: Number(data.counts.blocked) || 0,
        });
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      toast.error(err?.message || t("Erreur au chargement"));
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [effectiveToken, filter, debouncedSearch, page, t]);

  useEffect(() => {
    loadUsers();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadUsers]);

  const handleFilterChange = (nextFilter: MemberFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const handleToggleBlock = async (target: AdminUser) => {
    if (!appUser || !effectiveToken) return;
    if (appUser.id === target.id) {
      toast.error(t("admin.members_cannot_block_self"));
      return;
    }

    setBlockPending(target.id);
    const nextBlocked = !target.blocked;
    try {
      const response = await fetch(`${API_BASE}/api/admin/users/${encodeURIComponent(target.id)}/block`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${effectiveToken}`,
        },
        body: JSON.stringify({ blocked: nextBlocked }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("Erreur"));
      }

      toast.success(nextBlocked ? t("Utilisateur bloqué") : t("Utilisateur débloqué"));
      await loadUsers();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setBlockPending(null);
    }
  };

  const filterChips: Array<{ id: MemberFilter; label: string; count: number }> = [
    { id: "all", label: t("Tous"), count: counts.all },
    { id: "vip", label: t("admin.members_filter_vip"), count: counts.vip },
    { id: "vip_expired", label: t("admin.members_filter_vip_expired"), count: counts.vip_expired },
    { id: "expiring", label: t("admin.members_filter_expiring"), count: counts.expiring },
    { id: "free", label: t("admin.members_filter_free"), count: counts.free },
    { id: "blocked", label: t("admin.members_filter_blocked"), count: counts.blocked },
  ];

  const renderPlanBadge = (u: AdminUser, compact = false) => {
    const state = getVipState(u);
    const sizeClass = compact ? "px-2.5 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs";
    if (state === "vip_active") {
      return (
        <span className={`inline-flex rounded-full font-semibold bg-amber-400 text-black ${sizeClass}`}>
          VIP
        </span>
      );
    }
    if (state === "vip_expired") {
      return (
        <span
          className={`inline-flex rounded-full border border-amber-500/40 bg-amber-500/10 font-semibold text-amber-400 ${sizeClass}`}
        >
          {t("admin.members_plan_vip_expired")}
        </span>
      );
    }
    return (
      <span className={`inline-flex rounded-full font-semibold bg-muted text-muted-foreground ${sizeClass}`}>
        FREE
      </span>
    );
  };

  const rangeStart = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const rangeEnd = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <Card className="bg-card">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">{t("admin.nav_members")}</CardTitle>
          <CardDescription>
            {pagination.total.toLocaleString()} / {counts.all.toLocaleString()}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={loadUsers} disabled={loading} className="w-fit rounded-full">
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("Actualiser")}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("admin.members_search_placeholder")}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleFilterChange(chip.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filter === chip.id
                  ? "border-amber-400 bg-amber-400/15 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{chip.label}</span>
              <span className="rounded-full bg-muted px-1.5 py-0.2 text-[11px] tabular-nums text-muted-foreground">
                {chip.count.toLocaleString()}
              </span>
            </button>
          ))}
        </div>

        {!loading && users.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {t("admin.members_empty")}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("account.email")}</TableHead>
                    <TableHead>{t("account.plan")}</TableHead>
                    <TableHead>{t("account.expires_at")}</TableHead>
                    <TableHead>{t("Date")}</TableHead>
                    <TableHead>{t("Statut")}</TableHead>
                    <TableHead className="text-right"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id} className={u.blocked ? "opacity-55" : ""}>
                      <TableCell>
                        <div className="font-medium">{u.email}</div>
                        {u.displayName && (
                          <div className="text-xs text-muted-foreground">{u.displayName}</div>
                        )}
                      </TableCell>
                      <TableCell>{renderPlanBadge(u)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {u.subscriptionEndsAt ? format(new Date(u.subscriptionEndsAt), "dd/MM/yyyy") : "-"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {u.createdAt ? format(new Date(u.createdAt), "dd/MM/yyyy") : "-"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {u.blocked ? (
                          <span className="font-semibold text-destructive">{t("Bloqué")}</span>
                        ) : (
                          t("Actif")
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleBlock(u)}
                          disabled={blockPending === u.id || appUser?.id === u.id}
                          className={u.blocked ? "text-emerald-500" : "text-destructive"}
                        >
                          {u.blocked ? t("Débloquer") : t("Bloquer")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {users.map((u) => (
                <div
                  key={u.id}
                  className={`rounded-xl border border-border p-4 space-y-2 ${u.blocked ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{u.email}</div>
                      {u.displayName && (
                        <div className="text-xs text-muted-foreground">{u.displayName}</div>
                      )}
                    </div>
                    <div className="shrink-0">{renderPlanBadge(u, true)}</div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {u.subscriptionEndsAt
                        ? `${t("account.expires_at")} ${format(new Date(u.subscriptionEndsAt), "dd/MM/yyyy")}`
                        : u.createdAt
                          ? format(new Date(u.createdAt), "dd/MM/yyyy")
                          : "-"}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleBlock(u)}
                      disabled={blockPending === u.id || appUser?.id === u.id}
                      className={`h-8 px-2 text-xs ${u.blocked ? "text-emerald-500" : "text-destructive"}`}
                    >
                      {u.blocked ? t("Débloquer") : t("Bloquer")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination bar */}
        <div className="flex flex-col gap-2 border-t border-border pt-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div>
            {rangeStart.toLocaleString()}–{rangeEnd.toLocaleString()} / {pagination.total.toLocaleString()}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={loading || pagination.page <= 1}
              className="h-8 rounded-full px-3 text-xs"
            >
              <ChevronLeft className="mr-1 h-3.5 w-3.5" />
              {t("admin.pagination_prev")}
            </Button>
            <span className="tabular-nums">
              {t("admin.pagination_page", {
                page: pagination.page,
                totalPages: pagination.totalPages,
              })}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={loading || pagination.page >= pagination.totalPages}
              className="h-8 rounded-full px-3 text-xs"
            >
              {t("admin.pagination_next")}
              <ChevronRight className="ml-1 h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}