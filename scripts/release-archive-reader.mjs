import { createRequire } from "node:module";
import { posix, win32 } from "node:path";
import { parentPort, workerData } from "node:worker_threads";

const { path, cache, integrity, npmCli } = workerData;
// npm publish uses its bundled pacote to prepare a tarball's manifest.
const npm = createRequire(npmCli);
const pacote = npm("pacote");
const tar = createRequire(npm.resolve("pacote"))("tar");

// npm strips the first path component when it unpacks. Inspect the effective
// PAX paths as well, so the archive cannot select its manifest by entry order.
let manifests = 0;
let canonical = true;
await tar.t({
  file: path, strict: true,
  filter(name, entry) {
    const rest = name.replaceAll("\\", "/").split("/").slice(1).join("/");
    const relative = rest.slice(win32.parse(rest).root.length);
    const target = posix.resolve("/", relative).replace(/[ .]+$/, "").toLowerCase();
    if (target === "/package.json") {
      manifests++;
      canonical &&= name === "package/package.json" && ["File", "OldFile"].includes(entry.type);
    }
    return false;
  },
});
if (manifests !== 1 || !canonical) throw new Error("archive must contain exactly one canonical package manifest");
const { name, version } = await pacote.manifest(path, {
  cache, integrity, fullMetadata: true, fullReadJson: true, ignoreScripts: true, offline: true,
});
parentPort.postMessage({ name, version });
