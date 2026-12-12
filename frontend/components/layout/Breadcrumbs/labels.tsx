"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Label = { href: string; text: string };
const LabelContext = createContext<{
  label?: Label;
  setLabel: (label?: Label) => void;
}>({ setLabel: () => {} });

export function BreadcrumbLabelProvider({ children }: { children: ReactNode }) {
  const [label, setLabel] = useState<Label>();
  return <LabelContext.Provider value={{ label, setLabel }}>{children}</LabelContext.Provider>;
}

export function useBreadcrumbLabel() {
  return useContext(LabelContext).label;
}

export function BreadcrumbLabel({ href, text }: Label) {
  const { setLabel } = useContext(LabelContext);
  useEffect(() => {
    setLabel({ href, text });
    return () => setLabel(undefined);
  }, [href, text, setLabel]);
  return null;
}
