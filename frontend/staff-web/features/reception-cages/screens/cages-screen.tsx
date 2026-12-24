"use client";

import { useStoreToday } from "@/lib/use-store-clock";

import { useRouter, useSearchParams } from "next/navigation";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { CageCard } from "@/features/reception-cages/components/cage-card";
import { CageFiltersBar } from "@/features/reception-cages/components/cage-filters";
import {
  countCages,
  readCageFilters,
  describeCageCounts,
  filterCages,
  findReturnAppointmentId,
  getCageReturnTiming,
  type CageFilters,
  type InStayRef,
} from "@/features/reception-cages/cages";
import { isForbiddenError } from "@/lib/api/errors";
import { useInStayAppointments } from "@/lib/queries/appointments";
import { useCages } from "@/lib/queries/cages";
import { ROUTES, withQuery } from "@/lib/routes";

const TITLE = "Tình trạng chuồng";
const LOADING_TEXT = "Đang tải tình trạng chuồng…";

export function CagesScreen() {
  const todayKey = useStoreToday();
  const router = useRouter();
  const filters = readCageFilters(useSearchParams());
  function setFilters(next: CageFilters) {
    router.replace(withQuery(ROUTES.cages, {
      species: next.species === "all" ? null : next.species,
      size: next.size === "all" ? null : next.size,
      state: next.state === "all" ? null : next.state,
    }), { scroll: false });
  }
  const cagesQuery = useCages();
  const cages = cagesQuery.data;
  const inStayQuery = useInStayAppointments();

  if (cages === undefined) {
    if (cagesQuery.isError) {
      if (isForbiddenError(cagesQuery.error)) {
        return (
          <>
            <PageHeader title={TITLE} description="Bạn không có quyền xem tình trạng chuồng." />
            <ForbiddenState />
          </>
        );
      }
      return (
        <>
          <PageHeader title={TITLE} description="Không tải được tình trạng chuồng." />
          <div className="flex flex-col items-start gap-3">
            <ErrorAlert error={cagesQuery.error} className="w-full" />
            <Button variant="secondary" onClick={() => void cagesQuery.refetch()}>
              Thử lại
            </Button>
          </div>
        </>
      );
    }
    return (
      <>
        <PageHeader title={TITLE} description={LOADING_TEXT} />
        <div role="status" aria-busy="true">
          <span className="sr-only">{LOADING_TEXT}</span>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
            {Array.from({ length: 8 }, (_, index) => (
              <Skeleton key={index} className="h-[168px] rounded-2xl" />
            ))}
          </div>
        </div>
      </>
    );
  }

  const visibleCages = filterCages(cages, filters);
  const inStayRefs: InStayRef[] = (inStayQuery.data ?? []).map(({ appointmentId, petId }) => ({ appointmentId, petId }));

  return (
    <>
      <PageHeader title={TITLE} description={describeCageCounts(countCages(cages))} />
      <CageFiltersBar filters={filters} onChange={setFilters} />
      {inStayQuery.isError && <div className="mb-3 space-y-2"><ErrorAlert error={inStayQuery.error} />
        <Button variant="secondary" onClick={() => void inStayQuery.refetch()}>Thử tải lại lịch trả</Button></div>}
      {visibleCages.length === 0 ? (
        <Card>
          <EmptyState icon="kennel" title="Không có chuồng phù hợp" description="Thử đổi bộ lọc loài, nhóm kích cỡ hoặc tình trạng." />
        </Card>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
          {visibleCages.map((cage) => {
            const returnTiming = getCageReturnTiming(cage, todayKey);
            const appointmentId = returnTiming ? findReturnAppointmentId(cage, inStayRefs) : null;
            return <CageCard
              key={cage.cageId}
              cage={cage}
              returnTiming={returnTiming}
              returnHref={appointmentId ? withQuery(ROUTES.checkOut, { appointmentId }) : null}
            />;
          })}
        </ul>
      )}
    </>
  );
}
