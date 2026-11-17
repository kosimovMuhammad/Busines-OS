"use client";

import type { ReactNode } from "react";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";

/** Renders its children only when the company plan includes AI (ai_features: Pro and Enterprise). */
export function AiOnly({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  return <>{useAiFeatureEnabled() ? children : fallback}</>;
}
