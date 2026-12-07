import { useState } from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { Photo } from "@/lib/api/types";
import { formatPhotoTime } from "@/features/service-execution/execution";

export function usePhotoPreview(url: string | undefined, reloadPhotos: () => Promise<boolean>) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const failed = failedUrl === url;

  function markFailed() {
    if (url) setFailedUrl(url);
  }

  async function retry() {
    if (retrying) return;
    setRetrying(true);
    try {
      if (await reloadPhotos()) {
        // Nếu URL không đổi, dựng lại thẻ img để Chrome thử tải lại tệp.
        setFailedUrl((current) => current === url ? null : current);
      }
    } finally {
      setRetrying(false);
    }
  }

  return { failed, retrying, markFailed, retry };
}

type PhotoTileProps = {
  photo: Photo;
  alt: string;
  todayKey: string;
  preview: ReturnType<typeof usePhotoPreview>;
};

// Ảnh 4:3 có nhãn Trước (nền trắng) / Sau (nền Lagoon) và dải thời gian (UI-Screens SW-11 vùng 3, 4; Design-System 4.3 PhotoTile).
// URL ảnh là URL tạm thời của backend (hoặc ảnh đã chọn trên máy), không qua tối ưu ảnh của Next.js (Frontend-Architecture mục 9).
export function PhotoTile({ photo, alt, todayKey, preview }: PhotoTileProps) {
  const isBefore = photo.kind === "Before";
  const retryLabel = isBefore ? "Thử tải lại ảnh trước chăm sóc" : "Thử tải lại ảnh sau chăm sóc";

  // Ảnh có thể lỗi trước khi React gắn onError.
  function checkLoadedImage(image: HTMLImageElement | null) {
    if (image?.complete && image.naturalWidth === 0) preview.markFailed();
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <figure className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-line-soft">
        {preview.failed ? (
          <div role="status" className="grid size-full place-content-center justify-items-center gap-1.5 px-2 py-9 text-center text-sm text-muted">
            <span className="sr-only">{alt}. </span>
            <Icon name="image" className="size-5" />
            <span>Không tải được ảnh</span>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- URL tạm thời, không dùng next/image
          <img key={photo.url} src={photo.url} alt={alt} className="size-full object-cover" ref={checkLoadedImage} onError={preview.markFailed} />
        )}
        <span
          className={`absolute left-2.5 top-2.5 rounded-[7px] px-2 py-0.5 text-xs font-semibold ${
            isBefore ? "bg-white text-ink" : "bg-lagoon text-white"
          }`}
        >
          {isBefore ? "Trước" : "Sau"}
        </span>
        <figcaption className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/65 to-transparent px-2.5 pb-2 pt-[18px] text-xs leading-4 text-white">
          {formatPhotoTime(photo.uploadedAt, todayKey)}
        </figcaption>
      </figure>
      {preview.failed && (
        <Button
          variant="secondary"
          size="sm"
          aria-label={retryLabel}
          loading={preview.retrying}
          loadingText="Đang tải lại…"
          onClick={() => void preview.retry()}
        >
          Thử tải lại ảnh
        </Button>
      )}
    </div>
  );
}
