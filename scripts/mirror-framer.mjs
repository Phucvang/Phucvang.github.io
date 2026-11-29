import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUB = path.join(ROOT, "public");
const SRC_DATA = path.join(ROOT, "src/data");
const SRC_COMP = path.join(ROOT, "src/components");
const ORIGIN = "https://phucvang.framer.website";
const TARGET_ORIGIN = "https://phucvang.space";
const FC_HOST = "https://framerusercontent.com/";

fs.mkdirSync(PUB, { recursive: true });

// Remove legacy folder-index HTML files & old _fc cache dir so Cloudflare Pages serves fresh /_assets/* & exact slashless routes
for (const oldDir of ["playground", "about", "contact", "work", "_fc"]) {
  fs.rmSync(path.join(PUB, oldDir), { recursive: true, force: true });
}

const rawCms = JSON.parse(fs.readFileSync(path.join(SRC_DATA, "cms_projects.raw.json"), "utf8"));
const fieldById = Object.fromEntries(rawCms.fields.map((f) => [f.id, f.name]));
const publishedItems = rawCms.items.filter((it) => !it.draft);

// Discover ALL live /work/:slug routes directly from Framer's sitemap.xml so no project is ever missed!
const slugSet = new Set(publishedItems.map((it) => it.slug));
try {
  const smRes = await fetch(`${ORIGIN}/sitemap.xml`, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (smRes.ok) {
    const smXml = await smRes.text();
    for (const m of smXml.matchAll(/<loc>https?:\/\/[^/]+\/work\/([^<\s/]+)<\/loc>/g)) {
      slugSet.add(m[1]);
    }
  }
} catch {}

const routes = [
  { route: "/", outFile: "index.html" },
  { route: "/playground", outFile: "playground.html" },
  { route: "/about", outFile: "about.html" },
  ...Array.from(slugSet).map((slug) => ({
    route: `/work/${slug}`,
    outFile: `work/${slug}.html`,
  })),
];

const assetQueue = new Set();
const downloaded = new Map();

function enqueueUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return;
  const cleaned = rawUrl
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "")
    .replace(/[),;'"`\\]+$/g, "");
  if (!cleaned.startsWith(FC_HOST)) return;
  try {
    const u = new URL(cleaned);
    if (u.hostname !== "framerusercontent.com") return;
    if (!u.pathname || u.pathname === "/" || u.pathname.endsWith("/")) return;
    if (!path.extname(u.pathname)) return;
    assetQueue.add(u.pathname);
  } catch {}
}

function extractFcUrls(text) {
  const re = /https:\/\/framerusercontent\.com\/[^\s"'`<>()\\]+/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    enqueueUrl(m[0]);
  }
}

function extractRelativeUrls(text, baseUrlPathname) {
  const baseUrl = `https://framerusercontent.com${baseUrlPathname}`;
  const patterns = [
    /(?:from|import)\s*["'`]((?:\.\.?\/)[^"'`\s]+)["'`]/g,
    /import\s*\(\s*["'`]((?:\.\.?\/)[^"'`\s]+)["'`]\s*\)/g,
    /new\s+URL\(\s*["'`]((?:\.\.?\/)[^"'`\s]+)["'`]\s*,\s*import\.meta\.url\s*\)/g,
    /url\(\s*["'`]?((?:\.\.?\/)[^"'`)\s]+)["'`]?\s*\)/g,
    /["'`]((?:\.\.?\/)[^"'`\s]+\.(?:mjs|js|css|json|framercms|woff2|woff|ttf|otf|png|jpg|jpeg|webp|gif|svg|mp4|webm|mp3|wav))["'`]/g,
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text)) !== null) {
      const rel = m[1];
      if (rel.includes("node_modules/")) continue;
      try {
        const resolved = new URL(rel, baseUrl);
        if (resolved.hostname === "framerusercontent.com" && path.extname(resolved.pathname)) {
          assetQueue.add(resolved.pathname);
        }
      } catch {}
    }
  }
}

function patchJsBundle(txt) {
  let out = txt;
  out = out.replaceAll("https://framerusercontent.com/", "/_assets/");
  out = out.replaceAll("https://events.framer.com/script", "/_assets/__noop");
  out = out.replaceAll("https://framer.com/edit/init.mjs", "/_assets/__noop.mjs");
  out = out.replaceAll("https://framer.com/edit", "/_assets/__noop");
  out = out.replaceAll("14phucs@gmail.com", "hello@phucvang.space");

  // 1. Disable Made in Framer badge hydration in script_main (prevents React #405 & removes badge)
  out = out.replace(
    /\(function\(\)\{X&&i\(\(\)=>\{v\(document\.getElementById\(`__framer-badge-container`\),f\(m,\{\},f\(p\(\(\)=>import\(`\.\/[^`]+`\)\)\)\)\)\}\)\}\)\(\)/g,
    'document.getElementById("__framer-badge-container")?.remove()'
  );

  // 2. Fix new URL(rel, base) inside CMS collection module + replace ?range= server call with static .framercms memory slicer
  out = out.replace(
    /new URL\(`\.\/([^`]+\.framercms)`,`\/_assets\/modules\/([^`]+)\/[^`/]+\.js`\)\.href\.replace\(`\/modules\/`,`\/cms\/`\)/g,
    "`${location.origin}/_assets/modules/$2/$1`"
  );
  out = out.replace(
    /async function ([a-zA-Z_$][\w$]*)\(e,t\)\{let n=[a-zA-Z_$][\w$]*\(t\),r=\[\],i=0;for\(let e of n\)r\.push\(`\$\{e\.from\}-\$\{e\.to-1\}`\),i\+=e\.to-e\.from;let a=new URL\(e\),o=r\.join\(`,\s*`\);a\.searchParams\.set\(`range`,o\);let s=await [a-zA-Z_$][\w$]*\(a\);if\(s\.status!==200\)throw Error\(`Request failed: \$\{s\.status\} \$\{s\.statusText\}`\);let c=await s\.arrayBuffer\(\),l=new Uint8Array\(c\);if\(l\.length!==i\)throw Error\(`Request failed: Unexpected response length`\);let u=new [a-zA-Z_$][\w$]*,d=0;for\(let e of n\)\{let t=e\.to-e\.from,n=d\+t,r=l\.subarray\(d,n\);u\.write\(e\.from,r\),d=n\}return t\.map\(e=>u\.read\(e\.from,e\.to-e\.from\)\)\}/g,
    'const __cmsCache=new Map();async function $1(e,t){let p=__cmsCache.get(e);if(!p){p=fetch(e).then(r=>{if(!r.ok)throw Error("CMS fetch "+r.status);return r.arrayBuffer()}).then(b=>new Uint8Array(b));__cmsCache.set(e,p)}let full=await p;return t.map(q=>full.slice(q.from,q.to))}'
  );

  // 3. Allow self-hosted sticker images in PeelableStickers bundles
  out = out.replace(
    /try\{const url=new URL\(value\);if\(url\.origin!=="https:\/\/framerusercontent\.com"\|\|url\.username\|\|url\.password\|\|!url\.pathname\.startsWith\("\/images\/"\)\)return null;return url\.href;\}catch\{return null;\}/g,
    "try{return new URL(value,location.origin).href;}catch{return value;}"
  );
  out = out.replace(
    /try\{let t=new URL\(e\);return t\.origin!==`https:\/\/framerusercontent\.com`\|\|t\.username\|\|t\.password\|\|!t\.pathname\.startsWith\(`\/images\/`\)\?null:t\.href\}catch\{return null\}/g,
    "try{return new URL(e,location.origin).href}catch{return e}"
  );

  // 4. Rewrite binary .framercms JSON URLs to local /_assets/ at decode time
  out = out.replace(
    "readJson(){let e=this.readString();return JSON.parse(e)}",
    'readJson(){let e=this.readString().replaceAll("https://framerusercontent.com/","/_assets/");return JSON.parse(e)}'
  );
  return out;
}

function cleanHtml(html) {
  let out = html;
  out = out.replace(/<!--\s*Made in Framer[^>]*-->\r?\n?/gi, "");
  out = out.replace(/<script\b[^>]*\bsrc="https:\/\/events\.framer\.com\/[^"]*"[^>]*><\/script>/gi, "");
  out = out.replace(/^[ \t]*<div id="__framer-badge-container">[^\r\n]*<\/div>[ \t]*\r?\n?/gm, "");
  out = out.replaceAll("https://framer.com/edit/init.mjs", "/_assets/__noop.mjs");
  out = out.replaceAll("https://framer.com/edit", "/_assets/__noop");
  out = out.replaceAll("14phucs@gmail.com", "hello@phucvang.space");
  const hideStyle = `<style id="pf-clean-host">#__framer-badge-container,.__framer-badge,[class*="__framer-badge"]{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important;width:0!important;height:0!important;overflow:hidden!important}[data-framer-name="Work page"] [data-framer-name="Cover"]{display:none!important}</style>`;
  out = out.replace("</head>", `${hideStyle}\n</head>`);
  out = out.replaceAll("https://framerusercontent.com/", "/_assets/");
  out = out.replaceAll("https:\\/\\/framerusercontent.com\\/", "\\/_assets\\/");
  out = out.replaceAll(ORIGIN, TARGET_ORIGIN);
  out = out.replaceAll("14phucs@gmail.com", "hello@phucvang.space");
  return out;
}

console.log(`Fetching ${routes.length} HTML routes from ${ORIGIN}...`);
const rawHtmlByFile = new Map();

for (const r of routes) {
  const res = await fetch(`${ORIGIN}${r.route}`, {
    headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });
  if (!res.ok) throw new Error(`Failed route ${r.route}: ${res.status}`);
  const html = await res.text();
  extractFcUrls(html);
  rawHtmlByFile.set(r.outFile, html);
}

{
  const res404 = await fetch(`${ORIGIN}/__not_found_404__`);
  const html404 = await res404.text();
  extractFcUrls(html404);
  rawHtmlByFile.set("404.html", html404);
}

extractFcUrls(JSON.stringify(rawCms));
for (const f of fs.readdirSync(SRC_COMP)) {
  if (f.endsWith(".tsx")) {
    extractFcUrls(fs.readFileSync(path.join(SRC_COMP, f), "utf8"));
  }
}

console.log(`Initial asset queue: ${assetQueue.size} files. Crawling recursively...`);
const TEXT_EXTS = new Set([".mjs", ".js", ".css", ".json", ".svg", ".txt", ".map"]);

async function processQueue() {
  const pending = () => Array.from(assetQueue).filter((p) => !downloaded.has(p));
  let batch;
  while ((batch = pending()).length > 0) {
    console.log(`  Downloading batch of ${batch.length} assets...`);
    const CONCURRENCY = 12;
    for (let i = 0; i < batch.length; i += CONCURRENCY) {
      const slice = batch.slice(i, i + CONCURRENCY);
      await Promise.all(
        slice.map(async (pathname) => {
          const decodedPath = decodeURIComponent(pathname);
          const localFile = path.join(PUB, "_assets", decodedPath);
          fs.mkdirSync(path.dirname(localFile), { recursive: true });
          const url = `https://framerusercontent.com${pathname}`;
          const res = await fetch(url);
          if (!res.ok) {
            downloaded.set(pathname, null);
            return;
          }
          const buf = Buffer.from(await res.arrayBuffer());
          const ext = path.extname(decodedPath).toLowerCase();
          const ct = res.headers.get("content-type") || "";
          if (TEXT_EXTS.has(ext) || ct.includes("javascript") || ct.includes("json") || ct.includes("css") || ct.includes("text/")) {
            const rawTxt = buf.toString("utf8");
            extractFcUrls(rawTxt);
            extractRelativeUrls(rawTxt, pathname);
            fs.writeFileSync(localFile, patchJsBundle(rawTxt), "utf8");
          } else {
            fs.writeFileSync(localFile, buf);
          }
          downloaded.set(pathname, localFile);
        })
      );
    }
  }
}

await processQueue();

fs.writeFileSync(path.join(PUB, "_assets/__noop"), "", "utf8");
fs.writeFileSync(path.join(PUB, "_assets/__noop.mjs"), "export const createEditorBar = () => () => null;\nexport default {};\n", "utf8");

for (const [outFile, html] of rawHtmlByFile.entries()) {
  const fullOut = path.join(PUB, outFile);
  fs.mkdirSync(path.dirname(fullOut), { recursive: true });
  let cleaned = cleanHtml(html);
  if (!cleaned.includes('id="main"') && !cleaned.includes("id='main'") && outFile !== "404.html") {
    throw new Error(`CRITICAL: #main missing in ${outFile}!`);
  }
  if (outFile === "index.html") {
    cleaned = cleaned.replace("</body>", `<script src="/cms-sync.js" defer></script>\n</body>`);
  }
  fs.writeFileSync(fullOut, cleaned, "utf8");
}

function toLocalAsset(val) {
  if (!val) return "";
  const u = typeof val === "string" ? val : val.value || val.url || "";
  return u.replaceAll("https://framerusercontent.com/", "/_assets/");
}

const cleanProjects = publishedItems
  .map((it) => {
    const byName = {};
    for (const [fid, fval] of Object.entries(it.fieldData || {})) {
      byName[fieldById[fid] || fid] = fval?.value ?? fval;
    }
    const image = toLocalAsset(byName["Cover"] || byName["Image"]);
    const gallery = ["Image1", "Image2", "Image3", "Image4", "Image5", "Image6", "Image 1", "Image 2", "Image 3", "Image 4", "Image 5", "Image 6"]
      .map((k) => toLocalAsset(byName[k]))
      .filter(Boolean);
    const sections = [
      ["Context", byName["Context"]],
      ["Challenge", byName["Challenge"]],
      ["Approach", byName["Approach"]],
      ["Outcome", byName["Outcome"]],
    ]
      .filter((x) => x[1] && String(x[1]).trim())
      .map(([label, text]) => ({ label, text: String(text) }));

    return {
      id: it.id,
      slug: `/work/${it.slug}`,
      order: Number(byName["Order"] ?? 0),
      title: String(byName["Title"] || it.slug),
      kind: String(byName["Type"] || byName["Category"] || ""),
      desc: String(byName["Description"] || ""),
      launch: String(byName["Launch"] || byName["Year"] || ""),
      role: String(byName["Role"] || ""),
      link: String(byName["LiveLink"] || byName["Live link"] || byName["Link"] || ""),
      image,
      sections,
      gallery: gallery.length ? gallery : image ? [image] : [],
    };
  })
  .sort((a, b) => a.order - b.order);

fs.writeFileSync(path.join(SRC_DATA, "projects.json"), JSON.stringify(cleanProjects, null, 2), "utf8");

console.log(`\n✅ Mirror complete! Total HTML pages: ${rawHtmlByFile.size}, Total self-hosted assets: ${downloaded.size}, Clean CMS projects: ${cleanProjects.length}`);
