import { moverFiles, publish } from "@/lib/agent-files";

export const GET = () => publish(moverFiles["whose_move.network.json"]());
