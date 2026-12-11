"use client";

import { useMemo } from "react";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { AlertCircle, Loader2, Search, Star, SlidersHorizontal } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { BusinessRowSkeleton } from "@/components/ui/skeleton";
import { FavoriteButton } from "@/components/ui/favorite-button";
import { Checkbox } from "@/components/ui/checkbox";
import type { BusinessDTO } from "@/lib/types";
import { LeadPhone } from "./lead-phone";
import { LeadWebsite } from "./lead-website";

export const statusVariant: Record<BusinessDTO["status"], "default" | "secondary" | "destructive" | "outline" | "success"> = {
  NEW: "secondary",
  CONTACTED: "default",
  QUALIFIED: "success",
  DISQUALIFIED: "destructive",
  CONVERTED: "success",
};

interface BusinessTableProps {
  data: BusinessDTO[];
  isLoading: boolean;
  isInitialLoad: boolean;
  error: string | null;
  onRowClick: (business: BusinessDTO) => void;
  sentinelRef: React.Ref<HTMLDivElement>;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  hasActiveFilters?: boolean;
}

export function BusinessTable({
  data: rawData,
  isLoading,
  isInitialLoad,
  error,
  onRowClick,
  sentinelRef,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  hasActiveFilters = false,
}: BusinessTableProps) {
  const data = useMemo(
    () => Array.from(new Map(rawData.map((business) => [business.id, business])).values()),
    [rawData]
  );

  const showEmail = data.some(business => Boolean(business.email?.trim()));
  const columns = useMemo<ColumnDef<BusinessDTO>[]>(() => {
    const base: ColumnDef<BusinessDTO>[] = [];

    if (selectionMode) {
      base.push({
        id: "select",
        header: "",
        cell: ({ row }) => (
          <Checkbox
            checked={selectedIds?.has(row.original.id) ?? false}
            onCheckedChange={() => onToggleSelect?.(row.original.id)}
            onClick={(event) => event.stopPropagation()}
          />
        ),
      });
    } else {
      base.push({
        id: "favorite",
        header: "",
        cell: ({ row }) => (
          <FavoriteButton businessId={row.original.id} initialFavorited={row.original.isFavorited} size="sm" />
        ),
      });
    }

    return [
      ...base,
      { accessorKey: "name", header: "Business" },
      {
        accessorKey: "phone",
        header: "Phone",
        cell: ({ row }) => <LeadPhone phone={row.original.phone} interactive={!selectionMode} />,
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => <Badge variant="outline" className="font-normal">{row.original.category}</Badge>,
      },
      {
        accessorKey: "city",
        header: "Location",
        cell: ({ row }) => `${row.original.city}${row.original.state ? `, ${row.original.state}` : ""}`,
      },
      {
        accessorKey: "rating",
        header: "Rating",
        cell: ({ row }) => row.original.rating ? (
          <span className="flex items-center gap-1 tabular-nums">
            <Star className="size-3.5 fill-current text-accent-violet" />
            {row.original.rating.toFixed(1)}
            <span className="text-muted-foreground">({row.original.reviewCount})</span>
          </span>
        ) : <span className="text-muted-foreground">—</span>,
      },
      {
        accessorKey: "website",
        header: "Website",
        cell: ({ row }) => <div className="min-w-[132px] max-w-[240px] whitespace-normal"><LeadWebsite website={row.original.website} interactive={!selectionMode} /></div>,
      },
      ...(showEmail ? [{
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => <span className={row.original.email?.trim() ? "" : "text-muted-foreground"}>{row.original.email?.trim() || "—"}</span>,
      } satisfies ColumnDef<BusinessDTO>] : []),
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <Badge variant={statusVariant[row.original.status]}>{row.original.status}</Badge>,
      },
    ];
  }, [selectionMode, selectedIds, onToggleSelect, showEmail]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (business) => business.id,
  });

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-background/95 backdrop-blur">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isInitialLoad && Array.from({ length: 8 }).map((_, index) => (
              <TableRow key={`skeleton-${index}`} className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="p-0"><BusinessRowSkeleton /></TableCell>
              </TableRow>
            ))}

            {!isInitialLoad && table.getRowModel().rows.map((row, index) => {
              const isSelected = selectedIds?.has(row.original.id) ?? false;
              return (
                <TableRow
                  key={row.id}
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      selectionMode ? onToggleSelect?.(row.original.id) : onRowClick(row.original);
                    }
                  }}
                  onClick={() => selectionMode ? onToggleSelect?.(row.original.id) : onRowClick(row.original)}
                  className={`lead-prospect-row animate-fade-in-up cursor-pointer transition-colors hover:bg-accent/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-cyan ${isSelected ? "bg-accent-violet/10" : ""}`}
                  style={{ animationDelay: `${(index % 20) * 25}ms` }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              );
            })}

            {!isInitialLoad && data.length === 0 && !isLoading && !error && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="h-48 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <div className="flex size-10 items-center justify-center rounded-full bg-accent">
                      {hasActiveFilters ? <SlidersHorizontal className="size-5" /> : <Search className="size-5" />}
                    </div>
                    <p className="text-sm">{hasActiveFilters ? "No leads match these filters." : "No businesses yet."}</p>
                    <p className="text-xs">{hasActiveFilters ? "Remove a filter or load more leads to expand your results." : "Run a search above to populate leads."}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <div ref={sentinelRef} className="h-8 w-full" />
        {isLoading && !isInitialLoad && (
          <p className="flex items-center justify-center gap-1.5 py-4 text-center text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> Loading more leads…
          </p>
        )}
        {error && (
          <p className="flex items-center justify-center gap-1.5 py-4 text-center text-xs text-destructive">
            <AlertCircle className="size-3.5" /> {error}
          </p>
        )}
      </div>
    </div>
  );
}
