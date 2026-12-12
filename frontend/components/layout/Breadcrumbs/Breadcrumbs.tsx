"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { destinations } from "../Sidebar/navigation";
import styles from "./Breadcrumbs.module.css";
import { useBreadcrumbLabel } from "./labels";

export default function Breadcrumbs({ labels = {} }: { labels?: Record<string, string> }) {
  const segments = usePathname().split("/").filter(Boolean);
  const override = useBreadcrumbLabel();
  return <nav aria-label="Breadcrumb" className={styles.crumbs}>
    <Link href="/dashboard">Route 53</Link>
    {segments.map((segment, index) => {
      const href = "/" + segments.slice(0, index + 1).join("/");
      if (segments[2] === "records" && index > 1 && index < segments.length - 1) return null;
      const label = (override?.href === href ? override.text : labels[href]) ??
        destinations.find(item => item.href === href)?.text ??
        (href === "/hosted-zones/create" ? "Create hosted zone"
          : segments[2] === "records" ? (segment === "create" ? "Create record" : "Edit record")
          : segment === "edit" ? "Edit" : segment);
      return <span key={href}><i aria-hidden="true">/</i>{index === segments.length - 1
        ? <strong aria-current="page">{label}</strong> : <Link href={href}>{label}</Link>}</span>;
    })}
  </nav>;
}
