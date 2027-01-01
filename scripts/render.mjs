// Draws the café with Gurugram's weather right now. Usage: node scripts/render.mjs <output folder>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { scene } from "../docs/scene.mjs";
import { gurugram, look } from "../docs/sky.mjs";

const out = process.argv[2] ?? "out";
let env;
for (let i = 0; i < 4 && !env; i++) {
  try { env = await gurugram(); } catch (e) {
    console.log(`weather attempt ${i + 1} failed: ${e.message}`);
    await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
  }
}
if (!env) {
  // Leave the last picture up rather than failing the job and sending an email about it.
  console.log("::warning::No weather this time, keeping the previous picture");
  process.exit(0);
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "cafe.svg"), scene(env));
writeFileSync(join(out, "cafe-still.svg"), scene(env, { animate: false }));
console.log(`${Math.round(env.temp)}°C, ${look(env).words}`);
