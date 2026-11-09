import { useAppSelector } from "@/store/hooks";

// GET /tasks/export streams a file; fetched with the bearer token and saved via a temporary link,
// mirroring useInvoicePdfDownload.
export function useTasksExport() {
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  return async () => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/tasks/export`, {
      credentials: "include",
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const disposition = res.headers.get("content-disposition") ?? "";
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = match ? decodeURIComponent(match[1]) : "tasks.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
}
