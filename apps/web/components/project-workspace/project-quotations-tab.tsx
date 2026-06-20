import Link from "next/link";

import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { LoadingState } from "@/components/loading-state";
import { SummaryCard } from "@/components/project-workspace/project-workspace-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Quotation, QuotationLine, QuotationWithLines } from "@/lib/quotation-api";
import { formatMoney, formatQuantity } from "@/lib/quotation-management";

export function ProjectQuotationsTab({
  quotations,
  quotationDetail,
  columns,
  isLoadingDetails,
  onGenerate,
  onGeneratePdf,
  onOpenPdf,
}: {
  quotations: Quotation[];
  quotationDetail: QuotationWithLines | null;
  columns: DataTableColumn<Quotation>[];
  isLoadingDetails: boolean;
  onGenerate: () => void;
  onGeneratePdf: () => void;
  onOpenPdf: () => void;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Quotations</CardTitle>
            <CardDescription>Generate versions, inspect line items, and manage PDFs for this project.</CardDescription>
          </div>
          <Button onClick={onGenerate}>Generate Quotation</Button>
        </CardContent>
      </Card>
      {quotations.length === 0 ? (
        <EmptyState title="No quotations yet" description="Generate a quotation from current BOQ items." action="Generate quotation" onAction={onGenerate} />
      ) : (
        <DataTable columns={columns} data={quotations} getRowKey={(quotation) => quotation.id} />
      )}
      {isLoadingDetails ? <LoadingState label="Loading quotation detail..." /> : null}
      {quotationDetail ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle>{quotationDetail.quotation_number}</CardTitle>
              <CardDescription>Version {quotationDetail.version} - Total {formatMoney(quotationDetail.total)}</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" asChild><Link href={`/quotations/${quotationDetail.id}`}>View</Link></Button>
              <Button variant="outline" onClick={onGeneratePdf}>Generate PDF</Button>
              <Button disabled={!quotationDetail.pdf_url} onClick={onOpenPdf}>Preview / Download</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-4">
              <SummaryCard label="Subtotal" value={formatMoney(quotationDetail.subtotal)} hint="Before discount" />
              <SummaryCard label="Discount" value={formatMoney(quotationDetail.discount_amount)} hint="Header discount" />
              <SummaryCard label="Tax" value={formatMoney(quotationDetail.tax_amount)} hint={`${quotationDetail.tax_percent}%`} />
              <SummaryCard label="Grand total" value={formatMoney(quotationDetail.total)} hint="Client value" />
            </div>
            <DataTable
              columns={[
                { header: "Description", cell: (line: QuotationLine) => line.description },
                { header: "Quantity", className: "text-right", cell: (line: QuotationLine) => formatQuantity(line.quantity) },
                { header: "Unit", cell: (line: QuotationLine) => line.unit },
                { header: "Rate", className: "text-right", cell: (line: QuotationLine) => formatMoney(line.rate) },
                { header: "Amount", className: "text-right font-semibold", cell: (line: QuotationLine) => formatMoney(line.amount) },
              ]}
              data={quotationDetail.lines}
              getRowKey={(line) => line.id}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
