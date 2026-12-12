import HostedZonesTable from "@/features/hosted-zones/components/HostedZonesTable/HostedZonesTable";

export default async function Page({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { result } = await searchParams;
  const deleted = result === "deleted";
  return <HostedZonesTable key={deleted ? "after-delete" : "list"} deleted={deleted} />;
}
