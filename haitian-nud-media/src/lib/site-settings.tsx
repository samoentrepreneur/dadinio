import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const API_BASE = "https://api.haitiannud.com";

export interface LocalizedTextMap {
  fr: string;
  ht: string;
  en: string;
  es: string;
}

export interface PublicSiteSettings {
  support_whatsapp_phone: string;
  support_whatsapp_url: string;
  support_telegram_url: string;
  support_email: string;
  social_tiktok_url: string;
  social_instagram_url: string;
  social_facebook_url: string;
  social_whatsapp_channel_url: string;
  social_telegram_channel_url: string;
  community_whatsapp_group_1_url: string;
  community_whatsapp_group_2_url: string;
  manual_natcash_number: string;
  manual_natcash_name: string;
  announcement_enabled: boolean;
  announcement_text: LocalizedTextMap;
  announcement_link: string;
}

export const DEFAULT_SITE_SETTINGS: PublicSiteSettings = {
  support_whatsapp_phone: "+509 31310227",
  support_whatsapp_url: "https://wa.me/50931310227",
  support_telegram_url: "https://t.me/dg_haitiannud",
  support_email: "support@haitiannud.com",
  social_tiktok_url: "https://tiktok.com/@www.haitiannud.com",
  social_instagram_url: "https://www.instagram.com/dg_haitian_nud?igsh=azNndHRpaTAxdW54",
  social_facebook_url: "https://www.facebook.com/profile.php?id=61589379306203",
  social_whatsapp_channel_url: "https://whatsapp.com/channel/0029Vb7HrRy4Y9lh08zVuB3b",
  social_telegram_channel_url: "https://t.me/hatiannud_canal",
  community_whatsapp_group_1_url: "https://chat.whatsapp.com/LOPVxj4kg01Eeol3La0oWC?s=cl&p=a&ilr=4&amv=2",
  community_whatsapp_group_2_url: "https://chat.whatsapp.com/L0pruKgrYrcBTtNJZ1qXpv?s=cl&p=a&ilr=4&amv=2",
  manual_natcash_number: "+509 32 49 24 65",
  manual_natcash_name: "Dafca Saint Vill",
  announcement_enabled: false,
  announcement_text: { fr: "", ht: "", en: "", es: "" },
  announcement_link: "",
};

function mergeSiteSettings(raw: unknown): PublicSiteSettings {
  if (!raw || typeof raw !== "object") return DEFAULT_SITE_SETTINGS;
  const src = raw as Partial<PublicSiteSettings>;
  const rawAnnouncement = src.announcement_text;
  const announcement_text: LocalizedTextMap =
    rawAnnouncement && typeof rawAnnouncement === "object"
      ? {
          fr: typeof rawAnnouncement.fr === "string" ? rawAnnouncement.fr : "",
          ht: typeof rawAnnouncement.ht === "string" ? rawAnnouncement.ht : "",
          en: typeof rawAnnouncement.en === "string" ? rawAnnouncement.en : "",
          es: typeof rawAnnouncement.es === "string" ? rawAnnouncement.es : "",
        }
      : { ...DEFAULT_SITE_SETTINGS.announcement_text };

  return {
    support_whatsapp_phone:
      typeof src.support_whatsapp_phone === "string"
        ? src.support_whatsapp_phone
        : DEFAULT_SITE_SETTINGS.support_whatsapp_phone,
    support_whatsapp_url:
      typeof src.support_whatsapp_url === "string"
        ? src.support_whatsapp_url
        : DEFAULT_SITE_SETTINGS.support_whatsapp_url,
    support_telegram_url:
      typeof src.support_telegram_url === "string"
        ? src.support_telegram_url
        : DEFAULT_SITE_SETTINGS.support_telegram_url,
    support_email:
      typeof src.support_email === "string"
        ? src.support_email
        : DEFAULT_SITE_SETTINGS.support_email,
    social_tiktok_url:
      typeof src.social_tiktok_url === "string"
        ? src.social_tiktok_url
        : DEFAULT_SITE_SETTINGS.social_tiktok_url,
    social_instagram_url:
      typeof src.social_instagram_url === "string"
        ? src.social_instagram_url
        : DEFAULT_SITE_SETTINGS.social_instagram_url,
    social_facebook_url:
      typeof src.social_facebook_url === "string"
        ? src.social_facebook_url
        : DEFAULT_SITE_SETTINGS.social_facebook_url,
    social_whatsapp_channel_url:
      typeof src.social_whatsapp_channel_url === "string"
        ? src.social_whatsapp_channel_url
        : DEFAULT_SITE_SETTINGS.social_whatsapp_channel_url,
    social_telegram_channel_url:
      typeof src.social_telegram_channel_url === "string"
        ? src.social_telegram_channel_url
        : DEFAULT_SITE_SETTINGS.social_telegram_channel_url,
    community_whatsapp_group_1_url:
      typeof src.community_whatsapp_group_1_url === "string"
        ? src.community_whatsapp_group_1_url
        : DEFAULT_SITE_SETTINGS.community_whatsapp_group_1_url,
    community_whatsapp_group_2_url:
      typeof src.community_whatsapp_group_2_url === "string"
        ? src.community_whatsapp_group_2_url
        : DEFAULT_SITE_SETTINGS.community_whatsapp_group_2_url,
    manual_natcash_number:
      typeof src.manual_natcash_number === "string"
        ? src.manual_natcash_number
        : DEFAULT_SITE_SETTINGS.manual_natcash_number,
    manual_natcash_name:
      typeof src.manual_natcash_name === "string"
        ? src.manual_natcash_name
        : DEFAULT_SITE_SETTINGS.manual_natcash_name,
    announcement_enabled:
      typeof src.announcement_enabled === "boolean"
        ? src.announcement_enabled
        : DEFAULT_SITE_SETTINGS.announcement_enabled,
    announcement_text,
    announcement_link:
      typeof src.announcement_link === "string"
        ? src.announcement_link
        : DEFAULT_SITE_SETTINGS.announcement_link,
  };
}

export function getLocalizedAnnouncement(
  settings: PublicSiteSettings,
  language: string
): string {
  const code = (language || "fr").split("-")[0].toLowerCase() as keyof LocalizedTextMap;
  const map = settings.announcement_text;
  if (!map) return "";
  if (code in map && map[code]?.trim()) return map[code].trim();
  return map.fr?.trim() || map.ht?.trim() || map.en?.trim() || map.es?.trim() || "";
}

interface SiteSettingsContextValue {
  settings: PublicSiteSettings;
  isLoaded: boolean;
  updatedAt: string | null;
  refreshSiteSettings: () => Promise<PublicSiteSettings>;
  updateSiteSettings: (
    accessToken: string,
    patch: Partial<PublicSiteSettings>
  ) => Promise<PublicSiteSettings>;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: DEFAULT_SITE_SETTINGS,
  isLoaded: false,
  updatedAt: null,
  refreshSiteSettings: async () => DEFAULT_SITE_SETTINGS,
  updateSiteSettings: async () => DEFAULT_SITE_SETTINGS,
});

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PublicSiteSettings>(DEFAULT_SITE_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const refreshSiteSettings = useCallback(async (): Promise<PublicSiteSettings> => {
    try {
      const response = await fetch(`${API_BASE}/api/public/site-settings`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        return DEFAULT_SITE_SETTINGS;
      }
      const data = await response.json().catch(() => null);
      if (data?.ok && data?.settings) {
        const merged = mergeSiteSettings(data.settings);
        setSettings(merged);
        setUpdatedAt(typeof data.updatedAt === "string" ? data.updatedAt : null);
        return merged;
      }
    } catch (err) {
      console.warn("Failed to load public site settings; using defaults:", err);
    } finally {
      setIsLoaded(true);
    }
    return DEFAULT_SITE_SETTINGS;
  }, []);

  const updateSiteSettings = useCallback(
    async (
      accessToken: string,
      patch: Partial<PublicSiteSettings>
    ): Promise<PublicSiteSettings> => {
      const response = await fetch(`${API_BASE}/api/admin/site-settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ settings: patch }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok || !data?.settings) {
        throw new Error(data?.error || "Impossible d'enregistrer les paramètres du site.");
      }

      const merged = mergeSiteSettings(data.settings);
      setSettings(merged);
      setUpdatedAt(typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString());
      return merged;
    },
    []
  );

  useEffect(() => {
    refreshSiteSettings();
  }, [refreshSiteSettings]);

  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        isLoaded,
        updatedAt,
        refreshSiteSettings,
        updateSiteSettings,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
