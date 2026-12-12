import Icon from "@cloudscape-design/components/icon";
import styles from "./Footer.module.css";

const links = ["CloudShell", "Agent Toolkit for AWS", "Feedback", "Console Mobile App", "Privacy", "Terms", "Cookie preferences"];
export default function Footer() {
  return <footer className={styles.footer}>{links.map((label, index) =>
    <div key={label} className={index === 4 ? styles.legal : undefined}>
      {index === 4 && <small>© 2026, Amazon Web Services, Inc. or its affiliates.</small>}
      <button popoverTarget={"footer-" + index}>{index < 2 && <Icon name="command-prompt" size="small" />} {label}</button>
      <div id={"footer-" + index} popover="auto" className={styles.notice}><strong>{label}</strong><p>This utility is unavailable in the demo console.</p></div>
    </div>
  )}</footer>;
}
