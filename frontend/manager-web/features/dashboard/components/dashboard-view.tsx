// MW-02 Tổng quan và giám sát tiến độ – UI-Screens.md. Chỉ xem, không có thao tác ghi.
import Link from "next/link";
import { AttentionList } from "@/features/dashboard/components/attention-list";
import { KpiSummary } from "@/features/dashboard/components/kpi-summary";
import { OccupiedCages } from "@/features/dashboard/components/occupied-cages";
import { StaffTimeline } from "@/features/dashboard/components/staff-timeline";
import { buildAttentionItems, describeUpdatedAt, listOccupiedCages, type DashboardSnapshot } from "@/features/dashboard/overview";
import { ROUTES } from "@/lib/routes";

import type { DashboardIssues } from "../use-dashboard-snapshot";
import { SectionFeedback } from "./section-feedback";

export function DashboardView({ snapshot, issues = {} }: { snapshot: DashboardSnapshot; issues?: DashboardIssues }) {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Tổng quan hôm nay</h1>
          <p className="mt-1 text-muted">{describeUpdatedAt(snapshot.now)}</p>
        </div>
        <Link href={ROUTES.appointments} className="inline-flex min-h-11 items-center rounded-full border border-control bg-white px-5 font-medium text-ink hover:border-ink">
          Tất cả lịch hẹn
        </Link>
      </header>
      <KpiSummary snapshot={snapshot} issues={issues} />
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-5 max-[1320px]:grid-cols-1">
        {issues.timeline ? <SectionFeedback label="Tiến độ spa theo nhân viên" issue={issues.timeline} /> : <StaffTimeline snapshot={snapshot} />}
        <div className="grid gap-5 min-[800px]:max-[1320px]:grid-cols-2">
          {issues.attention ? <SectionFeedback label="Cần chú ý" issue={issues.attention} /> : <AttentionList items={buildAttentionItems(snapshot)} />}
          {issues.occupied ? <SectionFeedback label="Chuồng đang chứa" issue={issues.occupied} /> : <OccupiedCages cages={listOccupiedCages(snapshot)} />}
        </div>
      </div>
    </div>
  );
}
