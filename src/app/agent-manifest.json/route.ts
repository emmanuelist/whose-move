import { moverFiles, publish } from "@/lib/agent-files";

export const GET = () => publish(moverFiles["agent-manifest.json"]());
