import HostedZoneDetails from "@/features/hosted-zones/components/HostedZoneDetails/HostedZoneDetails";

export default async function Page({ params, searchParams }: {
  params: Promise<{ zoneId: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const [{ zoneId }, { result }] = await Promise.all([params, searchParams]);
  return <HostedZoneDetails key={zoneId} zoneId={zoneId} result={result} />;
}
