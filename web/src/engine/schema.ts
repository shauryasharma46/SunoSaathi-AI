import { z } from "zod";
import { LANGUAGES } from "../i18n/types";
import { INTENTS, MAX_INPUT_LENGTH, type IntentResult } from "./types";

/**
 * Strict schema for any intent, from the rule engine or an LLM.
 * Unknown intents and unknown fields are rejected.
 */
export const IntentSchema = z
  .object({
    intent: z.enum(INTENTS),
    contact: z.string().trim().min(1).max(60).nullable(),
    message: z.string().trim().min(1).max(MAX_INPUT_LENGTH).nullable(),
    time: z.string().datetime({ offset: true }).nullable(),
    query: z.string().trim().min(1).max(120).nullable(),
    language: z.enum(LANGUAGES),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export type ValidationResult = { ok: true; value: IntentResult } | { ok: false; error: string };

export function validateIntent(input: unknown): ValidationResult {
  const parsed = IntentSchema.safeParse(input);
  if (parsed.success) return { ok: true, value: parsed.data };
  return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`).join("; ") };
}
