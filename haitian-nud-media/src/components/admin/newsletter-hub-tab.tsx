import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { toast } from "sonner";
import { Bell, Loader2, Mail, RefreshCw, Send, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertsTab } from "./alerts-tab";
import { TicketsTab } from "./tickets-tab";

const API_BASE = "https://api.haitiannud.com";

type CommView = "newsletter" | "tickets" | "push";

interface NewsletterStats {
  totalSubscribed: number;
  totalUnsubscribed: number;
  byLocale: { fr: number; ht: number; en: number; es: number };
  recentCampaigns: Array<{
    campaignId: string;
    locale: string;
    sent: number;
    failed: number;
    lastSentAt: string;
  }>;
}

export function NewsletterHubTab({
  token,
  defaultView = "newsletter",
}: {
  token: string;
  defaultView?: CommView;
}) {
  const { t } = useTranslation();
  const [view, setView] = useState<CommView>(defaultView);
  const [stats, setStats] = useState<NewsletterStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const [campaignId, setCampaignId] = useState(() => `news-${new Date().toISOString().slice(0, 10)}`);
  const [locale, setLocale] = useState<"fr" | "ht" | "en" | "es">("fr");
  const [subject, setSubject] = useState("");
  const [headline, setHeadline] = useState("");
  const [intro, setIntro] = useState("");
  const [ctaUrl, setCtaUrl] = useState("https://www.haitiannud.com/account");
  const [testEmail, setTestEmail] = useState("");
  const [sending, setSending] = useState(false);

  const loadStats = async () => {
    if (!token) return;
    setLoadingStats(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/newsletter/stats`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok) {
        setStats({
          totalSubscribed: data.totalSubscribed || 0,
          totalUnsubscribed: data.totalUnsubscribed || 0,
          byLocale: data.byLocale || { fr: 0, ht: 0, en: 0, es: 0 },
          recentCampaigns: Array.isArray(data.recentCampaigns) ? data.recentCampaigns : [],
        });
      }
    } catch (err) {
      console.warn("Failed to load newsletter stats:", err);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    if (view === "newsletter") {
      loadStats();
    }
  }, [view, token]);

  const sendCampaign = async (mode: "test" | "broadcast") => {
    if (!token) return;
    if (!campaignId.trim()) {
      toast.error(t("admin.newsletter_campaign_id_required"));
      return;
    }
    if (mode === "test" && !testEmail.trim()) {
      toast.error(t("admin.newsletter_test_email_required"));
      return;
    }
    if (
      mode === "broadcast" &&
      !confirm(
        t("admin.newsletter_confirm_send", {
          locale: locale.toUpperCase(),
          count: stats?.byLocale?.[locale] ?? 0,
        })
      )
    ) {
      return;
    }

    setSending(true);
    try {
      const payload: Record<string, unknown> = {
        campaignId: campaignId.trim(),
        locale,
        ctaUrl: ctaUrl.trim() || "https://www.haitiannud.com/account",
      };
      if (subject.trim()) payload.subject = subject.trim();
      if (headline.trim()) payload.headline = headline.trim();
      if (intro.trim()) payload.intro = intro.trim();
      if (mode === "test") payload.testEmail = testEmail.trim();

      const response = await fetch(`${API_BASE}/api/admin/newsletter/send`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        throw new Error(data?.error || t("admin.newsletter_send_error"));
      }

      toast.success(
        mode === "test"
          ? t("admin.newsletter_test_ok", { email: testEmail.trim() })
          : t("admin.newsletter_broadcast_ok", {
              sent: data.sent ?? 0,
              duplicates: data.duplicate ?? data.duplicates ?? 0,
            })
      );
      await loadStats();
    } catch (err: any) {
      toast.error(err?.message || t("admin.newsletter_send_error"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex w-fit flex-wrap rounded-full bg-muted p-1">
        <button
          type="button"
          onClick={() => setView("newsletter")}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
            view === "newsletter"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Mail className="h-3.5 w-3.5" /> {t("account.newsletter_section")}
        </button>
        <button
          type="button"
          onClick={() => setView("tickets")}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
            view === "tickets"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Ticket className="h-3.5 w-3.5" /> {t("Messages")}
        </button>
        <button
          type="button"
          onClick={() => setView("push")}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
            view === "push"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Bell className="h-3.5 w-3.5" /> {t("Alertes")}
        </button>
      </div>

      {view === "tickets" && <TicketsTab token={token} />}
      {view === "push" && <AlertsTab />}

      {view === "newsletter" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">{t("admin.newsletter_subscribed")}</div>
              <div className="mt-1 font-serif text-2xl font-semibold tabular-nums">
                {stats?.totalSubscribed ?? 0}
              </div>
            </div>
            {(["fr", "ht", "en", "es"] as const).map((lang) => (
              <div key={lang} className="rounded-2xl border border-border bg-card p-4">
                <div className="text-xs uppercase text-muted-foreground">{lang}</div>
                <div className="mt-1 font-serif text-2xl font-semibold tabular-nums">
                  {stats?.byLocale?.[lang] ?? 0}
                </div>
              </div>
            ))}
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">{t("admin.newsletter_unsubscribed")}</div>
              <div className="mt-1 font-serif text-2xl font-semibold tabular-nums text-muted-foreground">
                {stats?.totalUnsubscribed ?? 0}
              </div>
            </div>
          </div>

          <Card className="bg-card">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-base">{t("admin.newsletter_composer_title")}</CardTitle>
                <CardDescription>{t("admin.newsletter_composer_desc")}</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={loadStats} disabled={loadingStats} className="rounded-full">
                <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loadingStats ? "animate-spin" : ""}`} />
                {t("Actualiser")}
              </Button>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="nl-campaign-id">Identifiant campagne (idempotence)</Label>
                  <Input
                    id="nl-campaign-id"
                    value={campaignId}
                    onChange={(e) => setCampaignId(e.target.value)}
                    placeholder="news-2026-12-26"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nl-locale">Langue ciblée</Label>
                  <select
                    id="nl-locale"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as "fr" | "ht" | "en" | "es")}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="fr">FR ({stats?.byLocale?.fr ?? 0})</option>
                    <option value="ht">HT ({stats?.byLocale?.ht ?? 0})</option>
                    <option value="en">EN ({stats?.byLocale?.en ?? 0})</option>
                    <option value="es">ES ({stats?.byLocale?.es ?? 0})</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nl-subject">Objet (optionnel, discret)</Label>
                  <Input
                    id="nl-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Nouveautés de la semaine sur HAITIAN NUD"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="nl-cta-url">Lien du bouton</Label>
                  <Input
                    id="nl-cta-url"
                    type="url"
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    placeholder="https://www.haitiannud.com/account"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nl-headline">Titre principal (optionnel)</Label>
                <Input
                  id="nl-headline"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Les nouveautés de la semaine"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nl-intro">Message d'introduction (optionnel)</Label>
                <Textarea
                  id="nl-intro"
                  rows={3}
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  placeholder="Découvrez les nouvelles publications disponibles dans votre espace."
                />
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="nl-test-email">Test ciblé (1 seul email staging)</Label>
                  <Input
                    id="nl-test-email"
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="staging@example.com"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={sending || !testEmail.trim()}
                  onClick={() => sendCampaign("test")}
                >
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                  {t("admin.newsletter_send_test")}
                </Button>
                <Button
                  type="button"
                  disabled={sending}
                  onClick={() => sendCampaign("broadcast")}
                  className="bg-amber-400 font-semibold text-black hover:bg-amber-300"
                >
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                  {t("admin.newsletter_send_all")}
                </Button>
              </div>
            </CardContent>
          </Card>

          {stats && stats.recentCampaigns.length > 0 && (
            <Card className="bg-card">
              <CardHeader>
                <CardTitle className="text-base">{t("admin.newsletter_recent_campaigns")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {stats.recentCampaigns.map((c) => (
                    <li key={`${c.campaignId}-${c.locale}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div>
                        <span className="font-mono text-xs font-semibold">{c.campaignId}</span>
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase">{c.locale}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="text-emerald-600 dark:text-emerald-400">{c.sent} envoyés</span>
                        {c.failed > 0 && <span className="text-destructive">{c.failed} échecs</span>}
                        {c.lastSentAt && <span>{format(new Date(c.lastSentAt), "dd/MM/yyyy HH:mm")}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
