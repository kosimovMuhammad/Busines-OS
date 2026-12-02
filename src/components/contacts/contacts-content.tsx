"use client";

import { useOpenOnNew } from "@/lib/hooks/useOpenOnNew";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Download, Loader2, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  useArchiveContactMutation,
  useBulkDeleteContactsMutation,
  useGetContactsQuery,
  useImportContactsMutation,
  useRestoreContactMutation,
} from "@/lib/api/contacts.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { usePaginatedQuery } from "@/lib/hooks/usePaginatedQuery";
import { useAppSelector } from "@/store/hooks";
import { Pagination } from "@/components/shared/pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { ContactsFilters } from "./contacts-filters";
import { ContactsTable, type SortDir } from "./contacts-table";
import { ContactsBulkBar } from "./contacts-bulk-bar";
import { ContactCardGrid } from "./contact-card-grid";
import { cn } from "@/lib/utils";
import { ContactFormSheet } from "./contact-form-sheet";
import { ContactQuickView } from "./contact-quick-view";
import { DeleteContactDialog } from "./delete-contact-dialog";
import type { Contact } from "@/types/api";
import { PageHeader } from "@/components/layout/page-header";
import { ContactsViewOptions } from "./contacts-view-options";
import { Link } from "@/i18n/navigation";

const EMPTY_SET: Set<string> = new Set();

function useUrlParam(name: string) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const value = searchParams.get(name) ?? "";

  const setValue = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set(name, next);
    else params.delete(name);
    params.delete("page");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return [value, setValue] as const;
}

type ContactsView = "table" | "cards";
const VIEW_STORAGE_KEY = "contacts:view";
const VIEW_EVENT = "contacts:view-change";

function subscribeView(cb: () => void) {
  window.addEventListener(VIEW_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(VIEW_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function readStoredView(): ContactsView {
  try {
    const v = window.localStorage.getItem(VIEW_STORAGE_KEY);
    return v === "cards" ? "cards" : "table";
  } catch {
    return "table";
  }
}

// ?view= wins; otherwise the last choice from localStorage. Storage is read after mount so SSR and the
// first client render agree (no hydration mismatch).
function useViewParam() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const param = searchParams.get("view");
  const stored = useSyncExternalStore(
    subscribeView,
    readStoredView,
    () => "table" as ContactsView,
  );

  const view: ContactsView =
    param === "table" || param === "cards" ? param : stored;

  const setView = (next: string) => {
    if (next !== "table" && next !== "cards") return;
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, next);
      window.dispatchEvent(new Event(VIEW_EVENT));
    } catch {
      // storage unavailable
    }
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return [view, setView] as const;
}

export function ContactsContent() {
  const t = useTranslations("pages.contacts");
  const router = useRouter();
  const pathname = usePathname();
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const { page, limit, setPage } = usePaginatedQuery();
  const [search, setSearch] = useUrlParam("search");
  const [tag, setTag] = useUrlParam("tag");
  const [ownerId, setOwnerId] = useUrlParam("ownerId");
  const [branchId, setBranchId] = useUrlParam("branchId");
  const [tabParam, setTabParam] = useUrlParam("tab");
  const tab: "all" | "mine" | "archive" =
    tabParam === "mine" || tabParam === "archive" ? tabParam : "all";
  const userId = useAppSelector((s) => s.auth.user?.id);
  const [view, setViewState] = useViewParam();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importContacts] = useImportContactsMutation();
  const [archiveContact] = useArchiveContactMutation();
  const [restoreContact] = useRestoreContactMutation();

  const [searchInput, setSearchInput] = useState(search);
  const [tagInput, setTagInput] = useState(tag);
  const debouncedSearch = useDebounce(searchInput, 300);
  const debouncedTag = useDebounce(tagInput, 300);

  useEffect(() => {
    if (debouncedSearch !== search) setSearch(debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    if (debouncedTag !== tag) setTag(debouncedTag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTag]);

  const { data, isLoading, isFetching } = useGetContactsQuery({
    search: search || undefined,
    tag: tag || undefined,
    ownerId: (tab === "mine" ? userId : ownerId) || undefined,
    branchId: branchId || undefined,
    includeArchived: tab === "archive" ? true : undefined,
    page,
    limit,
  });

  const [formOpen, setFormOpen] = useState(false);
  useOpenOnNew(() => setFormOpen(true));
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);
  const [quickViewId, setQuickViewId] = useState<string | null>(null);

  const queryKey = `${search}|${tag}|${ownerId}|${branchId}|${tab}|${page}`;
  const [selection, setSelection] = useState<{ key: string; ids: Set<string> }>(
    {
      key: queryKey,
      ids: new Set(),
    },
  );
  // Selection belongs to the page/filters it was made on; a different query starts empty.
  const selectedIds = selection.key === queryKey ? selection.ids : EMPTY_SET;
  const setSelectedIds = (ids: Set<string>) =>
    setSelection({ key: queryKey, ids });
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleteWord, setDeleteWord] = useState("");
  const [bulkDelete, { isLoading: isBulkDeleting }] =
    useBulkDeleteContactsMutation();

  // The archive tab asks for archived rows too and keeps only those.
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const contacts = (data?.data ?? [])
    .filter((c) => (tab === "archive" ? c.isArchived : !c.isArchived))
    .sort((a, b) => {
      const name = (c: Contact) =>
        [c.firstName, c.lastName].filter(Boolean).join(" ");
      const r = name(a).localeCompare(name(b));
      return sortDir === "asc" ? r : -r;
    });
  const total = data?.total ?? 0;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const showSkeleton = isLoading || (isFetching && !data);
  const hasFilters = !!(
    search ||
    tag ||
    (tab !== "mine" && ownerId) ||
    branchId
  );

  const toggle = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const toggleAll = (checked: boolean) =>
    setSelectedIds(checked ? new Set(contacts.map((c) => c.id)) : new Set());

  const reset = () => {
    setSearchInput("");
    setTagInput("");
    router.push(pathname, { scroll: false });
  };

  const handleExport = async () => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/contacts/export`,
        {
          headers: accessToken
            ? { Authorization: `Bearer ${accessToken}` }
            : undefined,
        },
      );
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `contacts-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t("exportFailed"));
    }
  };

  const handleImport = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await importContacts(form).unwrap();
      toast.success(
        t("importDone", {
          imported: res.importedCount,
          skipped: res.skippedCount,
        }),
      );
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const confirmBulkDelete = async () => {
    try {
      await bulkDelete(Array.from(selectedIds)).unwrap();
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      setDeleteWord("");
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  // design D13c: the safer way out first - archive the selected contacts instead of deleting them
  const archiveSelected = async () => {
    await Promise.allSettled(Array.from(selectedIds).map((id) => archiveContact(id)));
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    setDeleteWord("");
  };
  const word = t("bulkDeleteWord");

  return (
    <div className="space-y-3">
      <PageHeader
        title={t("title")}
        actions={
          <>
            <div className="flex flex-wrap items-center gap-2">
              <PermissionGuard module="contacts" action="create">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.xlsx"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImport(file);
                    e.target.value = "";
                  }}
                />
                <Link href="/contacts/import" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Upload className="size-3.5" />
                  {t("import")}
                </Link>
              </PermissionGuard>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExport}
              >
                <Download className="size-3.5" />
                {t("export")}
              </Button>
              <PermissionGuard module="contacts" action="create">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditingContact(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="size-3.5" />
                  {t("createContact")}
                </Button>
              </PermissionGuard>
            </div>
          </>
        }
      />

      <div className="flex gap-1 overflow-x-auto">
        {(["all", "mine", "archive"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTabParam(id === "all" ? "" : id)}
            className={cn(
              "h-7 shrink-0 rounded-md px-2.5 text-[13px] transition-colors",
              tab === id
                ? "bg-selected font-medium text-selected-ink"
                : "text-text-secondary hover:bg-fill hover:text-text-primary",
            )}
          >
            {t(`tabs.${id}`)}
            {tab === id && !showSkeleton && (
              <span className="ml-1 tabular-nums">
                · {id === "archive" ? contacts.length : total}
              </span>
            )}
          </button>
        ))}
      </div>

      <ContactsFilters
        search={searchInput}
        onSearchChange={setSearchInput}
        tag={tagInput}
        onTagChange={setTagInput}
        ownerId={tab === "mine" ? "" : ownerId}
        onOwnerIdChange={setOwnerId}
        branchId={branchId}
        onBranchIdChange={setBranchId}
        hasFilters={hasFilters}
        onReset={reset}
        view={view}
        onView={setViewState}
        extra={view === "cards" ? null : <ContactsViewOptions />}
      />

      {view === "cards" ? (
        <ContactCardGrid
          contacts={contacts}
          isLoading={showSkeleton}
          skeletonCount={limit}
          selectedIds={selectedIds}
          onToggle={toggle}
          onOpen={(contact) => setQuickViewId(contact.id)}
          onEdit={(contact) => {
            setEditingContact(contact);
            setFormOpen(true);
          }}
          onDelete={setDeletingContact}
          onArchive={(contact) => void archiveContact(contact.id)}
          onRestore={(contact) => void restoreContact(contact.id)}
        />
      ) : (
        <ContactsTable
          contacts={contacts}
          isLoading={showSkeleton}
          selectedIds={selectedIds}
          sortDir={sortDir}
          onSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
          onToggle={toggle}
          onToggleAll={toggleAll}
          onOpen={(contact) => setQuickViewId(contact.id)}
          onEdit={(contact) => {
            setEditingContact(contact);
            setFormOpen(true);
          }}
          onDelete={setDeletingContact}
          onArchive={(contact) => void archiveContact(contact.id)}
          onRestore={(contact) => void restoreContact(contact.id)}
        />
      )}

      {selectedIds.size > 0 && (
        <PermissionGuard module="contacts" action="update">
          <ContactsBulkBar
            selected={contacts.filter((c) => selectedIds.has(c.id))}
            onDelete={() => setBulkDeleteOpen(true)}
            onClear={() => setSelectedIds(new Set())}
          />
        </PermissionGuard>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {showSkeleton ? (
          <Skeleton className="h-4 w-40" />
        ) : totalPages <= 1 ? (
          <span />
        ) : (
          <p className="text-sm text-text-tertiary tabular-nums">
            {t("shown", { from, to, total })}
          </p>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      <ContactQuickView
        contactId={quickViewId}
        onClose={() => setQuickViewId(null)}
      />

      <ContactFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        contact={editingContact}
        onOpenContact={setQuickViewId}
      />

      <DeleteContactDialog
        contact={deletingContact}
        onOpenChange={(open) => !open && setDeletingContact(null)}
      />

      <Dialog
        open={bulkDeleteOpen}
        onOpenChange={(o) => {
          setBulkDeleteOpen(o);
          if (!o) setDeleteWord("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("bulkDeleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("bulkDeleteDescription", { count: selectedIds.size })}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-warning/30 bg-warning-bg px-3 py-2 text-[12px] text-warning">{t("bulkDeleteArchiveHint")}</p>
          <label className="block space-y-1.5">
            <span className="text-[12px] text-text-secondary">{t("bulkDeleteType", { word })}</span>
            <input
              value={deleteWord}
              onChange={(e) => setDeleteWord(e.target.value)}
              autoComplete="off"
              className="h-9 w-full rounded-md border border-border-strong bg-surface px-3 text-[13px] text-text-primary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={archiveSelected} disabled={isBulkDeleting}>
              {t("bulk.archive")}
            </Button>
            <Button
              variant="destructive"
              onClick={confirmBulkDelete}
              disabled={isBulkDeleting || deleteWord.trim().toLowerCase() !== word.toLowerCase()}
            >
              {isBulkDeleting && <Loader2 className="size-4 animate-spin" />}
              {t("bulkDeleteForever")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
