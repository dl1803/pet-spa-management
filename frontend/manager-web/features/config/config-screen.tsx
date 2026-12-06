"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { configKey, useConfig } from "@/lib/queries/config";
import { updateSystemConfig, type SystemConfig } from "@/lib/api/endpoints/management-settings";
import { Alert } from "@/components/feedback/alert";
import { ErrorAlert } from "@/components/feedback/error-alert";
import { ManagerResourceError } from "@/components/feedback/manager-resource-error";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SIZE_GROUP_LABELS, SPECIES_LABELS } from "@/lib/labels";
import { formatMoney } from "@/lib/format";
import { ROUTES, withQuery } from "@/lib/routes";
import { buildUpdate, configValues, fields, groups, parseGroup, type Draft, type Group } from "./config";

const groupKeys = Object.keys(groups) as Group[];

export function ConfigScreen() {
  const group = parseGroup(useSearchParams().get("group"));
  const config = useConfig();
  return (
    <section className="grid gap-5">
      <h1>Cấu hình hệ thống</h1>
      <ConfigGroup key={group} group={group} config={config.isSuccess ? config.data : undefined} />
      {config.isPending && <p role="status">Đang tải cấu hình…</p>}
      {config.isError && <ManagerResourceError error={config.error} unavailable="Máy chủ chưa hỗ trợ xem hoặc chỉnh các tham số hệ thống." retry={() => void config.refetch()} />}
    </section>
  );
}

function ConfigGroup({ group, config }: { group: Group; config?: SystemConfig }) {
  const [draft, setDraft] = useState<{ base: SystemConfig; values: Draft } | null>(null);
  const queryClient = useQueryClient();
  const { showSuccess } = useToast();
  const save = useMutation({
    mutationFn: updateSystemConfig,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: configKey });
      setDraft(null);
      showSuccess("Đã lưu cấu hình " + groups[group].toLocaleLowerCase("vi-VN") + ".");
    },
  });
  const base = draft?.base ?? config;
  const values = draft?.values ?? (config ? configValues(group, config) : {});
  const { error, update } = base ? buildUpdate(group, base, values) : { error: null, update: {} };
  const dirty = !!error || Object.keys(update).length > 0;
  const changed = dirty && config && draft && JSON.stringify(draft.base) !== JSON.stringify(config);
  function change(key: string, value: string) {
    if (!base) return;
    save.reset();
    setDraft({ base, values: { ...values, [key]: value } });
  }
  function numberInput(key: string, label: string, min: number, max?: number, step: number | string = 1) {
    return <Field key={key} id={key} label={label}>
      <Input id={key} type="number" required min={min} max={max} step={step} value={values[key] ?? ""} onChange={(e) => change(key, e.target.value)} />
    </Field>;
  }
  return (
    <>
      <nav aria-label="Nhóm cấu hình" className="flex flex-wrap gap-2">
        {groupKeys.map((key) => <Link key={key} href={withQuery(ROUTES.config, { group: key })} aria-current={key === group ? "page" : undefined}
          className="rounded-control border border-control px-3 py-2 aria-[current=page]:border-lagoon aria-[current=page]:bg-lagoon-50 aria-[current=page]:font-semibold"
          onClick={(event) => { if (key !== group && (save.isPending || (dirty && !window.confirm("Bỏ thay đổi chưa lưu của nhóm này?")))) event.preventDefault(); }}>
          {groups[key]}
        </Link>)}
      </nav>
      {config && base && <Card>
        <CardHeader title={groups[group]} />
        <CardBody>
          <form className="grid gap-5" onSubmit={(event) => {
            event.preventDefault();
            if (dirty && !error && !changed && !save.isPending) save.mutate(update);
          }}>
            <ErrorAlert error={save.error} />
            {changed && <Alert tone="warn">Cấu hình đã thay đổi. Chọn Hoàn tác để tải giá trị hiện hành trước khi sửa tiếp.</Alert>}
            <fieldset disabled={save.isPending} className="grid max-w-3xl gap-4">
              {fields[group].filter((f) => f.key in values).map((f) => numberInput(f.key, f.label, f.min, f.max))}
              {"Booking.SlotTimes" in values && <Field id="config-slots" label="Các mốc giờ khách được chọn" hint="Nhập HH:mm theo thứ tự tăng dần, cách nhau bằng dấu phẩy.">
                <Input id="config-slots" aria-describedby="config-slots-hint" value={values["Booking.SlotTimes"]} onChange={(e) => change("Booking.SlotTimes", e.target.value)} />
              </Field>}
              {group === "weight" && <>
                <h3 className="font-bold">Mốc phân nhóm kích cỡ</h3>
                {base.sizeRules.map((rule, i) => {
                  const species = SPECIES_LABELS[rule.species];
                  const criterion = rule.criterion === "Height" ? "Chiều cao (cm)" : "Cân nặng (kg)";
                  return <div key={rule.species + rule.criterion} className="grid gap-3 rounded-control border border-line p-3 sm:grid-cols-2">
                    <h4 className="font-bold sm:col-span-2">{species} · {criterion}</h4>
                    {numberInput("small-" + i, species + " · Nhỏ dưới", 0, undefined, "any")}
                    {"medium-" + i in values ? numberInput("medium-" + i, species + " · Vừa dưới", 0, undefined, "any") : <p className="self-center text-sm text-muted">Không có nhóm Vừa</p>}
                  </div>;
                })}
                <h3 className="font-bold">Ngưỡng dung sai cân nặng</h3>
                {base.weightTolerances.map((r, i) => numberInput("tolerance-" + i, SPECIES_LABELS[r.species] + " · " + SIZE_GROUP_LABELS[r.fromGroup] + " → " + SIZE_GROUP_LABELS[r.toGroup] + " (kg)", 0, undefined, "any"))}
              </>}
              {group === "hotel" && typeof config.settings["Hotel.LateFeePerBlock"] === "number" && <p>Mức phí mỗi lần: {formatMoney(config.settings["Hotel.LateFeePerBlock"])}</p>}
              {Object.keys(values).length === 0 && <p>Máy chủ chưa cung cấp tham số có thể chỉnh trong nhóm này.</p>}
              {error && <Alert tone="warn" role="alert">{error}</Alert>}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={!dirty || !!error || !!changed}>Lưu thay đổi</Button>
                <Button variant="secondary" disabled={!draft} onClick={() => { setDraft(null); save.reset(); }}>Hoàn tác</Button>
              </div>
            </fieldset>
          </form>
        </CardBody>
      </Card>}
      {group === "hotel" && <Link href={withQuery(ROUTES.cages, { tab: "pricing" })} className="w-fit text-lagoon-700 underline">Xem bảng giá lưu trú và mức phí trả muộn</Link>}
      {group === "noshow" && <Link href={ROUTES.lockedCustomers} className="w-fit text-lagoon-700 underline">Xem khách bị khóa đặt lịch</Link>}
    </>
  );
}
