import { Suspense } from "react";
import { LoginScreen } from "@/features/auth/screens/login-screen";

export const instant = true;
export const metadata = { title: "Đăng nhập" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginScreen />
    </Suspense>
  );
}

