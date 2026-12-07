import { StudentTripDetail } from "@/components/student/StudentTripDetail";

export default async function StudentTripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <StudentTripDetail tripId={id} />;
}
