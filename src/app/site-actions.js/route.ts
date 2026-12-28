import { moverFiles, publish } from "@/lib/agent-files";

export const GET = () => publish(moverFiles["site-actions.js"]());
