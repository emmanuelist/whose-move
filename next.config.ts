import type { NextConfig } from "next";
import { CONVEYANCERS } from "./src/lib/conveyancers";

// Each conveyancer's site has its own address, such as whose-move-alder-finch.vercel.app.
// Only that site's own paths are mapped; shared files such as /runtime are served as they are.
const onOwnAddress = (source: string, path: string) =>
  CONVEYANCERS.map(({ slug }) => ({
    source,
    has: [{ type: "host" as const, value: `(?:whose-move-)?${slug}\\.(?:vercel\\.app|localhost)` }],
    destination: `/firms/${slug}${path}`,
  }));

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // These files change only when the site is published again, so a browser may keep them for a while.
  headers: async () => [{ source: "/:folder(runtime|conveyancer|mover)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=600" }] }],
  rewrites: async () => ({
    beforeFiles: [
      ...onOwnAddress("/", ""),
      ...onOwnAddress("/:file(record|permission|client|[a-z-]+\\.json|[a-z_]+\\.network\\.json|site-actions\\.js)", "/:file"),
      ...onOwnAddress("/bridge/:file", "/bridge/:file"),
    ],
    afterFiles: [],
    fallback: [],
  }),
};

export default nextConfig;
