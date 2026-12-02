"use client";

import { useState } from "react";
import { Pagination } from "@/components/shared/pagination";
import { usePaginatedQuery } from "@/lib/hooks/usePaginatedQuery";
import { useGetContractsQuery } from "@/lib/api/contracts.api";
import { ContractsFilters } from "./contracts-filters";
import { ContractsTable } from "./contracts-table";
import { ContractFormSheet } from "./contract-form-sheet";
import type { ContractStatus } from "@/types/enums";

function ContractsListTab() {
  const { page, limit, setPage } = usePaginatedQuery();
  const [status, setStatus] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading, isFetching } = useGetContractsQuery({
    status: (status as ContractStatus) || undefined,
    page,
    limit,
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-4">
      <ContractsFilters status={status} onStatusChange={setStatus} onCreate={() => setSheetOpen(true)} />

      <ContractsTable contracts={data?.data ?? []} isLoading={isLoading || isFetching} />

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />

      <ContractFormSheet open={sheetOpen} onOpenChange={setSheetOpen} contract={null} />
    </div>
  );
}

/** Design G29a: just the contracts list; templates have their own page (/templates). */
export function ContractsContent() {
  return <ContractsListTab />;
}
