import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { adminListTickets, adminReplyTicket, type SupportTicket } from "@/lib/supabase-db";
import { recordAdminActivity } from "./admin-activity";
import { useTranslation } from "react-i18next";

export function TicketsTab({ token }: {token: string;}) {const { t } = useTranslation();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyPending, setReplyPending] = useState(false);

  useEffect(() => {loadTickets();}, []);

  const loadTickets = async () => {
    try {const list = await adminListTickets();setTickets(list);}
    catch (err) {toast.error(t("Erreur"));}
  };

  const handleReply = async () => {
    if (!selectedTicket || !replyText) return;
    setReplyPending(true);
    try {
      await adminReplyTicket(selectedTicket.id, replyText);
      toast.success(t("Réponse envoyée"));
      await recordAdminActivity(token, {
        action: "ticket_replied",
        entityType: "ticket",
        entityId: selectedTicket.id,
        summary: `Reponse envoyee au ticket "${selectedTicket.subject}"`,
        metadata: { ticketId: selectedTicket.id, userId: selectedTicket.userId },
      });
      try {
        await fetch("https://api.haitiannud.com/api/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
          body: JSON.stringify({
            title: "Réponse à votre ticket",
            body: `Le support a répondu à : "${selectedTicket.subject}"`,
            url: "/account", icon: "/logo.jpg", targetUserId: selectedTicket.userId
          })
        });
      } catch (pushErr) {console.warn("Échec push:", pushErr);}
      setSelectedTicket(null);
      setReplyText("");
      await loadTickets();
    } catch (e: any) {toast.error(e?.message || t("Erreur"));} finally
    {setReplyPending(false);}
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 bg-card">
        <CardHeader><CardTitle>{t("Messages & tickets")}</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {tickets.map((tk) =>
            <div key={tk.id} onClick={() => setSelectedTicket(tk)} className={`p-4 border rounded-lg cursor-pointer hover:bg-accent ${selectedTicket?.id === tk.id ? 'border-primary' : 'border-border'}`}>
                <div className="flex justify-between"><h4 className="font-semibold">{tk.subject}</h4><span className={`text-xs px-2 py-1 rounded ${tk.status === 'open' ? 'bg-destructive/20 text-destructive' : 'bg-muted'}`}>{tk.status === 'open' ? t("Ouvert") : tk.status === 'answered' ? t("Répondu") : t("Fermé")}</span></div>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{tk.message}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      <Card className="lg:col-span-1 bg-card">
        <CardHeader><CardTitle>{t("Répondre")}</CardTitle></CardHeader>
        <CardContent>
          {selectedTicket ?
          <div className="space-y-4">
              <div><Label className="text-muted-foreground">{t("Original")}</Label><div className="p-3 bg-muted rounded mt-1 text-sm">{selectedTicket.message}</div></div>
              <div className="space-y-2"><Label>{t("Votre Réponse")}</Label><Textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={5} /></div>
              <Button onClick={handleReply} disabled={!replyText || replyPending} className="w-full">{replyPending ? t("Envoi...") : t("Envoyer")}</Button>
            </div> :
          <div className="text-center py-12 text-muted-foreground">{t("Sélectionnez un ticket")}</div>}
        </CardContent>
      </Card>
    </div>);

}