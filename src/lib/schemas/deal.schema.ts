import { z } from "zod";

type Messages = {
  required: string;
  invalidAmount: string;
};

export function createDealSchema(m: Messages) {
  return z.object({
    title: z.string().min(1, m.required),
    contactId: z.string().min(1, m.required),
    value: z
      .string()
      .refine((v) => !v || Number(v) >= 0, m.invalidAmount)
      .optional(),
    currency: z.string().optional(),
    // Pipeline stage id (not the legacy DealStage enum).
    stage: z.string().optional(),
    pipelineId: z.string().optional(),
    lostReason: z.string().max(500).optional(),
    probability: z.string().optional(),
    expectedCloseDate: z.string().optional(),
    ownerId: z.string().optional(),
  });
}

export type DealFormValues = z.infer<ReturnType<typeof createDealSchema>>;
