import RecordForm from "@/features/dns-records/components/RecordForm";
export default async function Page({ params }: { params: Promise<{ zoneId: string }> }) {
  const { zoneId } = await params;
  return <RecordForm key={zoneId} zoneId={zoneId} />;
}
