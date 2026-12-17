// The pages are written in React (src/Atelier.jsx and src/Ruin.jsx, with
// their content from src/data.js), but they ship as plain, finished HTML
// rather than React apps: the taste kit in public/kit runs over static
// markup, and every page reads complete with scripts off.
//
// This plugin fills a page's body marker with its render before Vite
// processes the HTML: <!--atelier:body--> with src/render.jsx and
// <!--ruin:body--> with src/ruin/render.jsx. A marker can carry options for
// its render as key=value words (<!--ruin:body classic=%BASE_URL%classic/-->).
// Rendering before Vite means the
// images and icons it names are picked up, hashed and given the base path
// like any other asset. In dev it renders through the running dev server
// (edits show on reload); in a build it starts a small middleware-mode
// server of its own for the one render and closes it afterwards.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const ENTRIES = { atelier: "/src/render.jsx", ruin: "/src/ruin/render.jsx" };
const MARKER = /<!--(\w+):body((?:\s+[\w-]+=\S+?)*)\s*-->/;

export default function atelier({ alias } = {}) {
  let config;
  let devServer = null;

  async function render(entry, options) {
    if (devServer) {
      const mod = await devServer.ssrLoadModule(entry);
      return mod.render(options);
    }
    const server = await createServer({
      configFile: false,
      root: config.root,
      base: config.base,
      logLevel: "error",
      plugins: [react()],
      resolve: { alias },
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "custom",
    });
    try {
      const mod = await server.ssrLoadModule(entry);
      return mod.render(options);
    } finally {
      await server.close();
    }
  }

  return {
    name: "atelier-prerender",
    configResolved(resolved) {
      config = resolved;
    },
    configureServer(server) {
      devServer = server;
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html) {
        const m = html.match(MARKER);
        if (!m || !ENTRIES[m[1]]) return html;
        const options = Object.fromEntries((m[2] ?? "").trim().split(/\s+/).filter(Boolean).map((kv) => kv.split("=")));
        // Vite fills %BASE_URL% in the page before this hook runs, so the
        // render's own uses of it are filled here
        const body = (await render(ENTRIES[m[1]], options)).replaceAll("%BASE_URL%", config.base);
        return html.replace(m[0], () => body);
      },
    },
  };
}
