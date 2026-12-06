"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { PetAvatar } from "@/components/domain/pet-avatar";
import { ServiceOption } from "@/components/domain/service-option";
import { FieldError } from "@/components/feedback/field-error";
import { useToast } from "@/components/feedback/toast";
import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ChoiceCard } from "@/components/ui/choice-card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  allowOwnSlots,
  CHANGE_REQUEST_SENT_MESSAGE,
  CHANGE_UNCHANGED_REASON,
  getSpaChangeDefaults,
  isSpaChangeUnchanged,
} from "@/features/booking/change-forms";
import { ChangeFormLoadState } from "@/features/booking/components/change-form-load-state";
import { ChangeSummaryFooter } from "@/features/booking/components/change-summary-parts";
import { SpaBookingSlotStep } from "@/features/booking/components/spa-booking-slot-step";
import { SpaChangeSummary } from "@/features/booking/components/spa-change-summary";
import {
  formatSlotRange,
  getApplicableServices,
  getBookingDates,
  getLatestStart,
  isSlotFullError,
  keepApplicableServiceIds,
  SERVICE_REQUIRED_MESSAGE,
  SLOT_REQUIRED_MESSAGE,
  summarizeSelection,
  toSpaBookingRequest,
  type SpaBookingFormValues,
} from "@/features/booking/forms";
import { updateAppointment } from "@/lib/api/endpoints/appointments";
import type { AppointmentDetail, Pet, Service } from "@/lib/api/types";
import { isChangeWindowClosedError, isInvalidTransitionError } from "@/lib/appointments";
import { formatShortDate, formatWeight } from "@/lib/format";
import { SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { appointmentKeys } from "@/lib/queries/appointments";
import { usePets } from "@/lib/queries/pets";
import { useServices } from "@/lib/queries/services";
import { isBookableSpaSlot, spaSlotKeys, useSpaSlots } from "@/lib/queries/spa-slots";
import { ROUTES, WINDOW_CLOSED_PARAM, WINDOW_CLOSED_VALUE, withQuery } from "@/lib/routes";
import { getStoreDateKey } from "@/lib/time";

const SERVICE_ERROR_ID = "spa-change-service-error";

type SpaChangeFormBodyProps = {
  appointment: AppointmentDetail;
  pets: Pet[];
  services: Service[];
};

export function SpaChangeForm({ appointment }: { appointment: AppointmentDetail }) {
  const petsQuery = usePets();
  const servicesQuery = useServices();
  const pets = petsQuery.data?.items;
  const services = servicesQuery.data;

  if (pets === undefined || services === undefined) {
    return (
      <ChangeFormLoadState
        error={petsQuery.error ?? servicesQuery.error}
        isRetrying={petsQuery.isFetching || servicesQuery.isFetching}
        onRetry={() => {
          if (petsQuery.isError) void petsQuery.refetch();
          if (servicesQuery.isError) void servicesQuery.refetch();
        }}
      />
    );
  }

  return <SpaChangeFormBody appointment={appointment} pets={pets} services={services} />;
}

function SpaChangeFormBody({ appointment, pets, services }: SpaChangeFormBodyProps) {
  const { appointmentId } = appointment;

  const router = useRouter();
  const queryClient = useQueryClient();
  const { showSuccess } = useToast();
  const [todayKey] = useState(() => getStoreDateKey(new Date()));
  const dates = getBookingDates(todayKey);
  const [initialValues] = useState(() => getSpaChangeDefaults(appointment, pets, services, dates));
  const [rejectedSlotTime, setRejectedSlotTime] = useState<string | null>(null);

  const { control, handleSubmit, setValue, getValues } = useForm<SpaBookingFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: initialValues,
  });
  const petId = useWatch({ control, name: "petId" });
  const serviceIds = useWatch({ control, name: "serviceIds" });
  const date = useWatch({ control, name: "date" });
  const slotTime = useWatch({ control, name: "slotTime" });

  const pet = pets.find((item) => item.petId === petId);
  const applicable = pet ? getApplicableServices(services, pet) : [];
  const selected = applicable.filter(({ service }) => serviceIds.includes(service.serviceId));
  const selectedServiceIds = selected.map(({ service }) => service.serviceId);
  const hasServices = pet !== undefined && selected.length > 0;

  const slotsQuery = useSpaSlots(hasServices ? { date, petId, serviceIds: selectedServiceIds } : null);
  const slots =
    slotsQuery.data === undefined
      ? undefined
      : allowOwnSlots(slotsQuery.data, date, appointment, petId, rejectedSlotTime);
  const isSlotAvailable = slots?.slots.some((slot) => slot.time === slotTime && slot.status === "Available") ?? false;

  const {
    mutate,
    isPending,
    error: submitError,
    reset: resetSubmit,
  } = useMutation({
    mutationFn: updateAppointment,
    onSuccess: async () => {
      showSuccess(CHANGE_REQUEST_SENT_MESSAGE);
      void queryClient.invalidateQueries({ queryKey: spaSlotKeys.all });
      await queryClient.invalidateQueries({ queryKey: appointmentKeys.all, refetchType: "all" });
      router.replace(ROUTES.appointmentDetail(appointmentId));
    },
    onError: (failure) => {
      // Quá thời hạn tự đổi: về chi tiết với hai nút đã khóa.
      if (isChangeWindowClosedError(failure)) {
        router.replace(
          withQuery(ROUTES.appointmentDetail(appointmentId), { [WINDOW_CLOSED_PARAM]: WINDOW_CLOSED_VALUE }),
        );
        return;
      }
      if (isSlotFullError(failure)) {
        setRejectedSlotTime(slotTime);
        setValue("slotTime", "");
        void queryClient.invalidateQueries({ queryKey: spaSlotKeys.all });
        return;
      }
      if (isInvalidTransitionError(failure)) {
        void queryClient.invalidateQueries({ queryKey: appointmentKeys.all, refetchType: "all" });
      }
    },
  });

  const isSlotFull = submitError !== null && isSlotFullError(submitError);
  // Lỗi kín mốc hiện ở thẻ khung giờ; lỗi còn lại hiện chung trên nút gửi.
  const generalError =
    submitError !== null && !isSlotFull && !isChangeWindowClosedError(submitError) ? submitError : null;

  if (pet === undefined) {
    const hasOtherPets = pets.length > 0;
    return (
      <Card>
        <EmptyState
          icon="paw"
          title={hasOtherPets ? "Không tìm thấy thú cưng của lịch hẹn" : "Chưa có thú cưng"}
          description={
            hasOtherPets
              ? "Hồ sơ thú cưng của lịch hẹn này không còn hoạt động để đổi lịch."
              : "Thêm hồ sơ cho bé để đổi lịch hẹn."
          }
          action={
            hasOtherPets ? (
              <ButtonLink href={ROUTES.appointmentDetail(appointmentId)} variant="secondary">
                Về chi tiết lịch hẹn
              </ButtonLink>
            ) : (
              <ButtonLink href={ROUTES.petCreate} variant="secondary">
                <Icon name="plus" />
                Thêm thú cưng
              </ButtonLink>
            )
          }
        />
      </Card>
    );
  }

  const summary = summarizeSelection(pet, selected);
  const durationMinutes = slots?.durationMinutes ?? summary.totalMinutes;
  const timeText = isSlotAvailable ? `${formatShortDate(date)}, ${formatSlotRange(slotTime, durationMinutes)}` : null;

  const isUnchanged = isSpaChangeUnchanged(initialValues, { petId, serviceIds: selectedServiceIds, date, slotTime });
  const lockReason = isUnchanged
    ? CHANGE_UNCHANGED_REASON
    : selected.length === 0
      ? SERVICE_REQUIRED_MESSAGE
      : slotsQuery.isPending || (slotsQuery.isError && slotsQuery.isFetching)
        ? "Đang kiểm tra khung giờ, vui lòng đợi trong giây lát."
        : slotsQuery.isError
          ? "Chưa kiểm tra được khung giờ, vui lòng thử lại."
          : !isSlotAvailable
            ? SLOT_REQUIRED_MESSAGE
            : null;

  // Đổi ngày thì mốc giờ cũ không còn ý nghĩa.
  function handleDateChange(next: string) {
    if (isPending || next === date) return;
    setValue("date", next);
    setValue("slotTime", "");
    setRejectedSlotTime(null);
    resetSubmit();
  }

  function handleSlotChange(time: string) {
    if (isPending) return;
    setValue("slotTime", time);
    resetSubmit();
  }

  function onSubmit(values: SpaBookingFormValues) {
    if (isPending || lockReason !== null) return;
    if (!isBookableSpaSlot(slots, values.date, values.slotTime)) {
      setValue("slotTime", "");
      return;
    }
    mutate({ appointmentId, request: toSpaBookingRequest({ ...values, serviceIds: selectedServiceIds }) });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-6 max-[1180px]:grid-cols-1">
        <fieldset disabled={isPending} className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader title="Chọn thú cưng" />
            <CardBody>
              <fieldset>
                <legend className="sr-only">Chọn thú cưng</legend>
                <div className="grid grid-cols-2 gap-4 max-[640px]:grid-cols-1">
                  <Controller
                    control={control}
                    name="petId"
                    render={({ field }) => (
                      <>
                        {pets.map((item) => (
                          <ChoiceCard
                            key={item.petId}
                            name={field.name}
                            value={item.petId}
                            checked={field.value === item.petId}
                            onChange={() => {
                              if (isPending) return;
                              field.onChange(item.petId);
                              setValue(
                                "serviceIds",
                                keepApplicableServiceIds(getValues("serviceIds"), getApplicableServices(services, item)),
                                { shouldValidate: true },
                              );
                              setValue("slotTime", "");
                              setRejectedSlotTime(null);
                              resetSubmit();
                            }}
                          >
                            <PetAvatar species={item.species} />
                            <div>
                              <div className="font-semibold">{item.name}</div>
                              <div className="text-xs text-muted">
                                {`${SPECIES_LABELS[item.species]} ${item.breed}, ${formatWeight(item.weightKg)}, nhóm ${SIZE_GROUP_LABELS[item.sizeGroup]}`}
                              </div>
                            </div>
                          </ChoiceCard>
                        ))}
                      </>
                    )}
                  />
                </div>
              </fieldset>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={`Chọn dịch vụ cho ${pet.name}`}>
              <span className="text-xs text-muted">Chọn một hoặc nhiều</span>
            </CardHeader>
            <CardBody>
              <p className="mb-2 text-xs text-muted">
                {`Chỉ hiện dịch vụ áp dụng cho ${SPECIES_LABELS[pet.species].toLowerCase()}. Giá và thời lượng theo nhóm ${SIZE_GROUP_LABELS[pet.sizeGroup]}.`}
              </p>
              <Controller
                control={control}
                name="serviceIds"
                rules={{ validate: (ids) => ids.length > 0 || SERVICE_REQUIRED_MESSAGE }}
                render={({ field, fieldState }) => (
                  <fieldset
                    aria-describedby={fieldState.error ? SERVICE_ERROR_ID : undefined}
                    className="flex flex-col gap-2"
                  >
                    <legend className="sr-only">Dịch vụ</legend>
                    {applicable.length === 0 && <p className="text-sm text-muted">Chưa có dịch vụ cho loài và nhóm kích cỡ của bé. Bạn có thể chọn thú cưng khác.</p>}
                    {applicable.map(({ service, pricing }, index) => (
                      <ServiceOption
                        key={service.serviceId}
                        ref={index === 0 ? field.ref : undefined}
                        service={service}
                        pricing={pricing}
                        checked={field.value.includes(service.serviceId)}
                        onChange={(checked) => {
                          if (isPending) return;
                          const nextIds = checked
                            ? [...field.value, service.serviceId]
                            : field.value.filter((id) => id !== service.serviceId);
                          setValue("serviceIds", nextIds, { shouldValidate: true });
                          setValue("slotTime", "");
                          setRejectedSlotTime(null);
                          resetSubmit();
                        }}
                      />
                    ))}
                    <FieldError id={SERVICE_ERROR_ID} message={fieldState.error?.message} />
                  </fieldset>
                )}
              />
            </CardBody>
          </Card>

          {hasServices ? (
            <SpaBookingSlotStep
              dates={dates}
              date={date}
              onDateChange={handleDateChange}
              slotTime={isSlotAvailable ? slotTime : ""}
              onSlotChange={handleSlotChange}
              slots={slots}
              loadError={slotsQuery.error}
              isRetrying={slotsQuery.isFetching}
              onRetry={() => void slotsQuery.refetch()}
              latestStart={getLatestStart(selected)}
              notice={isSlotFull ? submitError : null}
            />
          ) : (
            <Card>
              <CardHeader title="Chọn ngày và khung giờ mới" />
              <CardBody>
                <p className="text-muted">Chọn ít nhất một dịch vụ để xem khung giờ còn chỗ.</p>
              </CardBody>
            </Card>
          )}
        </fieldset>

        <SpaChangeSummary
          pet={pet}
          selectedCount={selected.length}
          durationMinutes={durationMinutes}
          timeText={timeText}
          totalPrice={summary.totalPrice}
          footer={
            <ChangeSummaryFooter
              submitError={generalError}
              isSubmitting={isPending}
              lockReason={lockReason}
              keepHref={ROUTES.appointmentDetail(appointmentId)}
            />
          }
        />
      </div>
    </form>
  );
}

