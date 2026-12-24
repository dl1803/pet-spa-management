import { Icon, type IconName } from "@/components/icons";

type KpiTileProps = {
  // Không có icon thì chỉ hiện nhãn (thẻ số liệu của MW-07 không có biểu tượng).
  icon?: IconName;
  label: string;
  value: string;
  caption: string;
  // Nền Apricot nhạt cho số liệu cần quản lý chú ý (Design-System 4.1).
  accent?: boolean;
};

export function KpiTile({ icon, label, value, caption, accent = false }: KpiTileProps) {
  return (
    <div className={`h-full rounded-surface p-5 max-sm:p-4 ${accent ? "bg-apricot-50 text-apricot-700" : "bg-white"}`}>
      <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
        {icon && <Icon name={icon} />}
        {label}
      </div>
      <div className="my-2 text-[36px] font-semibold leading-tight tabular-nums">{value}</div>
      <div className="text-xs text-muted">{caption}</div>
    </div>
  );
}
