// features/dashboard/components/kpi-summary.tsx
import Link from "next/link";
import type { ReactNode } from "react";
import { KpiTile } from "@/components/ui/kpi-tile";
import { summarizeKpis, type DashboardSnapshot } from "@/features/dashboard/overview";
import { formatMoney } from "@/lib/format";
import { ROUTES, withQuery } from "@/lib/routes";
import { getStoreDateKey } from "@/lib/time";

import type { DashboardIssues } from "../use-dashboard-snapshot";
import { SectionFeedback } from "./section-feedback";

function TileLink({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <Link href={href} aria-label={label} className="block min-w-0 rounded-surface hover:ring-1 hover:ring-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lagoon">
      {children}
    </Link>
  );
}

// MW-02 vùng 2 – 4 thẻ số liệu (UI-Screens.md). Thẻ Chờ xác nhận có nền Apricot khi còn lịch cần xử lý.
export function KpiSummary({ snapshot, issues = {} }: { snapshot: DashboardSnapshot; issues?: DashboardIssues }) {
  const kpis = summarizeKpis(snapshot);

  return (
    <section aria-label="Số liệu hôm nay" className="grid grid-cols-4 gap-4 max-[1200px]:grid-cols-2 max-sm:gap-2 max-[360px]:grid-cols-1">
      {issues.pending ? <SectionFeedback label="Chờ xác nhận" issue={issues.pending} /> : <TileLink href={ROUTES.pending} label={`Chờ xác nhận: ${kpis.pending.total}. Mở danh sách chờ xác nhận`}>
        <KpiTile icon="clipboard" label="Chờ xác nhận" value={String(kpis.pending.total)} caption={kpis.pending.caption} accent={kpis.pending.total > 0} />
      </TileLink>}
      {issues.spa ? <SectionFeedback label="Lịch spa hôm nay" issue={issues.spa} /> : <TileLink
        href={withQuery(ROUTES.appointments, { type: "Spa", date: snapshot.spaDateKey ?? getStoreDateKey(snapshot.now) })}
        label={`Lịch spa hôm nay: ${kpis.spaToday.total}. Mở danh sách lịch spa trong ngày`}
      >
        <KpiTile icon="calendar" label="Lịch spa hôm nay" value={String(kpis.spaToday.total)} caption={kpis.spaToday.caption} />
      </TileLink>}
      {issues.cages ? <SectionFeedback label="Chuồng đang chứa" issue={issues.cages} /> : <TileLink href={ROUTES.cages} label={`Chuồng đang chứa: ${kpis.cages.occupied} trên ${kpis.cages.active}. Mở trang chuồng và giá`}>
        <KpiTile icon="kennel" label="Chuồng đang chứa" value={`${kpis.cages.occupied} / ${kpis.cages.active}`} caption={kpis.cages.caption} />
      </TileLink>}
      {issues.unpaid ? <SectionFeedback label="Khoản chưa thanh toán" issue={issues.unpaid} /> : <TileLink href={ROUTES.payments} label={`Khoản chưa thanh toán: ${kpis.unpaid.count}, ${formatMoney(kpis.unpaid.total)}. Mở trang thanh toán`}>
        <KpiTile icon="wallet" label="Khoản chưa thanh toán" value={String(kpis.unpaid.count)}
          caption={snapshot.unpaidSampleSize ? `${kpis.unpaid.caption} · Trên ${snapshot.unpaidSampleSize} khoản mới nhất` : kpis.unpaid.caption} />
      </TileLink>}
    </section>
  );
}
