"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@cloudscape-design/components/icon";
import TopBar from "../TopBar/TopBar";
import Sidebar from "../Sidebar/Sidebar";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import { BreadcrumbLabelProvider } from "../Breadcrumbs/labels";
import Footer from "../Footer/Footer";
import ConsoleTheme from "./ConsoleTheme";
import { ContextPanelSlots } from "./ContextPanel";
import styles from "./ConsoleLayout.module.css";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const pathname = usePathname();
  const creating = pathname === "/hosted-zones/create" || (pathname.includes("/records/") && pathname.endsWith("/create"));
  const sidebarOpen = creating ? createOpen : open;
  const setSidebar = creating ? setCreateOpen : setOpen;
  const toggle = () => setSidebar(!(sidebarOpen ?? window.matchMedia("(min-width: 761px)").matches));
  return <BreadcrumbLabelProvider><div className={styles.shell}>
    <ConsoleTheme />
    <TopBar />
    <ContextPanelSlots key={pathname}>{(toolbar, panel) => <>
      <div className={styles.trail}>
        <button aria-label="Toggle Route 53 navigation" aria-controls="service-navigation" className={styles.toggle}
          data-sidebar={sidebarOpen ?? "auto"} onClick={toggle}><Icon name="side-bar" /></button>
        <Breadcrumbs />
        <div ref={toolbar} className={styles.utilities} />
      </div>
      <div className={styles.workspace} data-open={sidebarOpen ?? undefined}>
        <aside className={styles.sidebar} id="service-navigation"><Sidebar close={() => setSidebar(false)} onNavigate={() => {
          if (window.matchMedia("(max-width: 760px)").matches) setSidebar(false);
        }} /></aside>
        <main>{children}</main>
        <div ref={panel} className={styles.panelSlot} />
      </div>
    </>}</ContextPanelSlots>
    <Footer />
  </div></BreadcrumbLabelProvider>;
}
