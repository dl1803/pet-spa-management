"use client";

import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Icon } from "@/components/icons";
import { useSession } from "@/lib/auth/session-context";
import { formatPhone } from "@/lib/format";

export function ProfileScreen() {
  const { me, signOut } = useSession();
  if (!me) return null;
  const phone = me.phone || (/^\d{10}$/.test(me.userName) ? me.userName : null);
  return (
    <section className="grid max-w-2xl gap-5">
      <h1>Hồ sơ cá nhân</h1>
      <Card>
        <CardHeader title={me.fullName || me.userName}>
          <Icon name="user" />
        </CardHeader>
        <CardBody>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
            <dt>Vai trò</dt><dd>Quản lý cửa hàng</dd>
            <dt>Tên đăng nhập</dt><dd className="break-all">{me.userName}</dd>
            <dt>Họ tên</dt><dd>{me.fullName || "Chưa có thông tin"}</dd>
            <dt>Số điện thoại</dt><dd>{phone ? formatPhone(phone) : "Chưa có thông tin"}</dd>
            <dt>Email</dt><dd className="break-all">{me.email || "Chưa có thông tin"}</dd>
          </dl>
          <p className="mt-5 text-sm text-muted">Hồ sơ quản lý hiện chỉ hỗ trợ xem thông tin.</p>
        </CardBody>
      </Card>
      <div><Button variant="secondary" onClick={() => void signOut()}>Đăng xuất</Button></div>
    </section>
  );
}
