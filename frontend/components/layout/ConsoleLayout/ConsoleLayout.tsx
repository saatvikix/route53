"use client";
import { useState } from "react";
import Icon from "@cloudscape-design/components/icon";
import TopBar from "../TopBar/TopBar";
import Sidebar from "../Sidebar/Sidebar";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";
import Footer from "../Footer/Footer";
import styles from "./ConsoleLayout.module.css";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<boolean | null>(null);
  const toggle = () => setOpen(value => !(value ?? window.matchMedia("(min-width: 761px)").matches));
  return <div className={styles.shell}>
    <TopBar />
    <div className={styles.trail}>
      <button aria-label="Toggle Route 53 navigation" aria-controls="service-navigation" className={styles.toggle} onClick={toggle}><Icon name="side-bar" /></button>
      <Breadcrumbs />
    </div>
    <div className={styles.workspace} data-open={open ?? undefined}>
      <aside id="service-navigation"><Sidebar close={() => setOpen(false)} onNavigate={() => {
        if (window.matchMedia("(max-width: 760px)").matches) setOpen(false);
      }} /></aside>
      <main>{children}</main>
    </div>
    <Footer />
  </div>;
}
