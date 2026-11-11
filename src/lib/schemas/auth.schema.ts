import { z } from "zod";

type Messages = {
  required: string;
  invalidEmail: string;
  companyNameMin: string;
  nameMin: string;
  passwordMin: string;
  agreeToTerms: string;
  passwordMismatch: string;
  invalidPhone: string;
};

// Same rule as the API (RegisterRequestValidator / CompleteProfileRequest):
// digits, spaces, dashes, brackets and an optional leading +, 9–15 digits in total.
const PHONE_RE = /^\+?[0-9\s\-()]{9,20}$/;
const isPhone = (v: string) => {
  const digits = v.replace(/\D/g, "").length;
  return PHONE_RE.test(v) && digits >= 9 && digits <= 15;
};

export function createLoginUnifiedSchema(m: Pick<Messages, "invalidEmail" | "required">) {
  return z.object({
    email: z.email(m.invalidEmail),
    secret: z.string().min(1, m.required),
  });
}

export function createSetPasswordSchema(
  m: Pick<Messages, "passwordMin" | "passwordMismatch">
) {
  return z
    .object({
      newPassword: z.string().min(8, m.passwordMin),
      confirmPassword: z.string().min(1, m.passwordMin),
    })
    .refine((v) => v.newPassword === v.confirmPassword, {
      message: m.passwordMismatch,
      path: ["confirmPassword"],
    });
}

export function createChangePasswordSchema(
  m: Pick<Messages, "required" | "passwordMin" | "passwordMismatch">
) {
  return z
    .object({
      currentPassword: z.string().min(1, m.required),
      newPassword: z.string().min(8, m.passwordMin),
      confirmPassword: z.string().min(1, m.passwordMin),
    })
    .refine((v) => v.newPassword === v.confirmPassword, {
      message: m.passwordMismatch,
      path: ["confirmPassword"],
    });
}

export function createRegisterSchema(
  m: Pick<
    Messages,
    | "companyNameMin"
    | "nameMin"
    | "invalidEmail"
    | "passwordMin"
    | "required"
    | "agreeToTerms"
    | "invalidPhone"
  >
) {
  // No role field: whoever registers the company becomes its Owner and invites the
  // rest of the team with their roles from inside the app.
  return z.object({
    companyName: z.string().min(2, m.companyNameMin),
    name: z.string().min(2, m.nameMin),
    email: z.email(m.invalidEmail),
    phone: z.string().trim().min(1, m.required).refine(isPhone, m.invalidPhone),
    password: z.string().min(8, m.passwordMin),
    agreeToTerms: z.boolean().refine((v) => v === true, m.agreeToTerms),
  });
}

export function createVerifyCodeSchema(m: Pick<Messages, "required">) {
  return z.object({
    code: z.string().regex(/^\d{6}$/, m.required),
  });
}

export function createEmailChangeSchema(m: Pick<Messages, "invalidEmail">) {
  return z.object({
    newEmail: z.email(m.invalidEmail),
  });
}

export type LoginUnifiedFormValues = z.infer<ReturnType<typeof createLoginUnifiedSchema>>;
export type SetPasswordFormValues = z.infer<ReturnType<typeof createSetPasswordSchema>>;
export type ChangePasswordFormValues = z.infer<ReturnType<typeof createChangePasswordSchema>>;
export type RegisterFormValues = z.infer<ReturnType<typeof createRegisterSchema>>;
export type VerifyCodeFormValues = z.infer<ReturnType<typeof createVerifyCodeSchema>>;
export type EmailChangeFormValues = z.infer<ReturnType<typeof createEmailChangeSchema>>;
