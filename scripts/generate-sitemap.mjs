import { writeFile, unlink } from "node:fs/promises";

const siteUrl = process.env.SITE_URL?.trim() || "https://basari-gov-portal.pages.dev";

if (!siteUrl) {
  try { await unlink(new URL("../public/sitemap.xml", import.meta.url)); } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  console.log("SITE_URL is not set; sitemap generation skipped until the production hostname is confirmed.");
  process.exit(0);
}

let base;
try {
  base = new URL(siteUrl);
} catch {
  throw new Error("SITE_URL must be a valid absolute HTTPS URL.");
}
if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) {
  throw new Error("SITE_URL must be an HTTPS URL without credentials, query, or fragment.");
}
if (["localhost", "127.0.0.1", "::1"].includes(base.hostname)) {
  throw new Error("SITE_URL must not point to a local development host.");
}
const origin = base.origin;
const basePath = base.pathname.replace(/\/+$/, "");
const routes = [
  "/", "/yojana/", "/updates/", "/citizen-services/", "/departments/",
  "/state/madhya-pradesh/", "/state/uttar-pradesh/", "/central/",
  "/eligibility/", "/helplines/", "/government-apps/",
  "/disclaimer/", "/privacy/", "/contact/"
];
const urls = routes.map((route) => {
  const loc = origin + basePath + route;
  return "  <url><loc>" + loc.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;") + "</loc></url>";
});
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls,
  '</urlset>',
  ""
].join("\n");
await writeFile(new URL("../public/sitemap.xml", import.meta.url), xml, "utf8");
console.log("Generated sitemap.xml with " + routes.length + " stable public routes for " + origin + ".");
