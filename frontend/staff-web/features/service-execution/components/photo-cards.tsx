import { Alert } from "@/components/feedback/alert";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Tag } from "@/components/ui/tag";
import { PhotoTile, usePhotoPreview } from "@/features/service-execution/components/photo-tile";
import { PhotoDropZone, PhotoReplace, PhotoUpload, PhotoUploadStatus } from "@/features/service-execution/components/photo-upload";
import { isBeforePhotoValid } from "@/features/service-execution/execution";
import type { Photo } from "@/lib/api/types";

type PhotoCardProps = {
  photo: Photo | null | undefined;
  petName: string;
  todayKey: string;
  canUpload: boolean;
  onUpload: (file: File) => void;
  reloadPhotos: () => Promise<boolean>;
  // Đang có thao tác ghi: khóa nút chọn ảnh.
  disabled?: boolean;
  // Đang tải ảnh loại này lên (phần trăm đã gửi) và lỗi tải ảnh gần nhất của loại này.
  uploading?: { percent: number } | null;
  uploadError?: string | null;
  // Tô viền khi backend từ chối vì thiếu ảnh (409 PHOTO_REQUIRED); lý do bằng chữ nằm dưới nút Bắt đầu / Hoàn tất.
  highlighted?: boolean;
};

// SW-11 vùng 3: trạng thái hợp lệ có thể đến từ ảnh của lịch trước.
export function BeforePhotoCard({ photo, petName, todayKey, canUpload, onUpload, reloadPhotos, hasValidBeforePhoto, disabled = false, uploading = null, uploadError = null, highlighted = false }: PhotoCardProps & { hasValidBeforePhoto?: boolean }) {
  const valid = isBeforePhotoValid(hasValidBeforePhoto, photo);
  const preview = usePhotoPreview(photo?.url, reloadPhotos);
  return (
    <div className={highlighted ? "rounded-2xl ring-2 ring-danger" : undefined}>
      <Card>
        <CardHeader title="Ảnh trước chăm sóc">
          {valid !== undefined && <Tag tone={valid ? "ok" : "lock"}>{valid ? "Hợp lệ" : "Chưa hợp lệ"}</Tag>}
        </CardHeader>
        <CardBody>
          <div className="flex flex-col gap-3">
            {photo ? (
              <>
                <PhotoTile photo={photo} alt={`Ảnh trước chăm sóc của ${petName}`} todayKey={todayKey} preview={preview} />
                {canUpload && !valid && (
                  <Alert tone="warn" icon="image" className="px-3 py-2.5 text-[13px] leading-[18px]">
                    Ảnh trước chăm sóc hiện tại không còn hợp lệ. Cần chụp ảnh mới.
                  </Alert>
                )}
                {canUpload && <PhotoReplace label="Đổi ảnh trước chăm sóc" inputId="before-photo-replace" onSelect={onUpload} disabled={disabled} />}
              </>
            ) : (
              <>
                {photo === null && <Alert tone={valid ? "info" : "warn"} icon="image" className="px-3 py-2.5 text-[13px] leading-[18px]">
                  {valid
                    ? "Thú cưng có ảnh trước chăm sóc còn hạn từ lịch trước."
                    : "Lịch này chưa có ảnh trước chăm sóc."}
                  {canUpload && !valid && " Cần chụp ảnh mới."}
                </Alert>}
                {canUpload && (
                  <PhotoUpload title="Chụp hoặc chọn ảnh trước chăm sóc" inputId="before-photo" onSelect={onUpload} disabled={disabled} />
                )}
              </>
            )}
            <PhotoUploadStatus uploading={uploading} error={uploadError} />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

// SW-11 vùng 4 – Ảnh sau chăm sóc.
export function AfterPhotoCard({ photo, petName, todayKey, canUpload, onUpload, reloadPhotos, completed, unavailableHint, disabled = false, uploading = null, uploadError = null, highlighted = false }: PhotoCardProps & { completed?: boolean; unavailableHint?: string }) {
  const preview = usePhotoPreview(photo?.url, reloadPhotos);

  return (
    <div className={highlighted ? "rounded-2xl ring-2 ring-danger" : undefined}>
      <Card>
        <CardHeader title="Ảnh sau chăm sóc">{photo && <Tag tone="ok">{preview.failed ? "Đã lưu" : "Đã có"}</Tag>}</CardHeader>
        <CardBody>
          <div className="flex flex-col gap-3">
            {photo ? (
              <>
                <PhotoTile photo={photo} alt={`Ảnh sau chăm sóc của ${petName}`} todayKey={todayKey} preview={preview} />
                {canUpload && <PhotoReplace label="Đổi ảnh sau chăm sóc" inputId="after-photo-replace" onSelect={onUpload} disabled={disabled} />}
              </>
            ) : canUpload ? (
              <PhotoUpload title="Chụp ảnh sau khi xong mọi dịch vụ" inputId="after-photo" onSelect={onUpload} disabled={disabled} />
            ) : completed ? (
              <p className="text-muted">Không có ảnh sau chăm sóc cho lịch đã hoàn tất.</p>
            ) : (
              <PhotoDropZone title="Chưa thể tải ảnh sau" hint={unavailableHint ?? "Tải được khi lịch đang thực hiện."} muted />
            )}
            <PhotoUploadStatus uploading={uploading} error={uploadError} />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
