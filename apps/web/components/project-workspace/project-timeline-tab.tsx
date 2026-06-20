import { ActivityFeed } from "@/components/project-workspace/activity-feed";
import type { ActivityItem } from "@/components/project-workspace/project-workspace-types";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ProjectTimelineTab({
  activityFeed,
  onRefresh,
}: {
  activityFeed: ActivityItem[];
  onRefresh: () => void | Promise<void>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Timeline</CardTitle>
        <CardDescription>Activity feed built from available timestamps across this project.</CardDescription>
      </CardHeader>
      <CardContent>
        {activityFeed.length === 0 ? (
          <EmptyState title="No timeline yet" description="Create rooms, measurements, BOQ, quotations, or PDFs to build a timeline." action="Refresh" onAction={onRefresh} />
        ) : (
          <ActivityFeed activities={activityFeed} />
        )}
      </CardContent>
    </Card>
  );
}
