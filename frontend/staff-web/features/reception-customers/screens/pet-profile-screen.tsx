"use client";

// Màn Hồ sơ thú cưng của lễ tân: một màn cho hai đường dẫn: .../thu-cung/them (tạo) và .../thu-cung/[petId] (sửa).

import { useParams, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ForbiddenState } from "@/components/feedback/forbidden-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerBreadcrumb } from "@/features/reception-customers/components/customer-breadcrumb";
import { PetProfileForm } from "@/features/reception-customers/components/pet-profile-form";
import { ServingCustomerStrip } from "@/features/reception-customers/components/serving-customer-strip";
import { isNotFoundError, isPetEditableFor } from "@/features/reception-customers/forms";
import { isForbiddenError } from "@/lib/api/errors";
import { usePet } from "@/lib/queries/pets";
import { ROUTES, withQuery } from "@/lib/routes";
import { useServingCustomer, type ServingCustomer } from "@/lib/serving-customer";

const SCREEN_DESCRIPTION = "Nhập theo thông tin khách khai tại quầy.";
const APPOINTMENT_ID_PATTERN = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function PetNotFoundState({ backHref = ROUTES.customers }: { backHref?: string }) {
  return (
    <Card>
      <EmptyState
        icon="info"
        title="Không tìm thấy thú cưng"
        description="Hồ sơ có thể đã bị gỡ hoặc không thuộc khách hàng trong đường dẫn."
        action={
          <ButtonLink href={backHref} variant="secondary">
            Về danh sách khách hàng
          </ButtonLink>
        }
      />
    </Card>
  );
}

export function PetProfileBlockedState({
  isEditing,
  servingCustomer,
}: {
  isEditing: boolean;
  servingCustomer: ServingCustomer | null;
}) {
  const isMismatch = servingCustomer !== null;
  return (
    <>
      <PageHeader title={isEditing ? "Sửa hồ sơ thú cưng" : "Tạo hồ sơ thú cưng"} description={SCREEN_DESCRIPTION} />
      <Card>
        <EmptyState
          icon="users"
          title={isMismatch ? "Không khớp khách đang phục vụ" : "Chưa chọn khách hàng"}
          description={
            isMismatch
              ? `Bạn đang phục vụ khách ${servingCustomer.fullName}. Hãy tìm và chọn đúng khách ở màn Khách hàng.`
              : "Chọn khách ở màn Khách hàng để thêm hồ sơ thú cưng."
          }
          action={
            <ButtonLink href={ROUTES.customers} variant="secondary">
              Tìm khách
            </ButtonLink>
          }
        />
      </Card>
    </>
  );
}

type PetProfileFallbackProps = {
  error: unknown;
  isFetching: boolean;
  backHref: string;
  onRetry: () => void;
};

export function PetProfileFallback({ error, isFetching, backHref, onRetry }: PetProfileFallbackProps) {
  if (error) {
    if (isForbiddenError(error)) return <ForbiddenState />;
    if (isNotFoundError(error)) return <PetNotFoundState backHref={backHref} />;
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert error={error} />
        <Button variant="secondary" onClick={onRetry} loading={isFetching} loadingText="Đang tải…">
          Thử lại
        </Button>
      </div>
    );
  }
  return (
    <div role="status" aria-label="Đang tải hồ sơ thú cưng" className="flex flex-col gap-4">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function PetProfileScreen() {
  const { customerId, petId } = useParams<{ customerId: string; petId?: string }>();
  const fromAppointment = useSearchParams().get("fromAppointment");
  const { isReady, customer } = useServingCustomer();
  const editingPetId = typeof petId === "string" ? petId : null;
  const isEditing = editingPetId !== null;
  const servingCustomer = customer?.customerId === customerId ? customer : null;
  const { data: pet, error, isFetching, refetch } = usePet(isReady ? editingPetId : null);

  // Chưa biết có khách đang phục vụ hay không (máy chủ/hydrate): chưa báo gì để khỏi nhấp nháy.
  if (!isReady) return null;

  const backToCustomerHref = withQuery(ROUTES.customers, { search: servingCustomer?.phone });
  const appointmentHref = isEditing && fromAppointment && APPOINTMENT_ID_PATTERN.test(fromAppointment)
    ? ROUTES.appointmentDetail(fromAppointment)
    : null;
  // Hồ sơ có sẵn phải thuộc đúng khách trên URL, theo dữ liệu từ máy chủ.
  const editablePet = !error && pet && isPetEditableFor(pet, customerId) ? pet : undefined;

  let content: ReactNode;
  if (!isEditing) {
    if (!servingCustomer) return <PetProfileBlockedState isEditing={false} servingCustomer={customer} />;
    content = <PetProfileForm customer={servingCustomer} cancelHref={backToCustomerHref} />;
  } else if (error || pet === undefined) {
    content = (
      <PetProfileFallback
        error={error}
        isFetching={isFetching}
        backHref={backToCustomerHref}
        onRetry={() => void refetch()}
      />
    );
  } else if (editablePet === undefined) {
    content = <PetNotFoundState backHref={backToCustomerHref} />;
  } else {
    content = (
      <PetProfileForm key={editablePet.petId} pet={editablePet} cancelHref={appointmentHref ?? backToCustomerHref} />
    );
  }

  return (
    <>
      {appointmentHref ? (
        <ButtonLink href={appointmentHref} variant="ghost" size="sm">Về chi tiết lịch hẹn</ButtonLink>
      ) : servingCustomer && (
        <CustomerBreadcrumb
          customerName={servingCustomer.fullName}
          current={isEditing ? (editablePet?.name ?? "Sửa hồ sơ") : "Thêm thú cưng"}
          customersHref={backToCustomerHref}
        />
      )}
      <PageHeader
        title={isEditing ? (editablePet ? `Sửa hồ sơ ${editablePet.name}` : "Sửa hồ sơ thú cưng") : "Tạo hồ sơ thú cưng"}
        description={SCREEN_DESCRIPTION}
      />
      {servingCustomer && <ServingCustomerStrip customer={servingCustomer} />}
      {content}
    </>
  );
}

