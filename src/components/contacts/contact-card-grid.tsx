"use client";

import { useTranslations } from "next-intl";
import { User as UserIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ContactCard } from "./contact-card";
import { ContactCardSkeleton } from "./contact-card-skeleton";
import type { Contact } from "@/types/api";

export function ContactCardGrid({
  contacts,
  isLoading,
  skeletonCount,
  selectedIds,
  onToggle,
  onOpen,
  onEdit,
  onDelete,
  onArchive,
  onRestore,
}: {
  contacts: Contact[];
  isLoading: boolean;
  skeletonCount: number;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onOpen: (contact: Contact) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
  onArchive: (contact: Contact) => void;
  onRestore: (contact: Contact) => void;
}) {
  const t = useTranslations("pages.contacts");

  if (!isLoading && contacts.length === 0) {
    return <EmptyState icon={UserIcon} title={t("empty")} />;
  }

  return (
    <TooltipProvider delay={400}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {isLoading
          ? Array.from({ length: skeletonCount }).map((_, i) => <ContactCardSkeleton key={i} />)
          : contacts.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                selected={selectedIds.has(contact.id)}
                anySelected={selectedIds.size > 0}
                onToggle={onToggle}
                onOpen={onOpen}
                onEdit={onEdit}
                onDelete={onDelete}
                onArchive={onArchive}
                onRestore={onRestore}
              />
            ))}
      </div>
    </TooltipProvider>
  );
}
