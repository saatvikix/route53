"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Icon, { type IconProps } from "@cloudscape-design/components/icon";
import { destinations } from "../Sidebar/navigation";
import styles from "./TopBar.module.css";

const utilities: [string, IconProps.Name, string][] = [
  ["CloudShell", "command-prompt", "CloudShell is unavailable in the demo console."],
  ["Notifications", "notification", "No notifications to display."],
  ["Support", "support", "Route 53 console support"],
  ["Settings", "settings", "Appearance: Light"],
];

export default function TopBar() {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const results = destinations.filter(item => item.text.toLowerCase().includes(query.trim().toLowerCase()));
  return <header className={styles.bar}>
    <Link aria-label="AWS console home" href="/dashboard" className={styles.brand}>aws</Link>
    <button className={styles.spark} aria-label="Search console services" onClick={() => search.current?.focus()}><Icon name="gen-ai" /></button>
    <button aria-label="Services" popoverTarget="services"><Icon name="grid-view" /></button>
    <div id="services" popover="auto" className={styles.services}>
      <h3>Services</h3><Link href="/dashboard" onClick={event => event.currentTarget.parentElement?.hidePopover()}>Route 53</Link>
    </div>
    <div className={styles.search}>
      <Icon name="search" /><input ref={search} aria-label="Search console" placeholder="Search" value={query}
        onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Escape") setQuery(""); }} />
      {query && <div className={styles.results}>
        {results.length ? results.map(item => <Link key={item.href} href={item.href} onClick={() => setQuery("")}>{item.text}</Link>) : "No matching services"}
      </div>}
    </div>
    <div className={styles.utilities}>{utilities.map(([label, icon, message]) =>
      <div key={icon}><button aria-label={label} popoverTarget={"utility-" + icon}><Icon name={icon} /></button>
        <div id={"utility-" + icon} popover="auto" className={styles.panel}><h3>{label}</h3>{message}</div></div>
    )}</div>
    <button popoverTarget="region" className={styles.region}>Global <Icon name="caret-down-filled" size="small" /></button>
    <div id="region" popover="auto" className={styles.panel}><h3>Region</h3>Route 53 is a global service.</div>
    <button popoverTarget="account" className={styles.account}><strong>Demo Account (123456789012) ▾</strong><span>Demo Operator</span></button>
    <div id="account" popover="auto" className={styles.panel}>
      <h3>Free plan status</h3>
      <div className={styles.stats}><div>Credits remaining<b>$100.00 USD</b></div><div>Days remaining<b>180 days</b></div></div>
      <p>Your free plan ends when the trial expires or your credits run out.</p>
      <hr/><strong>Account ID</strong><p>1234-5678-9012</p><strong>Account name</strong><p>Demo Account</p>
    </div>
  </header>;
}
