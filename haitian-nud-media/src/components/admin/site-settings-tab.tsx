import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, Save, RefreshCw, Globe, Headset, Share2, CreditCard, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useSiteSettings, type PublicSiteSettings } from "@/lib/site-settings";

const API_BASE = "https://api.haitiannud.com";

export function SiteSettingsTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const { settings, updateSiteSettings, refreshSiteSettings } = useSiteSettings();
  const [form, setForm] = useState<PublicSiteSettings>(settings);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadLatest = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/admin/site-settings`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok && data?.settings) {
        setForm(data.settings);
      } else {
        const refreshed = await refreshSiteSettings();
        setForm(refreshed);
      }
    } catch {
      const refreshed = await refreshSiteSettings();
      setForm(refreshed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLatest();
  }, [token]);

  const setField = <K extends keyof PublicSiteSettings>(key: K, value: PublicSiteSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const setAnnouncementLocale = (locale: "fr" | "ht" | "en" | "es", value: string) => {
    setForm((prev) => ({
      ...prev,
      announcement_text: {
        ...prev.announcement_text,
        [locale]: value,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error(t("Session administrateur introuvable."));
      return;
    }

    setSaving(true);
    try {
      const updated = await updateSiteSettings(token, form);
      setForm(updated);
      toast.success(t("admin.site_settings_saved"));
    } catch (err: any) {
      toast.error(err?.message || t("admin.site_settings_error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-semibold tracking-tight">{t("admin.site_settings_title")}</h2>
          <p className="text-sm text-muted-foreground">{t("admin.site_settings_desc")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={loadLatest} disabled={loading || saving}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Actualiser")}
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="bg-amber-400 font-semibold text-black hover:bg-amber-300"
          >
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {t("common.save")}
          </Button>
        </div>
      </div>

      {/* Support & Contacts */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Headset className="h-4 w-4 text-amber-500" />
            {t("admin.settings_support_section")}
          </CardTitle>
          <CardDescription>{t("admin.settings_support_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ss-wa-phone">WhatsApp Support (numéro affiché)</Label>
            <Input
              id="ss-wa-phone"
              value={form.support_whatsapp_phone}
              onChange={(e) => setField("support_whatsapp_phone", e.target.value)}
              placeholder="+509 31310227"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-wa-url">WhatsApp Support (lien direct)</Label>
            <Input
              id="ss-wa-url"
              type="url"
              value={form.support_whatsapp_url}
              onChange={(e) => setField("support_whatsapp_url", e.target.value)}
              placeholder="https://wa.me/50931310227"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-tg-url">Telegram Support</Label>
            <Input
              id="ss-tg-url"
              type="url"
              value={form.support_telegram_url}
              onChange={(e) => setField("support_telegram_url", e.target.value)}
              placeholder="https://t.me/dg_haitiannud"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-email">Email Support</Label>
            <Input
              id="ss-email"
              type="email"
              value={form.support_email}
              onChange={(e) => setField("support_email", e.target.value)}
              placeholder="support@haitiannud.com"
            />
          </div>
        </CardContent>
      </Card>

      {/* Réseaux sociaux & Communautés */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Share2 className="h-4 w-4 text-amber-500" />
            {t("admin.settings_socials_section")}
          </CardTitle>
          <CardDescription>{t("admin.settings_socials_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ss-tiktok">TikTok</Label>
            <Input
              id="ss-tiktok"
              type="url"
              value={form.social_tiktok_url}
              onChange={(e) => setField("social_tiktok_url", e.target.value)}
              placeholder="https://tiktok.com/@..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-instagram">Instagram</Label>
            <Input
              id="ss-instagram"
              type="url"
              value={form.social_instagram_url}
              onChange={(e) => setField("social_instagram_url", e.target.value)}
              placeholder="https://www.instagram.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-facebook">Facebook</Label>
            <Input
              id="ss-facebook"
              type="url"
              value={form.social_facebook_url}
              onChange={(e) => setField("social_facebook_url", e.target.value)}
              placeholder="https://www.facebook.com/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-wa-channel">Chaîne WhatsApp</Label>
            <Input
              id="ss-wa-channel"
              type="url"
              value={form.social_whatsapp_channel_url}
              onChange={(e) => setField("social_whatsapp_channel_url", e.target.value)}
              placeholder="https://whatsapp.com/channel/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-tg-channel">Canal Telegram</Label>
            <Input
              id="ss-tg-channel"
              type="url"
              value={form.social_telegram_channel_url}
              onChange={(e) => setField("social_telegram_channel_url", e.target.value)}
              placeholder="https://t.me/..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-wa-g1">Groupe WhatsApp 1</Label>
            <Input
              id="ss-wa-g1"
              type="url"
              value={form.community_whatsapp_group_1_url}
              onChange={(e) => setField("community_whatsapp_group_1_url", e.target.value)}
              placeholder="https://chat.whatsapp.com/..."
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="ss-wa-g2">Groupe WhatsApp 2</Label>
            <Input
              id="ss-wa-g2"
              type="url"
              value={form.community_whatsapp_group_2_url}
              onChange={(e) => setField("community_whatsapp_group_2_url", e.target.value)}
              placeholder="https://chat.whatsapp.com/..."
            />
          </div>
        </CardContent>
      </Card>

      {/* Paiement manuel NatCash */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="h-4 w-4 text-amber-500" />
            {t("admin.settings_payment_section")}
          </CardTitle>
          <CardDescription>{t("admin.settings_payment_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ss-natcash-num">Numéro NatCash</Label>
            <Input
              id="ss-natcash-num"
              value={form.manual_natcash_number}
              onChange={(e) => setField("manual_natcash_number", e.target.value)}
              placeholder="+509 32 49 24 65"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-natcash-name">Nom du titulaire</Label>
            <Input
              id="ss-natcash-name"
              value={form.manual_natcash_name}
              onChange={(e) => setField("manual_natcash_name", e.target.value)}
              placeholder="Dafca Saint Vill"
            />
          </div>
        </CardContent>
      </Card>

      {/* Bandeau d'annonce global */}
      <Card className="bg-card">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Megaphone className="h-4 w-4 text-amber-500" />
                {t("admin.settings_announcement_section")}
              </CardTitle>
              <CardDescription>{t("admin.settings_announcement_desc")}</CardDescription>
            </div>
            <Switch
              checked={form.announcement_enabled}
              onCheckedChange={(checked) => setField("announcement_enabled", checked)}
              aria-label={t("admin.settings_announcement_section")}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(["fr", "ht", "en", "es"] as const).map((lang) => (
              <div key={lang} className="space-y-1.5">
                <Label htmlFor={`ss-ann-${lang}`} className="flex items-center gap-1.5 uppercase">
                  <Globe className="h-3.5 w-3.5 text-muted-foreground" /> {lang}
                </Label>
                <Input
                  id={`ss-ann-${lang}`}
                  value={form.announcement_text[lang]}
                  onChange={(e) => setAnnouncementLocale(lang, e.target.value)}
                  maxLength={280}
                  placeholder={`Texte du bandeau (${lang.toUpperCase()})`}
                />
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ss-ann-link">Lien du bandeau (optionnel, ex: /plans ou https://...)</Label>
            <Input
              id="ss-ann-link"
              value={form.announcement_link}
              onChange={(e) => setField("announcement_link", e.target.value)}
              placeholder="/plans"
            />
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
