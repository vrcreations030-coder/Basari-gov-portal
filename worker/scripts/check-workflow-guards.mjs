import { readFile } from "node:fs/promises";

const [worker, authz, schema] = await Promise.all([
  readFile(new URL("../src/index.ts", import.meta.url), "utf8"),
  readFile(new URL("../src/authz.ts", import.meta.url), "utf8"),
  readFile(new URL("../schema.sql", import.meta.url), "utf8")
]);

const checks = [
  ["review route requires dedicated permission", worker.includes('requireAdminPermission(request, env, "content:review")')],
  ["review cannot be performed by draft creator", worker.includes("creator.actor_id <> ?")],
  ["review decision is restricted to approve/reject", worker.includes('!["approve", "reject"].includes(input.decision)')],
  ["rejection requires a reason", worker.includes('decision === "rejected" && !notes')],
  ["publish route requires dedicated permission", worker.includes('requireAdminPermission(request, env, "content:publish")')],
  ["publisher must differ from reviewer", worker.includes("r.reviewer_id <> ?")],
  ["publication requires a future review date", worker.includes("nextReview <= new Date().toISOString().slice(0, 10)")],
  ["publication requires complete article body", worker.includes("length(trim(article_body)) >= 80")],
  ["publication checks HTTPS source origin", worker.includes("registered.protocol !== \"https:\"") && worker.includes("registered.origin !== official.origin")],
  ["source policy review never enables scanning", worker.includes("enabled=0, health_status='pending'") && worker.includes("scanning_enabled: false")],
  ["source policy review has a dedicated permission", worker.includes('requireAdminPermission(request, env, "sources:manage")')],
  ["draft creation/edit requires reviewed source policy", worker.includes("!current.terms_reviewed_at || !current.robots_reviewed_at")],
  ["review event table exists in canonical schema", schema.includes("CREATE TABLE IF NOT EXISTS content_review_events (")],
  ["source policy evidence table exists in canonical schema", schema.includes("CREATE TABLE IF NOT EXISTS source_policy_reviews (")],
  ["editor permission does not grant source management", !authz.includes('"sources:manage"') || !authz.includes('editor: [\n    "dashboard:read", "departments:read", "sources:read",\n    "content:read"')]
];

const failures = checks.filter(([, ok]) => !ok);
for (const [label, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + label);
if (failures.length) {
  console.error(failures.length + " workflow security guard(s) failed.");
  process.exitCode = 1;
} else {
  console.log("Editorial workflow guard checks passed: " + checks.length);
}
