"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Camera, Mail, MessageCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetIntegrationsQuery } from "@/lib/api/company.api";
import { WhatsappAccountsPanel } from "@/components/whatsapp/whatsapp-accounts-panel";
import { TelegramAccountsPanel } from "@/components/telegram/telegram-accounts-panel";
import { TelegramChatLinksPanel } from "@/components/telegram/telegram-chat-links-panel";
import { InstagramAccountsPanel } from "@/components/instagram/instagram-accounts-panel";
import { InstagramConversationLinksPanel } from "@/components/instagram/instagram-conversation-links-panel";
import { EmailConnectionCards } from "@/components/email/email-connection-cards";
import type { IntegrationStatus } from "@/types/api";

/** Design I43a: one card per service - code, name, status pill, then the action. */
function ChannelCard({
  code,
  name,
  status,
  onOpen,
}: {
  code: string;
  name: string;
  status: IntegrationStatus | undefined;
  onOpen?: () => void;
}) {
  const t = useTranslations("pages.settingsIntegrations");
  const connected = status?.connected ?? false;
  const soon = status?.comingSoon ?? false;
  // Stored but refused by the provider (e.g. Google revoked the token): never show it as active.
  const reconnect = connected && (status?.needsReconnect ?? false);
  const pill = soon
    ? "bg-fill text-text-tertiary"
    : reconnect
      ? "bg-warning-bg text-warning"
      : connected
        ? "bg-success-bg text-success"
        : "bg-fill text-text-secondary";

  return (
    <div className={`flex flex-col gap-3 rounded-[10px] border bg-surface p-4 ${reconnect ? "border-warning/40" : "border-border-subtle"}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 min-w-7 items-center justify-center rounded-[5px] border border-border-strong bg-surface px-1 text-[10px] font-semibold text-text-secondary">
          {code}
        </span>
        <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text-primary">{name}</p>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${pill}`}
          data-testid={`integration-status-${name.toLowerCase()}`}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          {soon ? t("comingSoon") : reconnect ? t("needsReconnect") : connected ? t("active") : t("notConnected")}
        </span>
      </div>
      {onOpen && !soon && (
        <div>
          <Button type="button" variant={reconnect ? "default" : "outline"} size="sm" onClick={onOpen}>
            {reconnect ? t("reconnect") : connected ? t("manage") : t("connect")}
          </Button>
        </div>
      )}
    </div>
  );
}

function IntegrationsOverview({ onOpen }: { onOpen: (tab: string) => void }) {
  const { data: integrations, isLoading } = useGetIntegrationsQuery();

  if (isLoading || !integrations) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="grid max-w-4xl gap-3 md:grid-cols-2">
      <ChannelCard code="WA" name="WhatsApp Business" status={integrations.whatsapp} onOpen={() => onOpen("whatsapp")} />
      <ChannelCard code="TG" name="Telegram" status={integrations.telegram} onOpen={() => onOpen("telegram")} />
      <ChannelCard code="IG" name="Instagram" status={undefined} onOpen={() => onOpen("instagram")} />
      <ChannelCard code="@" name="Gmail" status={integrations.gmail} onOpen={() => onOpen("email")} />
      <ChannelCard code="@" name="Outlook" status={integrations.outlook} onOpen={() => onOpen("email")} />
      <ChannelCard code="$" name="Stripe" status={integrations.stripe} />
      <ChannelCard code="$" name="PayPal" status={integrations.paypal} />
    </div>
  );
}

export function IntegrationsContent() {
  const t = useTranslations("pages.settingsIntegrations");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Instagram's OAuth callback redirects to /instagram, which forwards its
  // query string here (?connected=...&username=...&error=...&message=...) -
  // jump straight to that tab instead of leaving the result buried under
  // Overview.
  // Gmail / Outlook OAuth callbacks come back with ?mailbox=gmail|outlook&mailboxStatus=connected|error[&mailboxError=...].
  const mailbox = searchParams.get("mailbox");
  const defaultTab = mailbox
    ? "email"
    : searchParams.has("connected") || searchParams.has("error")
      ? "instagram"
      : "overview";

  const [tab, setTab] = useState(defaultTab);

  // Say once how the mailbox connection went, then drop the query so a reload does not repeat it.
  const mailboxStatus = searchParams.get("mailboxStatus");
  const mailboxError = searchParams.get("mailboxError");
  useEffect(() => {
    if (!mailbox || !mailboxStatus) return;
    const name = mailbox === "outlook" ? "Outlook" : "Gmail";
    if (mailboxStatus === "connected") toast.success(t("mailbox.connected", { name }));
    else toast.error(t(mailboxError === "access_denied" ? "mailbox.denied" : "mailbox.failed", { name }));
    router.replace(pathname);
  }, [mailbox, mailboxStatus, mailboxError, pathname, router, t]);

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        setTab(String(value));
        if (searchParams.size > 0) router.replace(pathname);
      }}
    >
      <TabsList variant="line" className="w-full justify-start gap-4 border-b border-border-subtle">
        <TabsTrigger value="overview">{t("tabs.overview")}</TabsTrigger>
        <TabsTrigger value="whatsapp">
          <MessageCircle className="size-3.5" />
          {t("tabs.whatsapp")}
        </TabsTrigger>
        <TabsTrigger value="telegram">
          <Send className="size-3.5" />
          {t("tabs.telegram")}
        </TabsTrigger>
        <TabsTrigger value="instagram">
          <Camera className="size-3.5" />
          {t("tabs.instagram")}
        </TabsTrigger>
        <TabsTrigger value="email">
          <Mail className="size-3.5" />
          {t("tabs.email")}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="mt-4">
        <IntegrationsOverview onOpen={setTab} />
      </TabsContent>

      <TabsContent value="whatsapp" className="mt-4">
        <WhatsappAccountsPanel />
      </TabsContent>

      <TabsContent value="telegram" className="mt-4 space-y-6">
        <TelegramAccountsPanel />
        <TelegramChatLinksPanel />
      </TabsContent>

      <TabsContent value="instagram" className="mt-4 space-y-6">
        <InstagramAccountsPanel />
        <InstagramConversationLinksPanel />
      </TabsContent>

      <TabsContent value="email" className="mt-4">
        <EmailConnectionCards />
      </TabsContent>
    </Tabs>
  );
}
