import type { WhatsAppTemplateDto, WhatsAppTemplateRef } from "./types";

const MEDIA_HEADERS = new Set(["IMAGE", "VIDEO", "DOCUMENT"]);

/** An IMAGE / VIDEO / DOCUMENT header needs a public https URL when sending. */
export function needsHeaderMedia(tpl: Pick<WhatsAppTemplateDto, "headerFormat">): boolean {
  return !!tpl.headerFormat && MEDIA_HEADERS.has(tpl.headerFormat.toUpperCase());
}

/** True when sending needs more than `{ name, languageCode }`. */
export function templateNeedsInput(tpl: WhatsAppTemplateDto): boolean {
  return tpl.variables.length > 0 || tpl.headerVariables.length > 0 || needsHeaderMedia(tpl);
}

/** Replaces `{{1}}` / `{{first_name}}` placeholders with the values (by order of `names`). */
export function renderTemplateText(text: string, names: string[], values: string[]): string {
  return text.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (whole, key: string) => {
    const idx = names.indexOf(key);
    if (idx < 0) return whole;
    const v = values[idx]?.trim();
    return v ? v : whole;
  });
}

export function renderTemplateBody(tpl: WhatsAppTemplateDto, values: string[]): string {
  return renderTemplateText(tpl.bodyText, tpl.variables, values);
}

export type TemplateInput = { variables: string[]; headerVariables: string[]; headerMediaUrl: string };

export function emptyTemplateInput(tpl: WhatsAppTemplateDto): TemplateInput {
  return {
    variables: tpl.variables.map(() => ""),
    headerVariables: tpl.headerVariables.map(() => ""),
    headerMediaUrl: "",
  };
}

export function isTemplateInputComplete(tpl: WhatsAppTemplateDto, input: TemplateInput): boolean {
  if (input.variables.some((v) => !v.trim())) return false;
  if (input.headerVariables.some((v) => !v.trim())) return false;
  if (needsHeaderMedia(tpl) && !/^https:\/\/\S+$/i.test(input.headerMediaUrl.trim())) return false;
  return true;
}

/** Body of POST /conversations/{id}/messages { whatsAppTemplate }. Plain templates stay `{ name, languageCode }`. */
export function buildTemplateRef(tpl: WhatsAppTemplateDto, input?: TemplateInput): WhatsAppTemplateRef {
  const ref: WhatsAppTemplateRef = { name: tpl.name, languageCode: tpl.languageCode };
  if (!input || !templateNeedsInput(tpl)) return ref;
  if (tpl.variables.length) ref.variables = input.variables.map((v) => v.trim());
  if (tpl.headerVariables.length) ref.headerVariables = input.headerVariables.map((v) => v.trim());
  if (needsHeaderMedia(tpl)) ref.headerMediaUrl = input.headerMediaUrl.trim();
  return ref;
}
