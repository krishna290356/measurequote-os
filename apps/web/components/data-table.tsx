"use client";

import type { ReactNode } from "react";

import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type DataTableColumn<T> = {
  header: string;
  accessor?: keyof T;
  cell?: (row: T) => ReactNode;
  className?: string;
};

type DataTableProps<T> = {
  columns: DataTableColumn<T>[];
  data: T[];
  getRowKey: (row: T) => string;
};

export function DataTable<T>({ columns, data, getRowKey }: DataTableProps<T>) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {data.map((row) => (
          <Card key={getRowKey(row)} className="overflow-hidden border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-4 p-4">
              {columns.map((column, index) => {
                const value = column.cell
                  ? column.cell(row)
                  : column.accessor
                    ? String(row[column.accessor] ?? "")
                    : null;
                const isActionsColumn = column.header.toLowerCase() === "actions";

                return (
                  <div
                    key={column.header || `column-${index}`}
                    className={cn(
                      "min-w-0",
                      index > 0 && "border-t border-slate-100 pt-3",
                      isActionsColumn && "[&>div]:justify-start",
                    )}
                  >
                    {column.header ? (
                      <p className="mb-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-400">
                        {column.header}
                      </p>
                    ) : null}
                    <div className="min-w-0 break-words text-sm text-slate-700">{value}</div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="hidden overflow-hidden md:block">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.header} className={column.className}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((row) => (
              <TableRow key={getRowKey(row)}>
                {columns.map((column) => (
                  <TableCell key={column.header} className={cn("align-top", column.className)}>
                    {column.cell
                      ? column.cell(row)
                      : column.accessor
                        ? String(row[column.accessor] ?? "")
                        : null}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
    </>
  );
}
