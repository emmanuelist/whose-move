import { agentFiles, publish } from "@/lib/agent-files";
import { CONVEYANCERS, findConveyancer } from "@/lib/conveyancers";

export const generateStaticParams = () =>
  CONVEYANCERS.flatMap((c) => Object.keys(agentFiles(c)).map((path) => ({ firm: c.slug, file: path.split("/") })));

export async function GET(_request: Request, { params }: RouteContext<"/firms/[firm]/[...file]">) {
  const { firm, file } = await params;
  const conveyancer = findConveyancer(firm);
  const files = conveyancer && agentFiles(conveyancer);
  const path = file.join("/");
  if (!files || !Object.hasOwn(files, path)) return new Response("Not found", { status: 404 });
  return publish(files[path]);
}
