import { CustomerDetailScreen } from "@/features/customers/screens/customer-detail-screen";

export const metadata = { title: "Chi tiết khách hàng" };

export default async function Page({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  return <CustomerDetailScreen key={customerId} customerId={customerId} />;
}
