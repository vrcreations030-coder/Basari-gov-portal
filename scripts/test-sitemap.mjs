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
assert.ok(publicSite.includes('This page is not a substitute for a complete legal privacy policy.'), "privacy route must disclose that the initial notice is not a complete legal policy");
assert.ok(publicSite.includes('Your region selection and reading text-size preference are stored in your browser local storage.'), "privacy notice must disclose browser-local preferences");
assert.ok(publicSite.includes('User accounts, WhatsApp/SMS subscriptions and payment features are not currently active'), "privacy notice must not imply inactive account or alert features are live");
assert.ok(publicSite.includes('Check service and state availability on the official source before calling.'), "helpline directory must warn users to verify current availability");
assert.ok(publicSite.includes('Availability and coverage may vary by state; confirm current details with the official source.'), "helpline directory must disclose state-dependent availability");
assert.ok(publicSite.includes('item.desc + " " + item.descEn'), "citizen-service search must match both Hindi and English descriptions");
assert.ok(publicSite.includes('language === "hi" ? s.desc : s.descEn'), "citizen-service cards must localize descriptions");
assert.ok(publicSite.includes('href={"tel:"+item.number}'), "helpline call actions must use telephone links rather than arbitrary destinations");
assert.ok(publicSite.includes('target="_blank" rel="noopener noreferrer"'), "external directory links must isolate the opener window");
assert.ok(publicSite.includes('source: "https://www.mha.gov.in/emergency-response-support-system-erss"'), "emergency helpline must retain its official source reference");
assert.ok(publicSite.includes('source: "https://www.cybercrime.gov.in/"'), "cybercrime helpline must retain its official source reference");
assert.ok(publicSite.includes('publisher: "Ministry of Electronics and IT"'), "government app directory must identify app publishers");
assert.ok(publicSite.includes('publisher: "NPCI"'), "BHIM listing must identify its publisher");
const helplineBlock = publicSite.match(/const helplineEntries = \[([\s\S]*?)\n\];/);
assert.ok(helplineBlock, "helpline directory data must be present");
const helplineRows = helplineBlock[1].split("\n").filter((line) => line.trim().startsWith("{ number:"));
assert.ok(helplineRows.length >= 8, "helpline directory should retain its curated entries");
for (const row of helplineRows) {
  const contact = row.split('number: "')[1]?.split('"')[0];
  assert.ok(contact && [...contact].every((character) => character >= "0" && character <= "9"), "each helpline must have a numeric contact");
  assert.ok(row.includes('name: "'), "each helpline must have an English name");
  assert.ok(row.includes('nameHi: "'), "each helpline must have a Hindi name");
  assert.ok(row.includes('detail: "'), "each helpline must explain its purpose in English");
  assert.ok(row.includes('detailHi: "'), "each helpline must explain its purpose in Hindi");
  assert.ok(row.includes('source: "https://'), "each helpline must cite an HTTPS source");
}
const appBlock = publicSite.match(/const governmentApps = \[([\s\S]*?)\n\];/);
assert.ok(appBlock, "government app directory data must be present");
const appRows = appBlock[1].split("\n").filter((line) => line.trim().startsWith("{ name:"));
assert.ok(appRows.length >= 7, "government app directory should retain its curated entries");
for (const row of appRows) {
  assert.ok(row.includes('purpose: "'), "each government app must explain its purpose in English");
  assert.ok(row.includes('purposeHi: "'), "each government app must explain its purpose in Hindi");
  assert.ok(row.includes('publisher: "'), "each government app must identify its publisher");
  assert.ok(row.includes('url: "https://'), "each government app must link to an HTTPS destination");
}
console.log("Directory data checks passed: every curated helpline has bilingual details and an HTTPS source; every government app has bilingual purpose, publisher and HTTPS destination.");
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

