"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { updateSystemConfig, type SystemConfig } from "@/lib/api/endpoints/management-settings";
import { formatMoney } from "@/lib/format";
import { SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { SYSTEM_CONFIG_KEY, useSystemConfig } from "@/lib/queries/system-config";
import { ROUTES, withQuery } from "@/lib/routes";
import { CONFIG_GROUPS, buildConfigUpdate, getConfigGroup, getNumberFields, type ConfigGroup } from "./config-form";

const GROUPS = Object.keys(CONFIG_GROUPS) as ConfigGroup[];

export function ConfigScreen() {
  const group = getConfigGroup(useSearchParams().get("group"));
  const config = useSystemConfig();

  return (
    <div className="space-y-4">
      <h1>Cấu hình hệ thống</h1>
      <div className="grid gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Nhóm cấu hình" className="flex flex-wrap gap-2 self-start lg:flex-col">
          {GROUPS.map((key) => (
            <Link key={key} href={withQuery(ROUTES.config, { group: key })} aria-current={group === key ? "page" : undefined}
              className={`rounded-control border px-3 py-2 text-sm font-semibold ${group === key ? "border-lagoon bg-lagoon text-white" : "border-control bg-white"}`}>
              {CONFIG_GROUPS[key].label}
            </Link>
          ))}
        </nav>
        {config.error ? (
          <div className="space-y-2">
            <ErrorAlert error={config.error} />
            <Button variant="secondary" onClick={() => void config.refetch()}>Thử lại</Button>
          </div>
        ) : config.data ? <ConfigForm key={group} group={group} saved={config.data} /> : <p role="status">Đang tải cấu hình…</p>}
      </div>
    </div>
  );
}

function ConfigForm({ group, saved }: { group: ConfigGroup; saved: SystemConfig }) {
  const { showSuccess } = useToast();
  const queryClient = useQueryClient();
  const [baseline, setBaseline] = useState(saved);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [version, setVersion] = useState(0);
  const mutation = useMutation({
    mutationFn: updateSystemConfig,
    onSuccess: async (_, update) => {
      queryClient.setQueryData<SystemConfig>(SYSTEM_CONFIG_KEY, (current) => current && ({
        settings: { ...current.settings, ...update.settings },
        sizeRules: current.sizeRules.map((row) => update.sizeRules?.find((item) =>
          item.species === row.species && item.criterion === row.criterion) ?? row),
        weightTolerances: current.weightTolerances.map((row) => update.weightTolerances?.find((item) =>
          item.species === row.species && item.fromGroup === row.fromGroup && item.toGroup === row.toGroup) ?? row),
      }));
      await queryClient.invalidateQueries({ queryKey: SYSTEM_CONFIG_KEY });
      setBaseline(queryClient.getQueryData<SystemConfig>(SYSTEM_CONFIG_KEY) ?? saved);
      setDirty(false);
      setVersion((value) => value + 1);
      showSuccess("Đã lưu thay đổi cấu hình.");
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const result = buildConfigUpdate(group, baseline, new FormData(event.currentTarget));
    if ("error" in result) {
      setError(result.error);
      return;
    }
    if (Object.keys(result.update).length) mutation.mutate(result.update);
    else setDirty(false);
  }

  return (
    <Card>
      <CardHeader title={CONFIG_GROUPS[group].label} />
      <CardBody>
        <form key={version} onSubmit={submit} onChange={(event) => {
          if (mutation.isPending) return;
          const result = buildConfigUpdate(group, baseline, new FormData(event.currentTarget));
          setError("error" in result ? result.error : "");
          setDirty("error" in result || Object.keys(result.update).length > 0);
          mutation.reset();
        }}>
          <fieldset disabled={mutation.isPending} className="space-y-4">
            <ErrorAlert error={mutation.error} />
            {error && <p role="alert" className="text-danger">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {getNumberFields(group).map(({ key, label, min = 1, max }) => (
                <Field key={key} id={key} label={label} required>
                  <Input id={key} name={key} type="number" required min={min} max={max}
                    defaultValue={baseline.settings[key]} />
                </Field>
              ))}
            </div>
            {group === "booking" && (
              <Field id="config-slots" label="Các mốc giờ đặt spa" hint="Phân cách bằng dấu phẩy hoặc khoảng trắng. Nhập HH:mm theo thứ tự tăng dần." required>
                <Input id="config-slots" name="slots" aria-describedby="config-slots-hint" required
                  defaultValue={baseline.settings["Booking.SlotTimes"].join(", ")} />
              </Field>
            )}
            {group === "weight" && <WeightFields saved={baseline} />}
            {group === "noshow" && (
              <p className="text-sm text-muted">Xem và gỡ khóa tại <Link href={ROUTES.lockedCustomers} className="font-semibold underline">Khách bị khóa</Link>.</p>
            )}
            {group === "hotel" && (
              <p className="text-sm text-muted">
                Mức phí hiện hành {formatMoney(saved.settings["Hotel.LateFeePerBlock"])} mỗi kỳ.
                {" "}Chỉnh tiền phí tại <Link href={withQuery(ROUTES.cages, { tab: "pricing" })} className="font-semibold underline">Chuồng và giá lưu trú</Link>.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={!dirty} onClick={() => {
                setBaseline(saved);
                setVersion((value) => value + 1);
                mutation.reset();
                setError("");
                setDirty(false);
              }}>Hoàn tác</Button>
              <Button type="submit" disabled={!dirty || !!error}>{mutation.isPending ? "Đang lưu…" : "Lưu thay đổi"}</Button>
            </div>
          </fieldset>
        </form>
      </CardBody>
    </Card>
  );
}

function WeightFields({ saved }: { saved: SystemConfig }) {
  return (
    <>
      <h3>Mốc phân nhóm kích cỡ</h3>
      {saved.sizeRules.map((row, index) => (
        <fieldset key={`${row.species}-${row.criterion}`} className="grid gap-3 rounded-control border border-line p-3 sm:grid-cols-2">
          <legend className="px-1 font-semibold">{SPECIES_LABELS[row.species]} · {row.criterion === "Height" ? "Chiều cao (cm)" : "Cân nặng (kg)"}</legend>
          <Field id={`small-${index}`} label="Nhỏ: dưới" required>
            <Input id={`small-${index}`} name={`small-${index}`} type="number" step="any" defaultValue={row.smallUpper} required />
          </Field>
          {row.species === "GuineaPig" ? <p className="self-end text-muted">Không có nhóm Vừa</p> : (
            <Field id={`medium-${index}`} label="Vừa: dưới" required>
              <Input id={`medium-${index}`} name={`medium-${index}`} type="number" step="any" defaultValue={row.mediumUpper ?? ""} required />
            </Field>
          )}
        </fieldset>
      ))}
      <h3>Ngưỡng dung sai cân nặng</h3>
      <p className="text-sm text-muted">Chênh bằng ngưỡng vẫn tính là trong dung sai.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {saved.weightTolerances.map((row, index) => (
          <Field key={`${row.species}-${row.fromGroup}-${row.toGroup}`} id={`tolerance-${index}`}
            label={`${SPECIES_LABELS[row.species]} · ${SIZE_GROUP_LABELS[row.fromGroup]} → ${SIZE_GROUP_LABELS[row.toGroup]} (kg)`} required>
            <Input id={`tolerance-${index}`} name={`tolerance-${index}`} type="number" step="any" min={0}
              defaultValue={row.toleranceKg} required />
          </Field>
        ))}
      </div>
    </>
  );
}
