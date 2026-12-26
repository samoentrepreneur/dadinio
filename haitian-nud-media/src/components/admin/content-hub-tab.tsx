import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "wouter";
import { Film, Image as ImageIcon, LayoutTemplate, Megaphone, Radio, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VideosTab } from "./videos-tab";
import { PhotosTab } from "./photos-tab";
import { AdsTab } from "./ads-tab";
import { BannerTab } from "./banner-tab";

type ContentView = "videos" | "photos" | "ads" | "banner";

export function ContentHubTab({ token }: { token: string }) {
  const { t } = useTranslation();
  const [view, setView] = useState<ContentView>("videos");

  const tabs: Array<{ id: ContentView; label: string; icon: typeof Film }> = [
    { id: "videos", label: t("Vidéos"), icon: Film },
    { id: "photos", label: t("Photos"), icon: ImageIcon },
    { id: "ads", label: t("Pubs"), icon: Megaphone },
    { id: "banner", label: t("Bannière"), icon: LayoutTemplate },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit flex-wrap rounded-full bg-muted p-1">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  view === item.id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <Link href="/admin-live">
          <Button variant="outline" size="sm" className="w-fit rounded-full">
            <Radio className="mr-2 h-3.5 w-3.5 text-red-500" />
            {t("Studio Live")}
            <ArrowUpRight className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
          </Button>
        </Link>
      </div>

      {view === "videos" && <VideosTab token={token} />}
      {view === "photos" && <PhotosTab />}
      {view === "ads" && <AdsTab token={token} />}
      {view === "banner" && <BannerTab />}
    </div>
  );
}
