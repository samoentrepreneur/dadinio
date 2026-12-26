import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { Activity, Clock, Mail, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const API_BASE = "https://api.haitiannud.com";

type LogTab = "activity" | "emails" | "retention";

interface ActivityEntry {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

interface EmailLogEntry {
  id: string;
  user_id: string | null;
  event_type: string;
  reference_id: string;
  locale: string;
  status: string;
  provider_message_id: string | null;
  created_at: string;
}

interface RetentionLogEntry {
  id: string;
  user_id: string;
  milestone: string;
  expires_at: string;
  locale: string;
  channel: string;
  status: string;
  created_at: string;
}

const ENTITY_FILTERS = ["all", "vip_request", "site_settings", "newsletter", "user", "ticket", "content"] as const;
const EMAIL_FILTERS = ["all", "receipt_validated", "receipt_rejected", "vip_retention_reminder", "newsletter"] as const;
const RETENTION_FILTERS = ["all", "j-7", "j-3", "j-1", "h+48"] as const;

export function LogsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<LogTab>("activity");
  const [filter, setFilter] = useState<string>("all");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [tableReady, setTableReady] = useState(true);

  const loadLogs = async (nextTab = tab, nextFilter = filter) => {
    if (!token) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ tab: nextTab, limit: "80" });
      if (nextFilter && nextFilter !== "all") params.set("filter", nextFilter);

      const response = await fetch(`${API_BASE}/api/admin/logs?${params.toString()}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        setItems(Array.isArray(data.items) ? data.items : []);
        setTableReady(data.tableReady !== false);
      }
    } catch (err) {
      console.warn("Failed to load admin logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(tab, filter);
  }, [tab, filter, token]);

  const switchTab = (next: LogTab) => {
    setTab(next);
    setFilter("all");
  };

  const activeFilters =
    tab === "activity" ? ENTITY_FILTERS : tab === "emails" ? EMAIL_FILTERS : RETENTION_FILTERS;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit flex-wrap rounded-full bg-muted p-1">
          <button
            type="button"
            onClick={() => switchTab("activity")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
              tab === "activity" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Activity className="h-3.5 w-3.5" /> {t("admin.logs_tab_activity")}
          </button>
          <button
            type="button"
            onClick={() => switchTab("emails")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
              tab === "emails" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> {t("admin.logs_tab_emails")}
          </button>
          <button
            type="button"
            onClick={() => switchTab("retention")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
              tab === "retention" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Clock className="h-3.5 w-3.5" /> {t("admin.logs_tab_retention")}
          </button>
        </div>

        <Button variant="outline" size="sm" onClick={() => loadLogs(tab, filter)} disabled={loading} className="w-fit rounded-full">
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("Actualiser")}
        </Button>
      </div>

      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="text-base">
            {tab === "activity"
              ? t("admin.logs_activity_heading")
              : tab === "emails"
                ? t("admin.logs_emails_heading")
                : t("admin.logs_retention_heading")}
          </CardTitle>
          <CardDescription>
            {tab === "activity"
              ? t("admin.logs_activity_desc")
              : tab === "emails"
                ? t("admin.logs_emails_desc")
                : t("admin.logs_retention_desc")}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {activeFilters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  filter === f
                    ? "border-amber-400 bg-amber-400/15 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {f === "all" ? t("Tous") : f}
              </button>
            ))}
          </div>

          {!tableReady && tab === "activity" && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-xs text-foreground">
              {t("admin.logs_migration_notice")}
            </div>
          )}

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              {loading ? t("common.loading") : t("admin.logs_empty")}
            </div>
          ) : tab === "activity" ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Date")}</TableHead>
                      <TableHead>Admin</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Entité</TableHead>
                      <TableHead>Détail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(items as ActivityEntry[]).map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{row.actor_email || "-"}</TableCell>
                        <TableCell>
                          <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold">
                            {row.action}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{row.entity_type}</TableCell>
                        <TableCell className="max-w-md text-sm">{row.summary}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {(items as ActivityEntry[]).map((row) => (
                  <div key={row.id} className="rounded-xl border border-border p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase">
                        {row.action}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {format(new Date(row.created_at), "dd/MM HH:mm")}
                      </span>
                    </div>
                    <p className="text-sm">{row.summary}</p>
                    <div className="text-xs text-muted-foreground">
                      {row.actor_email || "System"} · {row.entity_type}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : tab === "emails" ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Date")}</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Référence</TableHead>
                      <TableHead>Langue</TableHead>
                      <TableHead>{t("Statut")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(items as EmailLogEntry[]).map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{row.event_type}</TableCell>
                        <TableCell className="font-mono text-xs">{row.reference_id}</TableCell>
                        <TableCell className="uppercase text-xs">{row.locale}</TableCell>
                        <TableCell>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.status === "sent"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-destructive/15 text-destructive"
                            }`}
                          >
                            {row.status}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {(items as EmailLogEntry[]).map((row) => (
                  <div key={row.id} className="rounded-xl border border-border p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{row.event_type}</span>
                      <span className="text-xs uppercase text-muted-foreground">{row.locale} · {row.status}</span>
                    </div>
                    <div className="font-mono text-xs text-muted-foreground truncate">{row.reference_id}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Date")}</TableHead>
                      <TableHead>Jalon</TableHead>
                      <TableHead>Langue</TableHead>
                      <TableHead>Expiration</TableHead>
                      <TableHead>{t("Statut")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(items as RetentionLogEntry[]).map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-semibold uppercase">{row.milestone}</TableCell>
                        <TableCell className="uppercase text-xs">{row.locale}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.expires_at ? format(new Date(row.expires_at), "dd/MM/yyyy") : "-"}
                        </TableCell>
                        <TableCell className="text-xs font-medium">{row.status}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 md:hidden">
                {(items as RetentionLogEntry[]).map((row) => (
                  <div key={row.id} className="rounded-xl border border-border p-3.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold uppercase">{row.milestone}</span>
                      <span className="text-xs text-muted-foreground">{row.locale.toUpperCase()} · {row.status}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(row.created_at), "dd/MM/yyyy HH:mm")}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
