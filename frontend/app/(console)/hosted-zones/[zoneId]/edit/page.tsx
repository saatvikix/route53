import HostedZoneDetails from "@/features/hosted-zones/components/HostedZoneDetails/HostedZoneDetails";

export default async function Page({ params }: { params: Promise<{ zoneId: string }> }) {
  const { zoneId } = await params;
  return <HostedZoneDetails key={zoneId} zoneId={zoneId} edit />;
}
