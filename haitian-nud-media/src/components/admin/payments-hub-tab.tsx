import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { CreditCard, Receipt, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { VipRequestsTab } from "./vip-requests-tab";

const API_BASE = "https://api.haitiannud.com";

interface PaymentTx {
  id: string;
  user_email: string | null;
  plan_id: string;
  plan_name: string;
  duration_days: number;
  amount: number;
  currency: string;
  provider: string;
  payment_method: string | null;
  reference: string;
  status: string;
  created_at: string;
  paid_at: string | null;
}

const STATUS_FILTERS = ["all", "completed", "pending", "processing", "failed", "expired", "cancelled"] as const;

function statusBadgeClass(status: string): string {
  switch (status) {
    case "completed":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
    case "pending":
    case "processing":
      return "bg-amber-400/20 text-amber-600 dark:text-amber-300";
    case "failed":
    case "cancelled":
    case "expired":
      return "bg-destructive/15 text-destructive";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function PaymentsHubTab({ token }: { token: string }) {
  const { t, i18n } = useTranslation();
  const [view, setView] = useState<"receipts" | "tranzak">("receipts");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [transactions, setTransactions] = useState<PaymentTx[]>([]);
  const [summary, setSummary] = useState({ totalCount: 0, completedCount: 0, completedAmountHtg: 0 });
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const loadTransactions = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(`${API_BASE}/api/admin/payments?${params.toString()}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        if (data.summary) setSummary(data.summary);
      }
    } catch (err) {
      console.warn("Failed to load Tranzak transactions:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleReconcileTranzak = async () => {
    if (!token || reconciling) return;
    setReconciling(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/payments/reconcile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ limit: 150 }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("admin.payments_sync_error"));
      }
      toast.success(
        t("admin.payments_sync_ok", {
          checked: data.checked ?? 0,
          failed: data.markedFailed ?? 0,
          activated: data.activatedCompleted ?? 0,
        })
      );
      await loadTransactions();
    } catch (err: any) {
      toast.error(err?.message || t("admin.payments_sync_error"));
    } finally {
      setReconciling(false);
    }
  };

  useEffect(() => {
    if (view === "tranzak") {
      loadTransactions();
    }
  }, [view, statusFilter, token]);

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-full bg-muted p-1">
        <button
          type="button"
          onClick={() => setView("receipts")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            view === "receipts" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Receipt className="h-4 w-4" /> {t("admin.payments_manual_receipts")}
        </button>
        <button
          type="button"
          onClick={() => setView("tranzak")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            view === "tranzak" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <CreditCard className="h-4 w-4" /> {t("admin.payments_auto_tranzak")}
        </button>
      </div>

      {view === "receipts" ? (
        <VipRequestsTab token={token} />
      ) : (
        <Card className="bg-card">
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">{t("admin.payments_tranzak_title")}</CardTitle>
              <CardDescription>
                {t("admin.payments_tranzak_summary", {
                  count: summary.completedCount,
                  amount: summary.completedAmountHtg.toLocaleString(i18n.language),
                })}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleReconcileTranzak}
                disabled={reconciling || loading}
                className="rounded-full"
              >
                <RefreshCw className={`mr-2 h-3.5 w-3.5 ${reconciling ? "animate-spin" : ""}`} />
                {t("admin.payments_sync_tranzak")}
              </Button>
              <Button variant="outline" size="sm" onClick={loadTransactions} disabled={loading} className="rounded-full">
                <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                {t("Actualiser")}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadTransactions()}
                  placeholder={t("admin.payments_search_placeholder")}
                  className="pl-9"
                />
              </div>
              <Button variant="secondary" onClick={loadTransactions} disabled={loading}>
                {t("common.search")}
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    statusFilter === st
                      ? "border-amber-400 bg-amber-400/15 text-foreground"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {st === "all" ? t("Tous") : st}
                </button>
              ))}
            </div>

            {transactions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
                {loading ? t("common.loading") : t("admin.payments_empty")}
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Référence</TableHead>
                        <TableHead>{t("account.email")}</TableHead>
                        <TableHead>{t("account.plan")}</TableHead>
                        <TableHead>Montant</TableHead>
                        <TableHead>Méthode</TableHead>
                        <TableHead>{t("Statut")}</TableHead>
                        <TableHead>{t("Date")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="font-mono text-xs">{tx.reference}</TableCell>
                          <TableCell className="text-sm">{tx.user_email || "-"}</TableCell>
                          <TableCell className="text-sm font-medium">{tx.plan_name || tx.plan_id}</TableCell>
                          <TableCell className="tabular-nums font-medium">
                            {Number(tx.amount || 0).toLocaleString(i18n.language)} {tx.currency}
                          </TableCell>
                          <TableCell className="uppercase text-xs text-muted-foreground">
                            {tx.payment_method || tx.provider}
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(tx.status)}`}>
                              {tx.status}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {format(new Date(tx.created_at), "dd/MM/yyyy HH:mm")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile cards */}
                <div className="space-y-3 md:hidden">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="rounded-xl border border-border p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{tx.user_email || tx.reference}</div>
                          <div className="font-mono text-xs text-muted-foreground">{tx.reference}</div>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(tx.status)}`}>
                          {tx.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{tx.plan_name || tx.plan_id} · {(tx.payment_method || tx.provider).toUpperCase()}</span>
                        <span className="font-semibold text-foreground tabular-nums">
                          {Number(tx.amount || 0).toLocaleString(i18n.language)} {tx.currency}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {format(new Date(tx.created_at), "dd/MM/yyyy HH:mm")}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
