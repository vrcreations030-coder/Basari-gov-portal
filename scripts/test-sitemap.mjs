import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

process.env.SITE_URL = "https://basari.example";
await import("./generate-sitemap.mjs");

const xml = await readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
const publicSite = await readFile(new URL("../src/PublicSite.tsx", import.meta.url), "utf8");
const apiHelpers = await readFile(new URL("../src/api.ts", import.meta.url), "utf8");
const adminUi = await readFile(new URL("../src/AdminCommandCenter.tsx", import.meta.url), "utf8");
const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.equal(locations.length, 14, "sitemap should contain all stable public routes");
assert.equal(new Set(locations).size, locations.length, "sitemap URLs must be unique");
assert.ok(locations.every((location) => location.startsWith("https://basari.example/")));
assert.ok(locations.includes("https://basari.example/"));
assert.ok(locations.includes("https://basari.example/state/madhya-pradesh/"));
assert.ok(locations.includes("https://basari.example/state/uttar-pradesh/"));
assert.ok(locations.includes("https://basari.example/eligibility/"));
assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
assert.ok(publicSite.includes('aria-label={language === "hi" ? "सरकारी जानकारी खोजें" : "Search government information"}'), "public search must have an accessible label");
assert.ok(publicSite.includes('aria-controls="public-main-navigation"'), "mobile navigation toggle must identify its controlled navigation");
assert.ok((publicSite.match(/aria-controls="public-main-navigation"/g) ?? []).length >= 2, "both header and bottom mobile navigation controls must identify the same menu");
assert.equal((publicSite.match(/<small>DATA PENDING<\/small>/g) ?? []).length, 2, "unconnected weather and commodity widgets must not be labelled live");
assert.ok(apiHelpers.includes('if (url.protocol !== "https:") return null;'), "external API destinations must require HTTPS");
assert.ok(adminUi.includes('aria-controls="cc-sidebar-navigation"') && adminUi.includes('id="cc-sidebar-navigation"'), "admin mobile navigation toggle must identify its controlled navigation");
assert.ok(adminUi.includes('role="dialog" aria-modal="true"'), "admin command search must expose modal dialog semantics");
console.log("UI checks passed: 14 unique HTTPS routes, public/admin accessible search and navigation, modal semantics and HTTPS-only external destinations.");

const hostingHeaders = await readFile(new URL("../public/_headers", import.meta.url), "utf8");
for (const directive of [
  "X-Content-Type-Options: nosniff",
  "Referrer-Policy: strict-origin-when-cross-origin",
  "X-Frame-Options: DENY",
  "Strict-Transport-Security:",
  "Content-Security-Policy:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "/admin*",
  "Cache-Control: no-store",
  "X-Robots-Tag: noindex, nofollow, noarchive"
]) {
  assert.ok(hostingHeaders.includes(directive), "hosting security headers must include " + directive);
}
assert.ok(hostingHeaders.includes("/assets/*") && hostingHeaders.includes("max-age=31536000, immutable"), "fingerprinted assets should use immutable caching");
console.log("Hosting security checks passed: CSP, HSTS, clickjacking/MIME protections, admin no-store/noindex and immutable asset caching.");

