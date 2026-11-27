import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const projectsPath = path.join(ROOT, "src/data/projects.json");
const outPath = path.join(ROOT, "public/cms-sync.js");

const projects = JSON.parse(fs.readFileSync(projectsPath, "utf8"));

const js = `// Auto-generated from src/data/projects.json via "npm run build"
(function(){
  var DATA = ${JSON.stringify(projects)};
  var syncing = false;
  function apply() {
    if (syncing) return;
    syncing = true;
    try {
      var m = new Map();
      for (var i = 0; i < DATA.length; i++) {
        m.set("cms-" + (DATA[i].id || i), DATA[i]);
      }
      window.__pfProjects = m;
      window.dispatchEvent(new Event("pf-projects"));
    } finally {
      syncing = false;
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function(){ setTimeout(apply, 60); });
  } else {
    setTimeout(apply, 60);
  }
  window.addEventListener("load", function(){ setTimeout(apply, 120); });
})();
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, js, "utf8");
console.log(`✅ Synced ${projects.length} projects -> public/cms-sync.js`);
