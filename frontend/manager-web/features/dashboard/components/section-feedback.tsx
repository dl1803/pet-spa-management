import { ErrorAlert } from "@/components/feedback/error-alert";
import { Button } from "@/components/ui/button";
import type { DashboardIssues } from "../use-dashboard-snapshot";

export function SectionFeedback({ issue, label }: { issue: NonNullable<DashboardIssues[string]>; label: string }) {
  return <section aria-label={label} className="rounded-panel border border-line bg-white p-4">
    <h2 className="mb-2 text-sm">{label}</h2>
    {Boolean(issue.error) ? <><ErrorAlert error={issue.error} /><Button variant="secondary" onClick={issue.retry}>Thử lại</Button></> :
      <p role="status">Đang tải…</p>}
  </section>;
}
