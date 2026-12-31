import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const webDir = resolve(root, "www");

const files = [
  "index.html",
  "premium-theme.css",
  "app-v6.js",
  "backend.js",
  "profile-edit-v1.js",
  "route-discovery-v1.js",
  "account-v7.js",
  "operator-portal.js",
  "admin-dashboard.js",
  "operator-demo.js",
  "buslens-assistant.js"
];

await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });

for (const file of files) {
  await cp(resolve(root, file), resolve(webDir, file));
}

await cp(resolve(root, "assets"), resolve(webDir, "assets"), {
  recursive: true
});

console.log(`Copied ${files.length} app files and assets into www/.`);
