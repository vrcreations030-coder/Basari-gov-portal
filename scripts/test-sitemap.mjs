import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

process.env.SITE_URL = "https://basari.example";
await import("./generate-sitemap.mjs");

const xml = await readFile(new URL("../public/sitemap.xml", import.meta.url), "utf8");
const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.equal(locations.length, 14, "sitemap should contain all stable public routes");
assert.equal(new Set(locations).size, locations.length, "sitemap URLs must be unique");
assert.ok(locations.every((location) => location.startsWith("https://basari.example/")));
assert.ok(locations.includes("https://basari.example/"));
assert.ok(locations.includes("https://basari.example/state/madhya-pradesh/"));
assert.ok(locations.includes("https://basari.example/state/uttar-pradesh/"));
assert.ok(locations.includes("https://basari.example/eligibility/"));
assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
console.log("Sitemap test passed: 14 unique HTTPS public routes.");
