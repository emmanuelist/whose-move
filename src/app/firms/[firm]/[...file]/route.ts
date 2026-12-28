import { agentFiles } from "@/lib/agent-files";
import { CONVEYANCERS, findConveyancer } from "@/lib/conveyancers";

export const generateStaticParams = () =>
  CONVEYANCERS.flatMap((c) => Object.keys(agentFiles(c)).map((path) => ({ firm: c.slug, file: path.split("/") })));

export async function GET(_request: Request, { params }: RouteContext<"/firms/[firm]/[...file]">) {
  const { firm, file } = await params;
  const conveyancer = findConveyancer(firm);
  const files = conveyancer && agentFiles(conveyancer);
  const path = file.join("/");
  if (!files || !Object.hasOwn(files, path)) return new Response("Not found", { status: 404 });
  // Other websites' pages read these files, so any origin may.
  return new Response(files[path].body, {
    headers: {
      "Content-Type": files[path].type,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
