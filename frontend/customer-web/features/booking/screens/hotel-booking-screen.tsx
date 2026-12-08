"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Alert } from "@/components/feedback/alert";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { useToast } from "@/components/feedback/toast";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/layout/page-header";
import { Button, ButtonLink, LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  HotelAvailabilityNotice,
  type HotelAvailabilityNoticeState,
} from "@/features/booking/components/hotel-availability-notice";
import { HotelBookingSummary, type HotelQuote } from "@/features/booking/components/hotel-booking-summary";
import { HotelPetPicker } from "@/features/booking/components/hotel-pet-picker";
import { HotelStayForm } from "@/features/booking/components/hotel-stay-form";
import {
  BOOKING_LOCKED_REASON,
  CHECK_OUT_NOT_AFTER_MESSAGE,
  describeAvailable,
  EMPTY_HOTEL_STAY_VALUES,
  getInitialPetId,
  getStay,
  getStayKey,
  isBookingLockedError,
  isCheckOutNotAfter,
  isNoCapacityError,
  NO_CAPACITY_REASON,
  toHotelBookingRequest,
  type HotelBookingFormValues,
} from "@/features/booking/forms";
import type { Pet } from "@/lib/api/types";
import { formatDayAndTime } from "@/lib/format";
import { useCreateHotelAppointment } from "@/lib/queries/appointments";
import { useHotelAvailability, useHotelPricing } from "@/lib/queries/hotel";
import { usePets } from "@/lib/queries/pets";
import { ROUTES, withQuery } from "@/lib/routes";
import { buildStoreDateTime, getStoreDateKey } from "@/lib/time";

const DESCRIPTION = "Bé ở chuồng riêng hợp loài và kích cỡ, có thức ăn do cửa hàng chuẩn bị. Lưu trú không kèm dịch vụ spa.";

// Chờ người dùng ngừng chỉnh ngày giờ rồi mới kiểm tra chỗ.
const AVAILABILITY_DELAY_MS = 400;

function HotelBookingHeader() {
  return <PageHeader title="Đặt lịch lưu trú" description={DESCRIPTION} />;
}

function HotelBookingSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Đang tải thông tin đặt lịch…</span>
      <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-6 max-[1180px]:grid-cols-1">
        <div className="flex flex-col gap-4">
          {[0, 1].map((index) => (
            <Card key={index}>
              <CardBody>
                <Skeleton className="h-6 w-40 rounded-[10px]" />
                <Skeleton className="mt-4 h-16 rounded-xl" />
                <Skeleton className="mt-2 h-16 rounded-xl" />
              </CardBody>
            </Card>
          ))}
        </div>
        <Card>
          <CardBody>
            <Skeleton className="h-6 w-32 rounded-[10px]" />
            <Skeleton className="mt-4 h-24 rounded-xl" />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export function HotelBookingScreen() {
  const petsQuery = usePets();
  const pets = petsQuery.data?.items;

  if (pets === undefined) {
    return (
      <>
        <HotelBookingHeader />
        {petsQuery.error !== null ? (
          <div>
            <ErrorAlert error={petsQuery.error} />
            <div className="mt-4">
              <Button variant="secondary" onClick={() => void petsQuery.refetch()} loading={petsQuery.isFetching}>
                Thử lại
              </Button>
            </div>
          </div>
        ) : (
          <HotelBookingSkeleton />
        )}
      </>
    );
  }

  return <HotelBookingForm pets={pets} />;
}

type HotelBookingFormProps = {
  pets: Pet[];
};

function HotelBookingForm({ pets }: HotelBookingFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showSuccess } = useToast();
  const [todayKey] = useState(() => getStoreDateKey(new Date()));
  const requestedPet = searchParams.get("petId");
  const previousRequest = useRef<string | null>(null);
  const [isBookingLocked, setIsBookingLocked] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<HotelBookingFormValues>({
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
    defaultValues: {
      petId: getInitialPetId(pets, searchParams.get("petId")),
      ...EMPTY_HOTEL_STAY_VALUES,
    },
  });

  // Next.js giữ form khi sang màn thêm hồ sơ. Đồng bộ petId mới khi khách quay về.
  useEffect(() => {
    if (!requestedPet) {
      previousRequest.current = null;
      return;
    }
    if (previousRequest.current === requestedPet || !pets.some((item) => item.petId === requestedPet)) return;
    previousRequest.current = requestedPet;
    if (getValues("petId") === requestedPet) return;
    setValue("petId", requestedPet);
  }, [getValues, pets, requestedPet, setValue]);

  const petId = useWatch({ control, name: "petId" });
  const checkInDate = useWatch({ control, name: "checkInDate" });
  const checkInTime = useWatch({ control, name: "checkInTime" });
  const checkOutDate = useWatch({ control, name: "checkOutDate" });
  const checkOutTime = useWatch({ control, name: "checkOutTime" });

  const pet = pets.find((item) => item.petId === petId);
  const stayValues = { checkInDate, checkInTime, checkOutDate, checkOutTime };
  const stay = getStay(stayValues, todayKey);
  const stayKey = getStayKey(stay);
  const checkOutInvalid = isCheckOutNotAfter(stayValues);

  // Chỉ hỏi chỗ trống khi khoảng lưu trú đã ngừng thay đổi.
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettledKey(stayKey), AVAILABILITY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [stayKey]);
  const settledStay = stay !== null && stayKey === settledKey ? stay : null;

  const availabilityQuery = useHotelAvailability(
    pet !== undefined && settledStay !== null
      ? { petId: pet.petId, from: settledStay.from, to: settledStay.to }
      : null,
  );
  const pricingQuery = useHotelPricing();

  const { mutate, isPending, isSuccess, error: submitError, reset: resetSubmit } = useCreateHotelAppointment();

  // Thú cưng đang chọn không còn trong danh sách (ví dụ đã bị xóa ở nơi khác): chọn lại thú cưng đầu tiên.
  useEffect(() => {
    if (pets.length > 0 && !pets.some((item) => item.petId === petId)) {
      setValue("petId", getInitialPetId(pets, null));
    }
  }, [pets, petId, setValue]);

  // Đổi thú cưng hoặc khoảng lưu trú thì bỏ lỗi của lần gửi trước.
  useEffect(() => {
    resetSubmit();
  }, [petId, stayKey, resetSubmit]);

  if (pets.length === 0) {
    return (
      <>
        <HotelBookingHeader />
        <Card>
          <EmptyState
            icon="paw"
            title="Chưa có thú cưng"
            description="Thêm hồ sơ cho bé để xem giá đúng nhóm kích cỡ và bắt đầu đặt lịch."
            action={
              <ButtonLink href={withQuery(ROUTES.petCreate, { returnTo: ROUTES.hotelBooking })} variant="secondary">
                <Icon name="plus" />
                Thêm thú cưng
              </ButtonLink>
            }
          />
        </Card>
      </>
    );
  }

  // Chờ effect chọn lại thú cưng hợp lệ ở trên chạy xong.
  if (pet === undefined) return null;

  const availability = availabilityQuery.data;
  const isNoCapacity = submitError !== null && isNoCapacityError(submitError);
  const generalError =
    submitError !== null && !isNoCapacityError(submitError) && !isBookingLockedError(submitError)
      ? submitError
      : null;

  // Kết quả cũ (placeholder) hoặc đang hỏi/bị treo vì mất mạng đều chưa phải kết quả kiểm tra cho khoảng đang chọn.
  const isChecking =
    stay !== null &&
    (settledStay === null || availabilityQuery.fetchStatus !== "idle" || availabilityQuery.isPlaceholderData);

  let notice: HotelAvailabilityNoticeState = { kind: "idle" };
  if (isBookingLocked) {
    notice = { kind: "locked" };
  } else if (stay !== null) {
    if (isNoCapacity) {
      notice = { kind: "full" };
    } else if (isChecking) {
      notice = { kind: "checking" };
    } else if (availabilityQuery.error !== null) {
      notice = { kind: "error", error: availabilityQuery.error };
    } else if (availability !== undefined) {
      notice = availability.available
        ? { kind: "available", message: describeAvailable(pet, stay, availability.nights) }
        : { kind: "full" };
    }
  }

  // Số đêm và số tiền chỉ lấy từ kết quả của server.
  const quote: HotelQuote | null =
    availability !== undefined && (notice.kind === "available" || notice.kind === "full")
      ? { nights: availability.nights, estimatedAmount: availability.estimatedAmount }
      : null;

  const lateFeePerBlock = pricingQuery.data?.lateFeePerBlock ?? 0;

  const lockReason = isBookingLocked
    ? BOOKING_LOCKED_REASON
    : notice.kind === "full"
      ? NO_CAPACITY_REASON
      : notice.kind === "error"
        ? "Chưa kiểm tra được chỗ trống, vui lòng thử lại."
        : notice.kind === "checking"
          ? "Đang kiểm tra chỗ trống, vui lòng đợi trong giây lát."
          : checkOutInvalid
            ? CHECK_OUT_NOT_AFTER_MESSAGE
            : null;

  // Chỉ kiểm tra lại khi ngày trả đã nhập, để không báo thiếu ngày trả quá sớm.
  function revalidateCheckOutDate() {
    if (getValues("checkOutDate") !== "") void trigger("checkOutDate");
  }

  function onSubmit() {
    if (isPending || isSuccess || pet === undefined || stay === null) return;
    // Chỉ gửi khi đã có kết quả "còn chỗ" cho đúng khoảng đang chọn.
    if (notice.kind !== "available") return;
    mutate(toHotelBookingRequest(pet.petId, stay), {
      onSuccess: (created) => {
        showSuccess("Đã gửi yêu cầu lưu trú");
        router.replace(ROUTES.appointmentDetail(created.appointmentId));
      },
      onError: (failure) => {
        if (isBookingLockedError(failure)) setIsBookingLocked(true);
      },
    });
  }

  return (
    <>
      <HotelBookingHeader />
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="grid grid-cols-[minmax(0,1fr)_360px] items-start gap-6 max-[1180px]:grid-cols-1">
          <div className="flex flex-col gap-4">
            <Card>
              <CardHeader title="Chọn thú cưng">
                <LinkButton href={withQuery(ROUTES.petCreate, { returnTo: ROUTES.hotelBooking })}>
                  <Icon name="plus" className="size-3.5" />
                  Thêm thú cưng
                </LinkButton>
              </CardHeader>
              <CardBody>
                <HotelPetPicker pets={pets} selectedPetId={petId} onSelect={(id) => setValue("petId", id)} />
              </CardBody>
            </Card>

            <HotelStayForm
              register={register}
              errors={errors}
              todayKey={todayKey}
              onCheckInDateChange={revalidateCheckOutDate}
            >
              <HotelAvailabilityNotice notice={notice} onRetry={() => void availabilityQuery.refetch()} />
            </HotelStayForm>

            <Alert tone="neutral" icon="info">
              Muốn tắm hoặc cắt tỉa cho bé trong thời gian lưu trú? Hãy{" "}
              <Link href={withQuery(ROUTES.spaBooking, { petId })} className="font-semibold text-lagoon hover:text-lagoon-700">
                đặt lịch spa riêng
              </Link>
              .
            </Alert>
          </div>

          <HotelBookingSummary
            pet={pet}
            lateFeePerBlock={lateFeePerBlock}
            checkInText={toDayAndTime(checkInDate, checkInTime)}
            checkOutText={toDayAndTime(checkOutDate, checkOutTime)}
            checkOutInvalid={checkOutInvalid}
            quote={quote}
            submitError={generalError}
            isSubmitting={isPending || isSuccess}
            pricingError={pricingQuery.isError}
            onRetryPricing={() => void pricingQuery.refetch()}
            lockReason={lockReason}
          />
        </div>
      </form>
    </>
  );
}

function toDayAndTime(date: string, time: string) {
  if (date === "" || time === "" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const iso = buildStoreDateTime(date, time);
  if (Number.isNaN(Date.parse(iso))) return null;
  return formatDayAndTime(iso);
}
