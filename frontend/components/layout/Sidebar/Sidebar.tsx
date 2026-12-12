"use client";
import SideNavigation from "@cloudscape-design/components/side-navigation";
import Icon from "@cloudscape-design/components/icon";
import { usePathname, useRouter } from "next/navigation";
import { items } from "./navigation";
import styles from "./Sidebar.module.css";

export default function Sidebar({ close, onNavigate }: { close: () => void; onNavigate: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  return <nav aria-label="Route 53 navigation" className={styles.nav}>
    <div className={styles.heading}>Route 53
      <button aria-label="Collapse navigation" onClick={close}><Icon name="angle-left" /></button>
    </div>
    <SideNavigation items={items} activeHref={"/" + pathname.split("/")[1]} onFollow={event => {
      event.preventDefault();
      router.push(event.detail.href);
      onNavigate();
    }} />
  </nav>;
}
