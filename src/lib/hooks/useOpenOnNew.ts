"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * The top bar's "Create" menu opens a page with ?new=1: run `open` once (the page's own "create" form)
 * and drop the parameter so a reload or Back does not open it again.
 */
export function useOpenOnNew(open: () => void) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const wanted = params.get("new") === "1";

  useEffect(() => {
    if (!wanted) return;
    open();
    const rest = new URLSearchParams(params.toString());
    rest.delete("new");
    const q = rest.toString();
    router.replace(q ? `${pathname}?${q}` : pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per ?new=1
  }, [wanted]);
}
