import ConsoleLayout from "@/components/layout/ConsoleLayout/ConsoleLayout";
import SessionGate from "@/features/auth/SessionGate";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionGate><ConsoleLayout>{children}</ConsoleLayout></SessionGate>;
}
