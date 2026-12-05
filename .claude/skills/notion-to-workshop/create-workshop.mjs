#!/usr/bin/env node
// Creates a workshop by submitting the running app's own forms over HTTP.
// Usage: node create-workshop.mjs <spec.json> [--base http://localhost:3000] [--teacher Prem] [--dry-run]
// Needs STAFF_PASSWORD in the environment when the app has one set.

import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const specPath = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.match(/^--(base|teacher)$/));
if (!specPath) {
  console.error("Usage: node create-workshop.mjs <spec.json> [--base URL] [--teacher NAME] [--dry-run]");
  process.exit(2);
}
const BASE = flag("base", "http://localhost:3000").replace(/\/$/, "");
const TEACHER = flag("teacher", "Prem");
const DRY = args.includes("--dry-run");
const spec = JSON.parse(readFileSync(specPath, "utf8"));

const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!spec.title?.trim()) fail("spec.title is required");
if (!Array.isArray(spec.steps) || !spec.steps.some((s) => s.title?.trim())) fail("spec.steps needs at least one titled step");
for (const s of spec.steps) {
  if ((s.title ?? "").length > 120) fail(`Step title over 120 characters: ${s.title}`);
  if ((s.hint ?? "").length > 300) fail(`Step hint over 300 characters: ${s.hint}`);
}

const jar = new Map();
const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
const keep = (res) => {
  for (const c of res.headers.getSetCookie()) {
    const kv = c.split(";")[0];
    const i = kv.indexOf("=");
    jar.set(kv.slice(0, i), kv.slice(i + 1));
  }
};
const unesc = (s) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

async function getPage(path) {
  const res = await fetch(BASE + path, { headers: { cookie: cookie() }, redirect: "manual" });
  keep(res);
  if (res.status !== 200) fail(`GET ${path} -> ${res.status} ${res.headers.get("location") ?? ""}`);
  return res.text();
}

// A server-action form works without JavaScript when its hidden $ACTION fields are posted back.
async function submit(path, html, fields) {
  const fd = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?\/>/g)) {
    fd.append(m[1], unesc(m[2] ?? ""));
  }
  for (const [k, v] of fields) fd.append(k, v);
  const res = await fetch(BASE + path, { method: "POST", body: fd, headers: { cookie: cookie(), origin: BASE }, redirect: "manual" });
  keep(res);
  const body = await res.text();
  const error = body.match(/badge bg-cherry text-white">!\s*(?:<!-- -->)?([^<]*)/)?.[1];
  const location = res.headers.get("location");
  if (error || !location) fail(`POST ${path} failed: ${error ?? `status ${res.status}, no redirect`}`);
  return location;
}

await submit("/", await getPage("/"), [["role", "teacher"], ["name", TEACHER], ["pin", process.env.STAFF_PASSWORD ?? ""]]);

const form = await getPage("/teacher/new");
let courseId = "";
if (spec.course) {
  const options = [...form.matchAll(/<option value="([^"]+)"[^>]*>([^<]*)<\/option>/g)].map((m) => ({ id: m[1], title: unesc(m[2]) }));
  const hit = options.filter((o) => o.title.trim().toLowerCase() === spec.course.trim().toLowerCase());
  if (hit.length !== 1) fail(`Course "${spec.course}" matched ${hit.length} of ${TEACHER}'s courses: ${options.map((o) => o.title).join(", ") || "(none)"}`);
  courseId = hit[0].id;
}

const fields = [["title", spec.title.trim()], ["description", (spec.description ?? "").trim()], ["courseId", courseId]];
for (const s of spec.steps) {
  if (!s.title?.trim()) continue;
  fields.push(["stepTitle", s.title.trim()], ["stepHint", (s.hint ?? "").trim()]);
}

if (DRY) {
  console.log(JSON.stringify({ dryRun: true, base: BASE, teacher: TEACHER, courseId, fields }, null, 2));
  process.exit(0);
}

const location = await submit("/teacher/new", form, fields);
const board = await getPage(location);
console.log(JSON.stringify({ url: BASE + location, code: board.match(/joincode[^>]*>([A-Z0-9]{6})/)?.[1] ?? null }, null, 2));
