import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Search, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { format } from "date-fns";
import { adminListUsers, adminBlockUser, type AdminUser } from "@/lib/supabase-db";
import { useAuth } from "@/lib/auth-context";
import { recordAdminActivity } from "./admin-activity";

type MemberFilter = "all" | "vip" | "expiring" | "free" | "blocked";

function isActiveVipMember(u: AdminUser): boolean {
  if (u.plan !== "vip") return false;
  if (!u.subscriptionEndsAt) return true;
  return new Date(u.subscriptionEndsAt).getTime() > Date.now();
}

function isExpiringSoon(u: AdminUser): boolean {
  if (u.plan !== "vip" || !u.subscriptionEndsAt) return false;
  const end = new Date(u.subscriptionEndsAt).getTime();
  const now = Date.now();
  return end > now && end - now <= 7 * 24 * 60 * 60 * 1000;
}

export function UsersTab({ token = "" }: { token?: string }) {
  const { t } = useTranslation();
  const { appUser, session } = useAuth();
  const effectiveToken = token || session?.access_token || "";

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MemberFilter>("all");
  const [blockPending, setBlockPending] = useState<string | null>(null);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const u = await adminListUsers();
      setUsers(u);
    } catch {
      toast.error(t("Erreur au chargement"));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBlock = async (target: AdminUser) => {
    if (!appUser) return;
    setBlockPending(target.id);
    const nextBlocked = !target.blocked;
    try {
      await adminBlockUser(appUser.id, target.id, nextBlocked);
      toast.success(nextBlocked ? t("Utilisateur bloqué") : t("Utilisateur débloqué"));
      await recordAdminActivity(effectiveToken, {
        action: nextBlocked ? "member_blocked" : "member_unblocked",
        entityType: "user",
        entityId: target.id,
        summary: nextBlocked
          ? `Compte bloque : ${target.email}`
          : `Compte debloque : ${target.email}`,
        metadata: { targetEmail: target.email, blocked: nextBlocked },
      });
      await loadUsers();
    } catch (e: any) {
      toast.error(e?.message || t("Erreur"));
    } finally {
      setBlockPending(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (q) {
        const matchEmail = (u.email || "").toLowerCase().includes(q);
        const matchName = (u.displayName || "").toLowerCase().includes(q);
        if (!matchEmail && !matchName) return false;
      }
      if (filter === "vip") return isActiveVipMember(u);
      if (filter === "expiring") return isExpiringSoon(u);
      if (filter === "free") return !isActiveVipMember(u);
      if (filter === "blocked") return u.blocked === true;
      return true;
    });
  }, [users, search, filter]);

  const filterChips: Array<{ id: MemberFilter; label: string }> = [
    { id: "all", label: t("Tous") },
    { id: "vip", label: t("admin.members_filter_vip") },
    { id: "expiring", label: t("admin.members_filter_expiring") },
    { id: "free", label: t("admin.members_filter_free") },
    { id: "blocked", label: t("admin.members_filter_blocked") },
  ];

  return (
    <Card className="bg-card">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">{t("admin.nav_members")}</CardTitle>
          <CardDescription>
            {filteredUsers.length} / {users.length}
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
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("admin.members_search_placeholder")}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                filter === chip.id
                  ? "border-amber-400 bg-amber-400/15 text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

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
              {filteredUsers.map((u) => {
                const activeVip = isActiveVipMember(u);
                return (
                  <TableRow key={u.id} className={u.blocked ? "opacity-55" : ""}>
                    <TableCell>
                      <div className="font-medium">{u.email}</div>
                      {u.displayName && (
                        <div className="text-xs text-muted-foreground">{u.displayName}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          activeVip
                            ? "bg-amber-400 text-black"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {activeVip ? "VIP" : "FREE"}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {u.subscriptionEndsAt ? format(new Date(u.subscriptionEndsAt), "dd/MM/yyyy") : "-"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(u.createdAt), "dd/MM/yyyy")}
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
                        disabled={blockPending === u.id}
                        className={u.blocked ? "text-emerald-500" : "text-destructive"}
                      >
                        {u.blocked ? t("Débloquer") : t("Bloquer")}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Mobile cards */}
        <div className="space-y-3 md:hidden">
          {filteredUsers.map((u) => {
            const activeVip = isActiveVipMember(u);
            return (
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
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      activeVip ? "bg-amber-400 text-black" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {activeVip ? "VIP" : "FREE"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {u.subscriptionEndsAt
                      ? `${t("account.expires_at")} ${format(new Date(u.subscriptionEndsAt), "dd/MM/yyyy")}`
                      : format(new Date(u.createdAt), "dd/MM/yyyy")}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleBlock(u)}
                    disabled={blockPending === u.id}
                    className={`h-8 px-2 text-xs ${u.blocked ? "text-emerald-500" : "text-destructive"}`}
                  >
                    {u.blocked ? t("Débloquer") : t("Bloquer")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}