import { notFound } from "next/navigation";
import SectionPage from "@/components/SectionPage";
import { destinations } from "@/components/layout/Sidebar/navigation";

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = destinations.find(item => item.href === "/" + section);
  if (!item) notFound();
  return <SectionPage title={item.text} />;
}
