// Runs the conveyancers' sites on this computer, each at its own address, as they are online.
//   pnpm build && pnpm start        in one terminal
//   node tests/local-sites.mjs      in another, then open http://localhost:4101
// Port 4199 passes model requests to a local Ollama with thinking turned off, so the
// assistant can be tried without an online key: set the provider URL to
// http://localhost:4199/v1 and the model to one Ollama has.
import http from "node:http";
import { CONVEYANCERS } from "../src/lib/conveyancers.ts";

const APP = Number(process.env.PORT ?? 3000);
const MODEL_HOST = "127.0.0.1:11434";

const forward = (request, response, { port, host, body }) => {
  const headers = { ...request.headers, host };
  if (body) headers["content-length"] = Buffer.byteLength(body);
  const upstream = http.request({ host: "127.0.0.1", port, path: request.url, method: request.method, headers }, (reply) => {
    response.writeHead(reply.statusCode, body ? { ...reply.headers, "access-control-allow-origin": "*" } : reply.headers);
    reply.pipe(response);
  });
  upstream.on("error", () => response.headersSent || response.writeHead(502).end("Is the app or the model running?"));
  response.on("close", () => upstream.destroy());
  if (body) upstream.end(body);
  else request.pipe(upstream);
};

CONVEYANCERS.forEach(({ slug, name }, index) => {
  const port = 4101 + index;
  http
    .createServer((request, response) => forward(request, response, { port: APP, host: `${slug}.localhost` }))
    .listen(port, "localhost", () => console.log(`${name}: http://localhost:${port}`));
});

http
  .createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      return response
        .writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" })
        .end();
    }
    let text = "";
    for await (const chunk of request) text += chunk;
    const body = text && JSON.stringify({ ...JSON.parse(text), reasoning_effort: "none" });
    forward(request, response, { port: 11434, host: MODEL_HOST, body });
  })
  .listen(4199, "localhost", () => console.log("Local model: http://localhost:4199/v1"));
