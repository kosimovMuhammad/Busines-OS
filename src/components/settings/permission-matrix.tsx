"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { Permission } from "@/types/api";

const COLUMNS = ["view", "create", "edit", "delete", "export"] as const;
type Column = (typeof COLUMNS)[number];

const SYNONYMS: Record<string, Column> = {
  view: "view", read: "view", list: "view", get: "view",
  create: "create", add: "create", new: "create",
  edit: "edit", update: "edit", manage: "edit", write: "edit",
  delete: "delete", remove: "delete",
  export: "export", download: "export",
};

function actionOf(key: string): Column | null {
  const tokens = key.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const hit = SYNONYMS[tokens[i]];
    if (hit) return hit;
  }
  return null;
}

export function PermissionMatrix({
  permissions,
  selectedIds,
  readOnly,
  onToggle,
}: {
  permissions: Permission[];
  selectedIds: Set<string>;
  readOnly: boolean;
  onToggle: (permissionId: string, checked: boolean) => void;
}) {
  const t = useTranslations("pages.settingsRoles");
  const tm = useTranslations("pages.settingsRoles.modules");

  const { rows, other } = useMemo(() => {
    const rowMap = new Map<string, Partial<Record<Column, Permission>>>();
    const other = new Map<string, Permission[]>();
    for (const p of permissions) {
      const action = actionOf(p.key);
      const row = rowMap.get(p.module) ?? {};
      if (action && !row[action]) {
        row[action] = p;
        rowMap.set(p.module, row);
      } else {
        rowMap.set(p.module, row);
        other.set(p.module, [...(other.get(p.module) ?? []), p]);
      }
    }
    return {
      rows: Array.from(rowMap.entries()).sort(([a], [b]) => a.localeCompare(b)),
      other: Array.from(other.entries()).sort(([a], [b]) => a.localeCompare(b)),
    };
  }, [permissions]);

  // API module keys ("contacts", "purchaseorders") shown in the user's language; unknown keys stay as they are
  const moduleLabel = (m: string) => (tm.has(m.toLowerCase()) ? tm(m.toLowerCase()) : m);

  return (
    <div className="space-y-5">
      <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
        <table className="w-full min-w-[34rem] text-[13px]">
          <thead>
            <tr className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
              <th className="h-9 px-3 font-medium">{t("matrix.module")}</th>
              {COLUMNS.map((c) => (
                <th key={c} className="h-9 px-3 text-center font-medium">
                  {t(`matrix.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([module, cells]) => (
              <tr key={module} className="border-b border-border-soft last:border-b-0 hover:bg-fill">
                <td className="h-9 px-3 text-text-primary">{moduleLabel(module)}</td>
                {COLUMNS.map((c) => {
                  const p = cells[c];
                  return (
                    <td key={c} className="px-3 text-center">
                      {p ? (
                        <Checkbox
                          checked={selectedIds.has(p.id)}
                          disabled={readOnly}
                          aria-label={`${module} — ${t(`matrix.${c}`)}`}
                          onCheckedChange={(checked) => onToggle(p.id, checked === true)}
                        />
                      ) : (
                        <span className="text-text-tertiary">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {other.map(([module, list]) => (
        <div key={module} className="space-y-2">
          <p className="text-[12px] font-medium text-text-secondary">{moduleLabel(module)}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {list.map((permission) => (
              <label
                key={permission.id}
                className={cn(
                  "flex items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm text-text-secondary",
                  !readOnly && "cursor-pointer hover:bg-surface-elevated"
                )}
              >
                <Checkbox
                  checked={selectedIds.has(permission.id)}
                  disabled={readOnly}
                  onCheckedChange={(checked) => onToggle(permission.id, checked === true)}
                />
                {permission.description}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
