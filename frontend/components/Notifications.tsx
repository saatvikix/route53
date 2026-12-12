import Flashbar, { type FlashbarProps } from "@cloudscape-design/components/flashbar";

export default function Notifications({ items }: Pick<FlashbarProps, "items">) {
  return <Flashbar items={items.map(item => ({
    ...item,
    ariaRole: item.ariaRole ?? (item.type === "error" ? "alert" : "status"),
    dismissLabel: item.dismissLabel ?? "Dismiss notification",
  }))} />;
}
