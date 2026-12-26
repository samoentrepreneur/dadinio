import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import { Link, useLocation } from "wouter";
import {
  Activity,
  ArrowLeft,
  CreditCard,
  Film,
  LayoutDashboard,
  Mail,
  Menu,
  Radio,
  Shield,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import { DashboardTab } from "@/components/admin/dashboard-tab";
import { PaymentsHubTab } from "@/components/admin/payments-hub-tab";
import { UsersTab } from "@/components/admin/users-tab";
import { ContentHubTab } from "@/components/admin/content-hub-tab";
import { NewsletterHubTab } from "@/components/admin/newsletter-hub-tab";
import { SiteSettingsTab } from "@/components/admin/site-settings-tab";
import { LogsTab } from "@/components/admin/logs-tab";

type AdminSection =
  | "dashboard"
  | "payments"
  | "members"
  | "content"
  | "communications"
  | "settings"
  | "logs";

export function Admin() {
  const { t } = useTranslation();
  const { isAdmin, isLoading, session, appUser } = useAuth();
  const [, setLocation] = useLocation();
  const [activeSection, setActiveSection] = useState<AdminSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [badges, setBadges] = useState({ pendingReceipts: 0, openTickets: 0 });

  if (isLoading) {
    return <div className="p-10 text-center text-sm text-muted-foreground">{t("common.loading")}</div>;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
        <Shield className="mx-auto mb-4 h-14 w-14 text-destructive" />
        <h1 className="font-serif text-3xl font-semibold">{t("Accès Refusé")}</h1>
        <p className="mt-2 text-muted-foreground">{t("Vous n'avez pas les droits d'administration.")}</p>
        <Button className="mt-6 rounded-full px-6" onClick={() => setLocation("/")}>
          {t("watch.back_home")}
        </Button>
      </div>
    );
  }

  const token = session?.access_token || "";

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "dashboard", label: t("admin.nav_dashboard"), icon: LayoutDashboard },
    {
      id: "payments",
      label: t("admin.nav_payments"),
      icon: CreditCard,
      badge: badges.pendingReceipts > 0 ? badges.pendingReceipts : undefined,
    },
    { id: "members", label: t("admin.nav_members"), icon: Users },
    { id: "content", label: t("admin.nav_content"), icon: Film },
    {
      id: "communications",
      label: t("admin.nav_communications"),
      icon: Mail,
      badge: badges.openTickets > 0 ? badges.openTickets : undefined,
    },
    { id: "settings", label: t("admin.site_settings_tab"), icon: SlidersHorizontal },
    { id: "logs", label: t("admin.nav_logs"), icon: Activity },
  ];

  const currentItem = navItems.find((i) => i.id === activeSection) || navItems[0];

  const handleSelectSection = (id: string) => {
    const valid = navItems.some((item) => item.id === id);
    if (valid) {
      setActiveSection(id as AdminSection);
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const SidebarNav = (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-black">
            <Shield className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-serif text-base font-semibold leading-tight">
              {t("Panneau d'Administration")}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">{appUser?.email}</div>
          </div>
        </div>

        <nav className="space-y-1" aria-label={t("Panneau d'Administration")}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
                  active
                    ? "bg-amber-400 text-black font-semibold shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums",
                      active ? "bg-black/15 text-black" : "bg-amber-400/20 text-amber-500"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-1.5 border-t border-border pt-4">
        <Link
          href="/admin-live"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Radio className="h-3.5 w-3.5 text-red-500" />
          {t("Studio Live")}
        </Link>
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("watch.back_home")}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="mx-auto min-h-screen w-full max-w-7xl px-4 pb-28 pt-4 md:px-6 lg:py-8">
      {/* Mobile sticky top bar + quick section pills */}
      <div className="sticky top-0 z-30 -mx-4 mb-6 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 rounded-xl" aria-label="Menu Admin">
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-5">
                <SheetHeader className="sr-only">
                  <SheetTitle>{t("Panneau d'Administration")}</SheetTitle>
                </SheetHeader>
                {SidebarNav}
              </SheetContent>
            </Sheet>
            <div className="min-w-0">
              <div className="truncate font-serif text-base font-semibold leading-tight">
                {currentItem.label}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {t("Panneau d'Administration")}
              </div>
            </div>
          </div>

          {badges.pendingReceipts > 0 && activeSection !== "payments" && (
            <button
              type="button"
              onClick={() => handleSelectSection("payments")}
              className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-black"
            >
              {badges.pendingReceipts} VIP
            </button>
          )}
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {navItems.map((item) => {
            const active = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-amber-400 bg-amber-400 text-black font-semibold"
                    : "border-border bg-card text-muted-foreground"
                )}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10px] font-bold",
                      active ? "bg-black/15 text-black" : "bg-amber-400/20 text-amber-500"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop 2-column layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 rounded-3xl border border-border bg-card p-4">
            {SidebarNav}
          </div>
        </aside>

        <section className="min-w-0">
          {activeSection === "dashboard" && (
            <DashboardTab
              token={token}
              onNavigate={handleSelectSection}
              onBadgesLoaded={setBadges}
            />
          )}
          {activeSection === "payments" && <PaymentsHubTab token={token} />}
          {activeSection === "members" && <UsersTab token={token} />}
          {activeSection === "content" && <ContentHubTab token={token} />}
          {activeSection === "communications" && <NewsletterHubTab token={token} />}
          {activeSection === "settings" && <SiteSettingsTab token={token} />}
          {activeSection === "logs" && <LogsTab token={token} />}
        </section>
      </div>
    </div>
  );
}