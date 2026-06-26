import type { WorkspaceTab } from "@/components/project-workspace/project-workspace-types";
import { workspaceTabs } from "@/components/project-workspace/project-workspace-utils";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ProjectWorkspaceTabsProps = {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
};

export function ProjectWorkspaceTabs({ activeTab, onTabChange }: ProjectWorkspaceTabsProps) {
  return (
    <Card className="border-slate-200 bg-white/90 shadow-sm">
      <CardContent className="flex gap-2 overflow-x-auto p-2 [scrollbar-width:none] md:[scrollbar-width:auto]">
        {workspaceTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition",
              activeTab === tab.id
                ? "bg-slate-950 text-white shadow-sm shadow-slate-950/10"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
            )}
          >
            {tab.label}
          </button>
        ))}
      </CardContent>
    </Card>
  );
}
