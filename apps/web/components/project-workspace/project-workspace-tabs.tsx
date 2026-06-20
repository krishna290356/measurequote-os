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
    <Card className="border-slate-200">
      <CardContent className="flex gap-2 overflow-x-auto p-2">
        {workspaceTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-medium transition",
              activeTab === tab.id
                ? "bg-slate-950 text-white shadow-sm"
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
