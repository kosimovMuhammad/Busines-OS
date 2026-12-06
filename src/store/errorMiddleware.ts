import { isRejectedWithValue, type Middleware } from "@reduxjs/toolkit";
import { toast } from "sonner";
import {
  aiPlanRequiredMessage,
  aiUnavailableMessage,
  integrationUnavailableMessage,
  isRecordModified,
  messageForStatus,
  recordModifiedMessage,
} from "@/lib/errorMessages";

// auth.api.ts endpoints already show their own inline error messages
// (e.g. "invalid credentials" on the login form) - don't double-toast them.
// 401 is also excluded: it's either a silent background refresh attempt
// (bootstrap/reauth) or already followed by a redirect to /login, neither
// of which needs a toast. presignUpload also shows its own calm
// "storage isn't set up yet" toast when S3 isn't configured (verified: a
// real 500 in this environment), rather than the generic error banner.
// presignProfileMedia (avatar/cover upload) follows the same pattern.
// sendWhatsappMessage/sendEmail are silenced here because the send panels
// show their own inline guidance banner for the verified 400 (no phone/
// no account connected) and 502 (provider rejected the send) responses.
// sendPlatformWhatsAppText/sendPlatformWhatsAppTemplate follow the same
// pattern: the platform-admin panel shows its own inline banner for the
// verified 403 (not a platform admin), 422 (validation), and 502 (Meta
// rejected the send) responses.
const SILENT_ENDPOINTS = new Set([
  "login",
  "register",
  "refresh",
  "logout",
  // these forms show their own error for a wrong password / code
  "forgotPassword",
  "resetPassword",
  "changePassword",
  "deleteCompany",
  "presignUpload",
  "presignProfileMedia",
  "sendWhatsappMessage",
  "getWhatsappSignupConfig",
  "completeWhatsappSignup",
  "reportWhatsappSignupEvent",
  "traceWhatsappSignupStep",
  "retryWhatsappAccount",
  "sendEmail",
  "sendInstagramMessage",
  "sendPlatformWhatsAppText",
  "sendPlatformWhatsAppTemplate",
  // Chat actions toast their own translated, code-specific errors.
  "sendMessage",
  "editMessage",
  "deleteMessage",
  "bulkDeleteMessages",
  "pinMessage",
  "unpinMessage",
  "forwardMessages",
  "addReaction",
  "removeReaction",
  "reportMessage",
  "presignMessageAttachment",
  "confirmMessageAttachment",
  "suggestReply",
  "markConversationRead",
  "getChannelCapabilities",
  "getStickerPacks",
  "getPinnedMessages",
  // Round 2: each of these shows its own inline / translated state instead of the generic toast.
  "getIceServers", // calls fall back to public STUN when the API refuses the TURN credentials
  "getWhatsappTemplates",
  "searchGifs",
  "trendingGifs",
  "getMessageWindow",
  "searchConversationMessages",
  "getConversationPresence",
  "getUsersPresence",
  "linkConversationContact",
  "createConversationContact",
]);

// TZ §11 degraded-mode UX: these AI actions are gated behind a backend API
// key that isn't provisioned in every environment. Show the calm "AI
// features are being activated" message instead of a scary generic error
// - extend this set as more AI endpoints (F8) come online.
const AI_DEGRADED_ENDPOINTS = new Set(["summarize"]);

// Every ai.api.ts endpoint - all of /ai/* 403s when the company plan lacks
// ai_features. The AI UI proactively hides itself behind useAiFeatureEnabled
// (nav item, /ai page, AiSummaryBadge, composer stub), so a 403 reaching here
// means either a race (plan just changed in another tab) or stale client
// cache - show the specific "requires Pro plan" message rather than the
// generic "you don't have permission" one, since the real cause here is the
// company's plan, not the user's role/permissions.
const AI_PLAN_GATED_ENDPOINTS = new Set([
  "summarize",
  "aiQuery",
  "draftEmail",
  "generateQuotation",
  "getAiForecast",
  "sendAssistantMessage",
]);

// Same idea for third-party integrations whose credentials aren't
// configured in every environment - verified real 500 "MICROSOFT_CLIENT_ID/
// SECRET not configured" from GET /email/connect/outlook.
const INTEGRATION_DEGRADED_ENDPOINTS = new Set(["connectOutlook"]);

// Statuses an endpoint handles itself: 403 on the Instagram reads means the
// company hasn't enabled the module (the panel shows an "enable module"
// state instead), and 404 on disconnect means it was already disconnected.
const SILENT_STATUSES: Record<string, (number | string)[]> = {
  getInstagramAccounts: [403],
  getInstagramConversationLinks: [403],
  disconnectInstagramAccount: [404],
  // An API build from before these endpoints: the page falls back / shows an empty list itself.
  getWorkflowsOverview: [404, 405],
  getAssistantConversations: [404, 405],
  getAiQueryHistory: [404, 405],
  getDashboardHome: [404, 405],
  // The dashboard explains why a reminder could not be sent (no e-mail/phone/channel).
  remindInvoice: [422],
};

export const errorToastMiddleware: Middleware = () => (next) => (action) => {
  if (isRejectedWithValue(action)) {
    const endpointName = (action as { meta?: { arg?: { endpointName?: string } } })
      .meta?.arg?.endpointName;
    const status = (action.payload as { status?: number | string })?.status;

    if (isRecordModified(action.payload)) {
      toast.error(recordModifiedMessage());
    } else if (endpointName && status === 403 && AI_PLAN_GATED_ENDPOINTS.has(endpointName)) {
      toast.error(aiPlanRequiredMessage());
    } else if (endpointName && AI_DEGRADED_ENDPOINTS.has(endpointName)) {
      toast.info(aiUnavailableMessage());
    } else if (endpointName && INTEGRATION_DEGRADED_ENDPOINTS.has(endpointName)) {
      toast.info(integrationUnavailableMessage());
    } else if (
      !(endpointName && SILENT_ENDPOINTS.has(endpointName)) &&
      !(endpointName && status !== undefined && SILENT_STATUSES[endpointName]?.includes(status)) &&
      status !== 401
    ) {
      toast.error(messageForStatus(status));
    }
  }

  return next(action);
};
