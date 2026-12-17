import { fileURLToPath, URL } from "node:url";
import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import atelier from "./scripts/vite-atelier.js";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

// The share tags need the site's full address. The deploy workflow passes
// the one Pages reports (it follows a rename or a custom domain); locally it
// is the current Pages address. Vite fills it into the HTML as
// %VITE_SITE_URL%.
process.env.VITE_SITE_URL ??= "https://hackieron.github.io/krna-atelier";

export default defineConfig({
  // atelier() renders the pages' React (src/Ruin.jsx, src/Classic.jsx) into
  // their HTML as static markup; see scripts/vite-atelier.js.
  plugins: [react(), atelier({ alias })],
  // The deploy workflow passes the Pages path (BASE_PATH, "" on a custom
  // domain); locally the site is served under the repository's name.
  base: process.env.BASE_PATH !== undefined ? `${process.env.BASE_PATH}/` : "/krna-atelier/",
  resolve: { alias },
  // The one big chunk is Three.js for the ruin's walk. Two pages: the ruin
  // walk (index.html, the home page) and the 2D ruin, the classic page
  // (classic/index.html), which needs no WebGL.
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        classic: fileURLToPath(new URL("./classic/index.html", import.meta.url)),
      },
    },
  },
});
