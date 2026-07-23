import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (relativePath) => JSON.parse(await readFile(path.join(root, relativePath), "utf8"));

const pet = await readJson("assets/pet/pet.json");
const activities = await readJson("assets/pet/activity-manifest.json");
const validation = await readJson("qa/activity-validation.json");

assert.equal(pet.spriteVersionNumber, 2, "Codex pet must retain spriteVersionNumber 2");
assert.equal(activities.cellWidth, 192);
assert.equal(activities.cellHeight, 208);
assert.equal(activities.columns, 8);
assert.equal(activities.rows, 5);
assert.equal(activities.inactivityMs, 10000);
assert.deepEqual(Object.keys(activities.states), ["nap", "doze", "tv", "feast", "nails"]);
assert.equal(validation.ok, true, "activity atlas validation must pass");
assert.equal(validation.width, 1536);
assert.equal(validation.height, 1040);

for (const relativePath of [
  "assets/pet/spritesheet.webp",
  "assets/pet/activities.webp",
  "assets/pet/icon.ico",
  "assets/pet/icon.png"
]) {
  const contents = await readFile(path.join(root, relativePath));
  assert.ok(contents.length > 1000, `${relativePath} is unexpectedly small`);
  const hash = createHash("sha256").update(contents).digest("hex");
  console.log(`${relativePath} ${contents.length} bytes sha256:${hash}`);
}

console.log("Asset verification passed.");
