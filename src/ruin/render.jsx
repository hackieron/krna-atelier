// Renders the ruin page's body to static HTML for scripts/vite-atelier.js.
// The classic page's address comes from the body marker in index.html
// (classic=%BASE_URL%classic/); the plugin fills in %BASE_URL%.
import { renderToStaticMarkup } from "react-dom/server";
import Ruin from "../Ruin.jsx";

export function render({ classic = "%BASE_URL%classic/" } = {}) {
  return renderToStaticMarkup(<Ruin classic={classic} />);
}
