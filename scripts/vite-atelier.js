// The page (index.html) is written in React (src/Atelier.jsx, with its
// content from src/data.js), but it ships as plain, finished HTML rather
// than a React app: the taste kit in public/kit runs over static markup,
// and the page reads complete with scripts off.
//
// This plugin fills the page's <!--atelier:body--> marker with
// renderToStaticMarkup(<Atelier />) before Vite processes the HTML, so the
// images and icons it names are picked up, hashed and given the base path
// like any other asset. In dev it renders through the running dev server
// (edits show on reload); in a build it starts a small middleware-mode
// server of its own for the one render and closes it afterwards.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";

const MARKER = "<!--atelier:body-->";
const ENTRY = "/src/render.jsx";

export default function atelier({ alias } = {}) {
  let config;
  let devServer = null;

  async function render() {
    if (devServer) {
      const mod = await devServer.ssrLoadModule(ENTRY);
      return mod.render();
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
      const mod = await server.ssrLoadModule(ENTRY);
      return mod.render();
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
        if (!html.includes(MARKER)) return html;
        return html.replace(MARKER, await render());
      },
    },
  };
}
