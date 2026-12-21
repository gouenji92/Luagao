import { Operations } from "@/components/Operations";
import { MonitorWorkspace } from "@/components/MonitorWorkspace";

export default function HomePage() {
  return process.env.LUAGAO_LOCAL === "1" && process.env.STATIC_EXPORT !== "1" ? <Operations /> : <MonitorWorkspace />;
}
