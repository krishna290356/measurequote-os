import { DataTable, type DataTableColumn } from "@/components/data-table";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import type { BoqItem } from "@/lib/boq-api";
import { formatMoney } from "@/lib/quotation-management";

export function ProjectBoqTab({
  boqItems,
  boqAmount,
  columns,
  isGenerating,
  onGenerate,
  onGenerateQuotation,
}: {
  boqItems: BoqItem[];
  boqAmount: number;
  columns: DataTableColumn<BoqItem>[];
  isGenerating: boolean;
  onGenerate: () => void | Promise<void>;
  onGenerateQuotation: () => void;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle>Bill of Quantities</CardTitle>
            <CardDescription>{boqItems.length} lines - {formatMoney(boqAmount)} total BOQ value</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={isGenerating} onClick={() => void onGenerate()}>{isGenerating ? "Generating..." : "Generate BOQ"}</Button>
            <Button variant="outline" disabled={boqItems.length === 0} onClick={onGenerateQuotation}>Generate Quotation</Button>
          </div>
        </CardContent>
      </Card>
      {boqItems.length === 0 ? (
        <EmptyState title="No BOQ items yet" description="Generate BOQ from measurements after rows are captured." action="Generate BOQ" onAction={onGenerate} />
      ) : (
        <DataTable columns={columns} data={boqItems} getRowKey={(item) => item.id} />
      )}
    </div>
  );
}
