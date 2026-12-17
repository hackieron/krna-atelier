// Renders the classic page's body (src/Classic.jsx) to static HTML for
// scripts/vite-atelier.js.
//
// Asset paths are written as root paths ("/src/assets/...", "/icons/...").
// Vite treats them like any path in an HTML entry: in dev it adds the base,
// in a build it hashes the file and adds the base.
import { renderToStaticMarkup } from "react-dom/server";
import Classic from "../Classic.jsx";

export function render() {
  const asset = (path) => `/${path}`;
  return renderToStaticMarkup(<Classic asset={asset} />);
}
