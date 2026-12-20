// Ensures the @ast-grep native addon can load on Windows by placing the
// required VC++ runtime DLL next to the native .node file.
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const targetDir = path.join(root, "node_modules", "@ast-grep", "napi-win32-x64-msvc");
const nativeDir = path.join(root, "native");

if (process.platform !== "win32" || process.arch !== "x64") {
  process.exit(0);
}
if (!fs.existsSync(targetDir)) {
  process.exit(0);
}
for (const name of ["vcruntime140.dll", "msvcp140.dll"]) {
  const src = path.join(nativeDir, name);
  const dst = path.join(targetDir, name);
  if (fs.existsSync(src) && !fs.existsSync(dst)) {
    fs.copyFileSync(src, dst);
  }
}
process.exit(0);
