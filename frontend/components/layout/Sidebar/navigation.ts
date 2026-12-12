import type { SideNavigationProps } from "@cloudscape-design/components/side-navigation";

function link(text: string, href?: string): SideNavigationProps.Link {
  return { type: "link", text, href: href ?? "/" + text.toLowerCase().replaceAll(" ", "-") };
}

const primary = ["Dashboard", "Hosted zones", "Health checks", "Profiles"].map(text => link(text));
const groups: SideNavigationProps.Section[] = [
  { type: "section", text: "Global Resolver", items: [link("Global resolvers", "/resolver"), link("Shared DNS views")] },
  { type: "section", text: "VPC Resolver", items: ["VPCs", "Inbound endpoints", "Outbound endpoints", "Rules", "Query logging", "Outposts"].map(text => link(text)) },
  { type: "section", text: "Domains", items: [link("Registered domains"), link("Requests")] },
  { type: "section", text: "IP-based routing", items: [link("CIDR collections")] },
  { type: "section", text: "Traffic flow", items: [link("Traffic policies"), link("Policy records")] },
];
const additional = [link("DNS Firewall"), link("Application Recovery Controller")];
export const items: SideNavigationProps.Item[] = [...primary, ...groups, { type: "divider" }, ...additional];
export const destinations = [...primary, ...groups.flatMap(group => group.items.filter(item => item.type === "link")), ...additional];
