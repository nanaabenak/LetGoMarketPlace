
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const standalone = ".next/standalone";

if (!existsSync(join(standalone, "server.js"))) {
  throw new Error("Standalone server was not generated.");
}

// Runtime configuration comes from the environment, not copied build secrets.
for (const file of [".env", ".env.production"]) {
  rmSync(join(standalone, file), { force: true });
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
