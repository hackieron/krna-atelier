// Renders the atelier page's still 3D pictures from art/3d/phone/plates on
// the running Vite dev server (npm run dev) and saves them as PNGs in
// art/renders. scripts/make-atelier-art.py then turns them into the
// webp files in src/assets/atelier.
//
//   node scripts/render-atelier.cjs [name ...]     (default: every plate)
//
// WebGL runs on the CPU (SwiftShader), so a 2x plate takes a little while.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const ORIGIN = process.env.ATELIER_DEV ?? "http://localhost:5173/krna-atelier/";
const OUT = path.join(__dirname, "..", "art", "renders");

// name -> query. Chapter plates are 16:9 at 2x; the poster is transparent.
const plates = {
  "hero-poster": "kind=lineup&bg=none&w=1280&h=566&scale=2&shots=inventory/01-my-items,datemate/04-home,datemate/01-welcome,datemate/07-explore-map,inventory/02-items-map",
  "hero-poster-sm": "kind=lineup&bg=none&w=390&h=420&scale=2&shots=datemate/04-home,datemate/01-welcome,datemate/07-explore-map",
  "dm-home": "kind=flatlay&variant=row&w=1600&h=900&scale=2&shots=datemate/04-home,datemate/05-home-quick-actions,datemate/06-home-nearby-and-past",
  "dm-explore": "kind=flatlay&variant=fan&w=1600&h=900&scale=2&tone=%23e8e0d2&shots=datemate/08-place-details,datemate/07-explore-map,datemate/09-saved-spots",
  "dm-plans": "kind=flatlay&variant=step&w=1600&h=900&scale=2&tone=%23e2d9c9&shots=datemate/18-plan-schedule,datemate/19-plan-stops,datemate/20-plan-route",
  "dm-ai": "kind=flatlay&variant=loose&w=1600&h=900&scale=2&tone=%23e6decf&shots=datemate/17-ai-planner-options,datemate/26-ai-planning,datemate/27-ai-result",
  "inventory": "kind=flatlay&variant=column&w=1000&h=1360&scale=2&tone=%233a302a&exposure=1.15&shots=inventory/03-item-details,inventory/01-my-items,inventory/05-discover",
  "stack": "kind=exploded&w=1000&h=1360&scale=2&shots=datemate/22-new-plan",
  "menu-card": "kind=single&w=640&h=400&scale=2&shots=datemate/01-welcome",
  "workflow": "kind=staircase&w=1000&h=1360&scale=2&icons=ui-clipboard-list,ui-palette,ui-wrench,ui-search-check,ui-book-open,ui-rocket",
  "tiles": "kind=tiles&w=1000&h=1360&scale=2&cols=4&icons=react,typescript,javascript,expo,react-query-icon,maplibre,php,laravel,mysql,postgres,redis,git-icon,docker,visual-studio-code,postman,claude",
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(plates);
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  for (const name of names) {
    const query = plates[name];
    if (!query) throw new Error(`no plate called ${name}`);
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
    page.on("pageerror", (e) => console.error(name, e.message));
    const t = Date.now();
    await page.goto(`${ORIGIN}art/3d/phone/plates/index.html?${query}`);
    await page.waitForFunction(() => window.__PLATE_READY__ === true, null, { timeout: 300000 });
    const data = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/png"));
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data.split(",")[1], "base64"));
    console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(1)}s`);
    await page.close();
  }
  await browser.close();
})();
