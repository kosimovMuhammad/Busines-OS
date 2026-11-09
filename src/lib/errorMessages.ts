type ErrorMessages = {
  generic: string;
  conflict: string;
  recordModified: string;
  forbidden: string;
  rateLimited: string;
  aiUnavailable: string;
  aiPlanRequired: string;
  integrationUnavailable: string;
};

let current: ErrorMessages = {
  generic: "Something went wrong. Please try again.",
  conflict: "That already exists.",
  recordModified: "This was changed by someone else, so your changes were not saved. Reopen it to see the latest version.",
  forbidden: "You don't have permission to do that.",
  rateLimited: "Too many requests. Please wait a moment and try again.",
  aiUnavailable: "AI features are being activated.",
  aiPlanRequired: "AI features require a Pro plan.",
  integrationUnavailable: "This integration isn't set up yet. Try again later.",
};

export function setErrorMessages(messages: ErrorMessages) {
  current = messages;
}

export function messageForStatus(status: number | string | undefined): string {
  if (status === 403) return current.forbidden;
  if (status === 409) return current.conflict;
  if (status === 429) return current.rateLimited;
  return current.generic;
}

export function aiUnavailableMessage(): string {
  return current.aiUnavailable;
}

export function aiPlanRequiredMessage(): string {
  return current.aiPlanRequired;
}

export function integrationUnavailableMessage(): string {
  return current.integrationUnavailable;
}

// 409 { message: { code: "record_modified" } }: another user saved the same Deal / Contact / Invoice first.
export function recordModifiedMessage(): string {
  return current.recordModified;
}

export function isRecordModified(error: unknown): boolean {
  const e = error as { status?: unknown; data?: { message?: { code?: unknown } } } | null | undefined;
  return e?.status === 409 && e.data?.message?.code === "record_modified";
}
