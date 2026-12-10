
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const standalone = ".next/standalone";

if (!existsSync(join(standalone, "server.js"))) {
  throw new Error("Standalone server was not generated.");
}

const staticDestination = join(standalone, ".next/static");

mkdirSync(staticDestination, { recursive: true });

cpSync(".next/static", staticDestination, {
  recursive: true,
  force: true,
});

if (existsSync("public")) {
  cpSync("public", join(standalone, "public"), {
    recursive: true,
    force: true,
  });
}

console.log("Standalone deployment assets prepared successfully.");
