import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const projectsPath = path.join(ROOT, "src/data/projects.json");
const outPath = path.join(ROOT, "public/cms-sync.js");

const projects = JSON.parse(fs.readFileSync(projectsPath, "utf8"));

const js = `// Auto-generated from src/data/projects.json via "npm run build"
(function(){
  var DATA = ${JSON.stringify(projects)};
  var m = new Map();
  for (var i = 0; i < DATA.length; i++) {
    m.set("cms-" + (DATA[i].id || i), DATA[i]);
  }
  // Lock map so legacy <ProjectData> mounts cannot append duplicate entries
  m.set = function() { return m; };
  m.delete = function() { return false; };
  m.clear = function() {};
  window.__pfProjects = m;

  function notify() {
    window.__pfProjects = m;
    window.dispatchEvent(new Event("pf-projects"));
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function(){ setTimeout(notify, 60); });
  } else {
    setTimeout(notify, 60);
  }
  window.addEventListener("load", function(){ setTimeout(notify, 120); });
})();
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, js, "utf8");
console.log(`✅ Synced ${projects.length} projects (locked, deduplicated) -> public/cms-sync.js`);
