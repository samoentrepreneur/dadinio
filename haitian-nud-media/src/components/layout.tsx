import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useSiteSettings, getLocalizedAnnouncement } from "@/lib/site-settings";
import { isPushSupported, getPushPermission, subscribeToPush, getCurrentSubscription } from "@/lib/push-notifications";
import { Header } from "./header";
import { Footer } from "./footer";
import { BottomNav } from "./bottom-nav";
import { AgeGate } from "./age-gate";
import { ReactNode } from "react";
import { BellRing, ArrowUpRight, X } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { FloatingSupport } from "@/components/floating-support";
import { useTranslation } from "react-i18next";

interface LayoutProps {
  children: ReactNode;
}

function GlobalAnnouncementBanner() {
  const { i18n } = useTranslation();
  const { settings } = useSiteSettings();
  const [dismissed, setDismissed] = useState(false);

  const text = getLocalizedAnnouncement(settings, i18n.language);
  if (!settings.announcement_enabled || !text || dismissed) return null;

  const link = settings.announcement_link?.trim();
  const isInternal = Boolean(link && link.startsWith("/"));

  return (
    <div className="relative z-[95] border-b border-amber-400/25 bg-amber-400/10 px-4 py-2 text-xs text-foreground">
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 pr-7 text-center">
        {link ? (
          isInternal ? (
            <Link href={link} className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline">
              <span>{text}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            </Link>
          ) : (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
            >
              <span>{text}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            </a>
          )
        ) : (
          <span className="font-medium">{text}</span>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Fermer"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// Bannière d'activation des notifications push
function NotificationWarningBanner() {const { t } = useTranslation();
  const { isSignedIn, appUser } = useAuth();
  const [showBanner, setShowBanner] = useState(false);
  const supported = isPushSupported();

  useEffect(() => {
    if (isSignedIn && supported) {
      getCurrentSubscription().then((sub) => {
        if (!sub && getPushPermission() !== "denied") {
          setShowBanner(true);
        }
      });
    }
  }, [isSignedIn, supported]);

  if (!showBanner) return null;

  return (
    <div className="bg-gradient-to-r from-amber-600 via-yellow-600 to-amber-600 text-white text-xs py-2.5 px-4 text-center font-semibold flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top duration-500 z-[100] sticky top-0 shadow-md">
      <BellRing className="h-4 w-4 animate-bounce shrink-0" />
      <span>{t("Activez vos notifications pour être alerté dès que votre accès VIP est validé et ne manquer aucune nouvelle vidéo !")}</span>
      <button
        onClick={async () => {
          try {
            const ok = await subscribeToPush(appUser?.id);
            if (ok) {
              setShowBanner(false);
              toast.success(t("Notifications activées avec succès !"));
            } else {
              toast.error(t("Veuillez accepter l'autorisation du navigateur."));
            }
          } catch (err) {
            console.error("Erreur d'activation push banner:", err);
          }
        }}
        className="bg-black/20 hover:bg-black/40 text-white px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide transition-all ml-2 border border-white/20 active:scale-95">
        {t("Activer maintenant")}
      
      </button>
    </div>);

}

export function Layout({ children }: LayoutProps) {
  const { appUser } = useAuth();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background text-foreground">
      <GlobalAnnouncementBanner />
      <NotificationWarningBanner />
      
      <AgeGate />
      <Header />
      
      <main className="flex-1 w-full relative">
        {children}
      </main>
      
      <Footer />
      <BottomNav />

      <FloatingSupport currentUser={appUser} />
    </div>);

}