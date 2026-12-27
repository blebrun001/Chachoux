import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath.slice(4) + "/" + f.name)
  .map((path) => "." + path)
  .sort();
const hash = createHash("sha256");
for (const file of files)
  hash.update(file).update(readFileSync("dist/" + file));
const source = readFileSync("scripts/worker.js", "utf8");
hash.update(source);
writeFileSync(
  "dist/sw.js",
  'const version="chachoux-' +
    hash.digest("hex").slice(0, 16) +
    '", files=' +
    JSON.stringify(files) +
    ";\n" +
    source,
);
