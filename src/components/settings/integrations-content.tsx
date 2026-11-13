"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Camera, CreditCard, Mail, MessageCircle, Send, Wallet } from "lucide-react";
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

function ChannelRow({
  icon: Icon,
  name,
  status,
  onOpen,
}: {
  icon: typeof Mail;
  name: string;
  status: IntegrationStatus | undefined;
  onOpen?: () => void;
}) {
  const t = useTranslations("pages.settingsIntegrations");
  const connected = status?.connected ?? false;
  const soon = status?.comingSoon ?? false;
  // Stored but refused by the provider (e.g. Google revoked the token): never show it as active.
  const reconnect = connected && (status?.needsReconnect ?? false);

  return (
    <div className="flex items-center gap-4 border-b border-border-subtle px-5 py-4 last:border-b-0">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-text-secondary">
        <Icon className="size-[18px]" />
      </div>
      <p className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">{name}</p>
      <span
        className={`flex items-center gap-2 text-sm ${reconnect ? "text-warning" : "text-text-primary"}`}
        data-testid={`integration-status-${name.toLowerCase()}`}
      >
        <span
          className={`size-2 rounded-full ${reconnect ? "bg-warning" : connected ? "bg-success" : "bg-text-tertiary"}`}
          aria-hidden
        />
        {soon ? t("comingSoon") : reconnect ? t("needsReconnect") : connected ? t("active") : t("notConnected")}
      </span>
      {onOpen && !soon && (
        <Button type="button" variant={reconnect ? "default" : "outline"} size="sm" onClick={onOpen}>
          {reconnect ? t("reconnect") : connected ? t("manage") : t("connect")}
        </Button>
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
    <div className="max-w-4xl overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <ChannelRow icon={MessageCircle} name="WhatsApp Business" status={integrations.whatsapp} onOpen={() => onOpen("whatsapp")} />
      <ChannelRow icon={Send} name="Telegram" status={integrations.telegram} onOpen={() => onOpen("telegram")} />
      <ChannelRow icon={Camera} name="Instagram" status={undefined} onOpen={() => onOpen("instagram")} />
      <ChannelRow icon={Mail} name="Gmail" status={integrations.gmail} onOpen={() => onOpen("email")} />
      <ChannelRow icon={Send} name="Outlook" status={integrations.outlook} onOpen={() => onOpen("email")} />
      <ChannelRow icon={CreditCard} name="Stripe" status={integrations.stripe} />
      <ChannelRow icon={Wallet} name="PayPal" status={integrations.paypal} />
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
      <TabsList>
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
