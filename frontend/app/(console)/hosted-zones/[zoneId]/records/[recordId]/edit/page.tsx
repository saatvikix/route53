import RecordForm from "@/features/dns-records/components/RecordForm";
export default async function Page({ params }: { params: Promise<{ zoneId: string; recordId: string }> }) {
  const { zoneId, recordId } = await params;
  return <RecordForm key={recordId} zoneId={zoneId} recordId={recordId} />;
}
