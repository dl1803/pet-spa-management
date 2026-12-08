import { Button } from "@/components/ui/button";
import { isForbiddenError, toApiError } from "@/lib/api/errors";
import { Alert } from "./alert";
import { ErrorAlert } from "./error-alert";
import { ForbiddenState } from "./forbidden-state";

export function ManagerResourceError({ error, unavailable, retry }: { error: unknown; unavailable?: string; retry: () => void }) {
  if (isForbiddenError(error)) return <ForbiddenState />;
  const { status } = toApiError(error);
  return (
    <div className="grid justify-items-start gap-3">
      {unavailable && (status === 404 || status === 405)
        ? <Alert tone="warn">{unavailable}</Alert>
        : <ErrorAlert error={error} />}
      <Button variant="secondary" onClick={retry}>Thử lại</Button>
    </div>
  );
}
