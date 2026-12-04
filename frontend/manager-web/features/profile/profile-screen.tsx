"use client";

import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth/session-context";

export function ProfileScreen() {
  const { me, signOut } = useSession();
  if (!me) return null;
  const fields = [
    ["Họ tên", me.fullName],
    ["Số điện thoại", me.phone ?? me.userName],
    ["Email", me.email],
  ];

  return (
    <div className="max-w-[720px] space-y-4">
      <h1>Hồ sơ cá nhân</h1>
      <Card>
        <CardHeader title={me.fullName || me.userName} />
        <CardBody>
          <p className="mb-4 text-muted">Quản lý cửa hàng</p>
          <dl className="grid gap-4 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="break-words font-semibold">{value || "Chưa có thông tin"}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4"><Button variant="secondary" onClick={() => void signOut()}>Đăng xuất</Button></div>
        </CardBody>
      </Card>
    </div>
  );
}
