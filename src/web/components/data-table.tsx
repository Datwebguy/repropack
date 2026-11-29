import { useEffect, useState, type ReactNode } from "react";
import { createSortedRowModel, rowSortingFeature, sortFn_alphanumeric, sortFn_basic, sortFn_datetime, tableFeatures, useTable, type SortingState } from "@tanstack/react-table";
import { cn } from "../lib/utils.js";
import { SortIcon } from "./domain.js";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, datetime: sortFn_datetime },
});

export interface Col<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Value used for sorting; omit to make the column unsortable. */
  sortValue?: (row: T) => string | number;
  className?: string;
  align?: "right";
}

/**
 * A data table on TanStack Table v9 (sorting) with keyboard navigation:
 * j/k or arrows move the selection, Enter opens the row.
 */
export function DataTable<T>({ data, columns, onOpen, rowKey, initialSort, label }: { data: T[]; columns: Col<T>[]; onOpen?: (row: T) => void; rowKey: (row: T) => string; initialSort?: SortingState; label: string }) {
  const [sorting, setSorting] = useState<SortingState>(initialSort ?? []);
  const [cursor, setCursor] = useState(-1);
  const table = useTable({
    features,
    data,
    getRowId: (r: T) => rowKey(r),
    state: { sorting },
    onSortingChange: setSorting as any,
    columns: columns.map((c) => ({
      id: c.id,
      header: c.header,
      accessorFn: (r: T) => (c.sortValue ? c.sortValue(r) : ""),
      enableSorting: !!c.sortValue,
      sortFn: "basic",
      cell: (ctx: any) => c.cell(ctx.row.original),
    })) as any,
  } as any);
  const rows = table.getRowModel().rows;
  useEffect(() => setCursor((c) => Math.min(c, rows.length - 1)), [rows.length]);
  return (
    <div
      className="overflow-x-auto focus:outline-none"
      tabIndex={0}
      aria-label={`${label}. Use j and k to move, Enter to open.`}
      onKeyDown={(e) => {
        if (e.key === "j" || e.key === "ArrowDown") {
          e.preventDefault();
          setCursor((c) => Math.min(c + 1, rows.length - 1));
        } else if (e.key === "k" || e.key === "ArrowUp") {
          e.preventDefault();
          setCursor((c) => Math.max(c - 1, 0));
        } else if (e.key === "Enter" && onOpen && rows[cursor]) onOpen(rows[cursor]!.original as T);
      }}
    >
      <table className="w-full border-collapse text-[13px]">
        <thead>
          {table.getHeaderGroups().map((g: any) => (
            <tr key={g.id} className="border-b">
              {g.headers.map((h: any, i: number) => {
                const c = columns[i]!;
                const dir = h.column.getIsSorted();
                return (
                  <th key={h.id} className={cn("h-9 whitespace-nowrap px-3 text-left text-xs font-medium text-muted-foreground", c.align === "right" && "text-right", c.className)} aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}>
                    {c.sortValue ? (
                      <button className={cn("inline-flex items-center gap-1 hover:text-foreground cursor-pointer", c.align === "right" && "flex-row-reverse")} onClick={h.column.getToggleSortingHandler()}>
                        {c.header}
                        <SortIcon dir={dir} />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.map((r: any, ri: number) => (
            <tr
              key={r.id}
              onClick={() => onOpen?.(r.original)}
              onMouseEnter={() => setCursor(ri)}
              className={cn("border-b last:border-0 transition-colors", onOpen && "cursor-pointer", ri === cursor ? "bg-muted" : "hover:bg-muted/60")}
            >
              {columns.map((c) => (
                <td key={c.id} className={cn("px-3 py-2 align-middle", c.align === "right" && "text-right tabular-nums", c.className)}>
                  {c.cell(r.original as T)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
