import { Icon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { getInitials } from "@/features/reception-booking/forms";
import { ROUTES } from "@/lib/routes";
import type { ServingCustomer } from "@/lib/serving-customer";

export function ServingCustomerBar({ customer }: { customer: ServingCustomer }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-mist px-4 py-3.5">
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-apricot-100 text-sm font-semibold text-apricot-700"
      >
        {getInitials(customer.fullName)}
      </span>
      <div className="min-w-0 grow">
        <div className="font-semibold">{customer.fullName}</div>
        <div className="text-xs text-muted">{customer.phone}</div>
      </div>
      <ButtonLink variant="ghost" size="sm" href={ROUTES.customers}>
        <Icon name="swap" className="size-3.5" />
        Đổi khách
      </ButtonLink>
    </div>
  );
}
