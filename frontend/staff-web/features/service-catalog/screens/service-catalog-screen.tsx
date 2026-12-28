"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ROUTES, withQuery } from "@/lib/routes";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { isForbiddenError } from "@/lib/api/errors";
import type { Service, SizeGroup, Species } from "@/lib/api/types";
import { formatMoney } from "@/lib/format";
import { SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { useServices } from "@/lib/queries/services";

const SPECIES = ["Dog", "Cat", "Rabbit", "GuineaPig"] as const satisfies readonly Species[];
const SIZE_GROUPS = ["Small", "Medium", "Large"] as const satisfies readonly SizeGroup[];
const SPECIES_OPTIONS = SPECIES.map((value) => ({ value, label: SPECIES_LABELS[value] }));

export function ServiceCatalogTable({ services, species }: { services: Service[]; species: Species }) {
  return (
    <div role="region" tabIndex={0} aria-label="Bảng giá dịch vụ spa" className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left">
        <thead className="bg-oat text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-3">Dịch vụ</th>
            {SIZE_GROUPS.map((group) => (
              <th key={group} scope="col" className="w-[20%] px-4 py-3">Nhóm {SIZE_GROUP_LABELS[group]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.serviceId} className="border-t border-line-soft align-top">
              <th scope="row" className="px-4 py-3.5 font-semibold">
                {service.name}
                {service.description && <p className="mt-1 text-xs font-normal text-muted">{service.description}</p>}
                <p className="mt-1 text-xs font-normal text-muted">Nhận đến {service.latestStartTime}</p>
              </th>
              {SIZE_GROUPS.map((group) => {
                const price = service.pricing.find((row) => row.species === species && row.sizeGroup === group);
                return (
                  <td key={group} className="px-4 py-3.5">
                    {price ? (
                      <>
                        <p className="font-bold tabular-nums">{formatMoney(price.price)}</p>
                        <p className="mt-1 text-xs text-muted">{price.durationMinutes} phút, {price.staffRequired} nhân viên</p>
                      </>
                    ) : <span className="text-xs text-muted">Không áp dụng</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ServiceCatalogScreen() {
  const router = useRouter();
  const requested = useSearchParams().get("species");
  const species = SPECIES.find((value) => value === requested) ?? "Dog";
  const query = useServices({ species });
  const applicable = query.data?.filter((service) =>
    service.isActive && service.pricing.some((row) => row.species === species)) ?? [];

  if (isForbiddenError(query.error)) return <ForbiddenState />;

  return (
    <>
      <PageHeader
        title="Danh mục dịch vụ"
        description="Giá, thời lượng và số nhân viên theo loài và nhóm kích cỡ. Chỉ xem."
      >
        <SegmentedControl label="Loài thú cưng" items={SPECIES_OPTIONS} value={species}
          onChange={(value) => router.replace(withQuery(ROUTES.services, { species: value }), { scroll: false })} />
      </PageHeader>
      {query.isError && (
        <div className="mb-4 flex flex-col items-start gap-3">
          <ErrorAlert error={query.error} className="w-full" />
          <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>
        </div>
      )}
      {query.isPending ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">Đang tải danh mục dịch vụ…</span>
          <Skeleton className="h-48 w-full rounded-panel" />
        </div>
      ) : query.data && (
        <Card>
          {applicable.length ? <ServiceCatalogTable services={applicable} species={species} /> : (
            <EmptyState icon="scissors" title="Chưa có dịch vụ cho loài này" description="Chọn loài khác để xem bảng giá." />
          )}
        </Card>
      )}
    </>
  );
}
