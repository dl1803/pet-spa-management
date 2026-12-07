import { Icon } from "@/components/icons";
import { getErrorMessage, isRateLimitedError } from "@/lib/api/errors";

export function ErrorAlert({ error, className = "" }: { error: unknown; className?: string }) {
  if (!error) return null;

  const rateLimited = isRateLimitedError(error);

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-surface border px-4 py-3.5 leading-5 ${
        rateLimited ? "border-warning-line bg-apricot-50" : "border-danger-line bg-danger-50"
      } ${className}`}
    >
      <Icon
        name={rateLimited ? "timer" : "x-circle"}
        className={`mt-px size-[18px] ${rateLimited ? "text-apricot-700" : "text-danger"}`}
      />
      <div className="min-w-0 break-words">{getErrorMessage(error)}</div>
    </div>
  );
}
