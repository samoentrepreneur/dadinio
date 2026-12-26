import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatDistanceToNow } from "date-fns";
import { useDateLocale } from "@/lib/date-locale";
import {
  Activity,
  ArrowRight,
  Clock,
  CreditCard,
  Crown,
  Film,
  Image as ImageIcon,
  Mail,
  RefreshCw,
  Ticket,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const API_BASE = "https://api.haitiannud.com";

export interface OverviewKpis {
  totalUsers: number;
  activeVip: number;
  expiringSoonVip: number;
  pendingReceipts: number;
  openTickets: number;
  totalVideos: number;
  totalPhotos: number;
  newsletterSubscribed: number;
  monthlyRevenueHtg: number;
}

export interface ActivityLogItem {
  id: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

interface DashboardTabProps {
  token: string;
  onNavigate: (section: string) => void;
  onBadgesLoaded?: (badges: { pendingReceipts: number; openTickets: number }) => void;
}

export function DashboardTab({ token, onNavigate, onBadgesLoaded }: DashboardTabProps) {
  const { t, i18n } = useTranslation();
  const dateLocale = useDateLocale();
  const [kpis, setKpis] = useState<OverviewKpis | null>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/overview`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok && data?.kpis) {
        setKpis(data.kpis);
        setRecentActivity(Array.isArray(data.recentActivity) ? data.recentActivity : []);
        onBadgesLoaded?.({
          pendingReceipts: data.kpis.pendingReceipts || 0,
          openTickets: data.kpis.openTickets || 0,
        });
      }
    } catch (err) {
      console.warn("Failed to load admin overview:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [token]);

  const cards = [
    {
      label: t("admin.kpi_active_vip"),
      value: kpis ? kpis.activeVip.toLocaleString(i18n.language) : "-",
      sub: kpis ? t("admin.kpi_expiring_7d", { count: kpis.expiringSoonVip }) : "",
      icon: Crown,
      accent: "text-amber-500",
      target: "members",
    },
    {
      label: t("admin.kpi_pending_receipts"),
      value: kpis ? kpis.pendingReceipts.toLocaleString(i18n.language) : "-",
      sub: t("admin.kpi_pending_receipts_sub"),
      icon: Clock,
      accent: kpis && kpis.pendingReceipts > 0 ? "text-amber-500" : "text-muted-foreground",
      target: "payments",
      highlight: Boolean(kpis && kpis.pendingReceipts > 0),
    },
    {
      label: t("admin.kpi_monthly_revenue"),
      value: kpis ? `${kpis.monthlyRevenueHtg.toLocaleString(i18n.language)} HTG` : "-",
      sub: t("admin.kpi_monthly_revenue_sub"),
      icon: CreditCard,
      accent: "text-emerald-500",
      target: "payments",
    },
    {
      label: t("admin.kpi_open_tickets"),
      value: kpis ? kpis.openTickets.toLocaleString(i18n.language) : "-",
      sub: t("admin.kpi_open_tickets_sub"),
      icon: Ticket,
      accent: kpis && kpis.openTickets > 0 ? "text-destructive" : "text-muted-foreground",
      target: "communications",
    },
    {
      label: t("admin.kpi_total_users"),
      value: kpis ? kpis.totalUsers.toLocaleString(i18n.language) : "-",
      sub: t("admin.kpi_total_users_sub"),
      icon: Users,
      accent: "text-foreground",
      target: "members",
    },
    {
      label: t("admin.kpi_newsletter"),
      value: kpis ? kpis.newsletterSubscribed.toLocaleString(i18n.language) : "-",
      sub: t("admin.kpi_newsletter_sub"),
      icon: Mail,
      accent: "text-foreground",
      target: "communications",
    },
    {
      label: t("Vidéos"),
      value: kpis ? kpis.totalVideos.toLocaleString(i18n.language) : "-",
      sub: t("admin.kpi_catalog_sub"),
      icon: Film,
      accent: "text-foreground",
      target: "content",
    },
    {
      label: t("Photos"),
      value: kpis ? kpis.totalPhotos.toLocaleString(i18n.language) : "-",
      sub: t("admin.kpi_catalog_sub"),
      icon: ImageIcon,
      accent: "text-foreground",
      target: "content",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold tracking-tight">{t("admin.nav_dashboard")}</h2>
          <p className="text-sm text-muted-foreground">{t("admin.dashboard_subtitle")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadOverview} disabled={loading} className="rounded-full">
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("Actualiser")}
        </Button>
      </div>

      {loading && !kpis ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                type="button"
                onClick={() => onNavigate(card.target)}
                className={`group rounded-2xl border p-4 text-left transition-colors hover:border-foreground/30 ${
                  card.highlight ? "border-amber-400/60 bg-amber-400/[0.06]" : "border-border bg-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                  <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
                </div>
                <div className="mt-2 font-serif text-2xl font-semibold tabular-nums tracking-tight">
                  {card.value}
                </div>
                {card.sub && (
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{card.sub}</p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Activités récentes */}
      <Card className="bg-card">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-amber-500" />
              {t("admin.recent_activity_title")}
            </CardTitle>
            <CardDescription>{t("admin.recent_activity_desc")}</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate("logs")} className="rounded-full text-xs">
            {t("admin.view_all_logs")} <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {recentActivity.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              {t("admin.logs_empty")}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentActivity.map((item) => (
                <li key={item.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {item.action}
                      </span>
                      {item.actor_email && (
                        <span className="text-xs text-muted-foreground">{item.actor_email}</span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-foreground">{item.summary}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(item.created_at), { addSuffix: true, locale: dateLocale })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
