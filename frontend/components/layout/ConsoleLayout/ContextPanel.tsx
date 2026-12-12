"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Button from "@cloudscape-design/components/button";
import Icon from "@cloudscape-design/components/icon";
import styles from "./ConsoleLayout.module.css";

type PanelContext = {
  setOwner: React.Dispatch<React.SetStateAction<string | null>>;
  setOpen: (open: boolean) => void;
  target: HTMLElement | null;
};
const Context = createContext<PanelContext | null>(null);

export function ContextPanelSlots({ children }: {
  children: (toolbar: (node: HTMLDivElement | null) => void, panel: (node: HTMLDivElement | null) => void) => ReactNode;
}) {
  const [owner, setOwner] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const expanded = owner !== null && open;
  return <Context.Provider value={{ setOwner, setOpen, target }}>
    {children(setToolbar, setPanel)}
    {toolbar && createPortal(<>
      <button ref={toggle} className={styles.toggle} data-active={expanded} aria-label={expanded ? "Close panel" : "Open panel"}
        aria-expanded={expanded} aria-controls={expanded ? "resource-details-panel" : undefined}
        disabled={owner === null} title={owner === null ? "Details are available on resource tables" : expanded ? "Close panel" : "Open panel"}
        onClick={() => setOpen(!open)}><Icon name="view-vertical" /></button>
      <Button variant="icon" iconName="status-info" ariaLabel="Help panel" disabled disabledReason="Help panel is unavailable." />
      <Button variant="icon" iconName="convert-code" ariaLabel="Console-to-code" disabled disabledReason="Console-to-code is unavailable." />
    </>, toolbar)}
    {expanded && panel && createPortal(<aside id="resource-details-panel" aria-label="Resource details" className={styles.detailsPanel}>
      <div className={styles.panelClose}><Button variant="icon" iconName="angle-right" ariaLabel="Collapse details panel"
        onClick={() => { setOpen(false); toggle.current?.focus(); }} /></div>
      <div ref={setTarget} />
    </aside>, panel)}
  </Context.Provider>;
}

export function useContextPanel() {
  const context = useContext(Context);
  const id = useId();
  const setOwner = context?.setOwner;
  useEffect(() => {
    setOwner?.(id);
    return () => setOwner?.(owner => owner === id ? null : owner);
  }, [setOwner, id]);
  return {
    openPanel: () => context?.setOpen(true),
    renderPanel: (children: ReactNode) => context?.target ? createPortal(children, context.target) : null,
  };
}

export function PanelFields({ fields }: { fields: [string, ReactNode][] }) {
  return <dl className={styles.panelFields}>{fields.map(([label, value]) => <div key={label}>
    <dt>{label}</dt><dd>{value ?? "—"}</dd>
  </div>)}</dl>;
}
