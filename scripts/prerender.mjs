import { execFileSync } from "node:child_process";
import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const outputDir = resolve(root, "dist");
const ssrDir = resolve(root, ".ssr-build");
const routes = [
  { path: "/", title: "BASARI Government Portal | सरकारी जानकारी, एक जगह", description: "केंद्र सरकार, मध्य प्रदेश और उत्तर प्रदेश की योजनाओं, भर्ती, परिणाम और नागरिक सेवाओं की स्वतंत्र जानकारी — आधिकारिक स्रोतों के साथ।" },
  { path: "/yojana/", title: "सरकारी योजनाएँ | BASARI", description: "सरकारी योजनाओं की पात्रता, लाभ, आवश्यक दस्तावेज़ और आधिकारिक आवेदन प्रक्रिया की जानकारी।" },
  { path: "/updates/", title: "सरकारी भर्ती और अपडेट | BASARI", description: "सरकारी भर्ती, परिणाम, नोटिस और घोषणाओं के सत्यापित प्रकाशित अपडेट।" },
  { path: "/citizen-services/", title: "नागरिक सेवाएँ | BASARI", description: "DigiLocker, UMANG, UIDAI, EPFO और अन्य आधिकारिक नागरिक सेवा पोर्टल के लिंक।" },
  { path: "/departments/", title: "सरकारी विभाग निर्देशिका | BASARI", description: "केंद्र सरकार, मध्य प्रदेश और उत्तर प्रदेश के सरकारी विभागों की निर्देशिका।" },
  { path: "/state/madhya-pradesh/", title: "मध्य प्रदेश सरकारी जानकारी | BASARI", description: "मध्य प्रदेश की सरकारी योजनाएँ, भर्ती, परिणाम और नागरिक सेवाओं की जानकारी।" },
  { path: "/state/uttar-pradesh/", title: "उत्तर प्रदेश सरकारी जानकारी | BASARI", description: "उत्तर प्रदेश की सरकारी योजनाएँ, भर्ती, परिणाम और नागरिक सेवाओं की जानकारी।" },
  { path: "/central/", title: "केंद्र सरकार की जानकारी | BASARI", description: "केंद्र सरकार की योजनाएँ, मंत्रालय, भर्ती और नागरिक सेवाओं की जानकारी।" },
  { path: "/eligibility/", title: "योजना पात्रता कैसे जाँचें | BASARI", description: "सरकारी योजना की पात्रता, दस्तावेज़ और आवेदन की शर्तें आधिकारिक स्रोत से जाँचने की मार्गदर्शिका।" },
  { path: "/helplines/", title: "महत्वपूर्ण हेल्पलाइन | BASARI", description: "आपातकालीन और नागरिक सहायता के आधिकारिक संपर्क नंबर और स्रोत।" },
  { path: "/government-apps/", title: "सरकारी ऐप निर्देशिका | BASARI", description: "सरकारी सेवाओं के आधिकारिक ऐप, प्रकाशक और पोर्टल की जानकारी।" },
  { path: "/disclaimer/", title: "Disclaimer | BASARI", description: "BASARI स्वतंत्र सूचना सेवा है, सरकारी वेबसाइट या सरकारी संस्था नहीं।" },
  { path: "/privacy/", title: "गोपनीयता नीति | BASARI", description: "BASARI पोर्टल की गोपनीयता, डेटा न्यूनतमकरण और अलर्ट सहमति संबंधी जानकारी।" },
  { path: "/contact/", title: "संपर्क करें | BASARI", description: "BASARI पोर्टल पर सुधार, स्रोत सत्यापन और वेबसाइट संबंधी सुझाव भेजने की जानकारी।" }
];

function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function setMeta(html, attribute, key, value) {
  const escaped = escapeHtml(value);
  const tags = [...html.matchAll(/<meta\b[^>]*>/gi)];
  const existing = tags.find(([tag]) => tag.includes(attribute + '="' + key + '"') || tag.includes(attribute + "=\'" + key + "\'"));
  const tag = '<meta ' + attribute + '="' + key + '" content="' + escaped + '" />';
  return existing ? html.replace(existing[0], tag) : html.replace("</head>", "    " + tag + "\n  </head>");
}

let canonicalBase = null;
const siteUrl = process.env.SITE_URL?.trim();
if (siteUrl) {
  const parsed = new URL(siteUrl);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.search || parsed.hash ||
      ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    throw new Error("SITE_URL must be a public HTTPS URL without credentials, query or fragment.");
  }
  canonicalBase = parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

try {
  execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--ssr", "src/entry-server.tsx", "--outDir", ".ssr-build", "--emptyOutDir"], { cwd: root, stdio: "inherit" });
  const serverModule = await import(pathToFileURL(resolve(ssrDir, "entry-server.js")).href);
  const template = await readFile(resolve(outputDir, "index.html"), "utf8");
  for (const route of routes) {
    const markup = serverModule.render(route.path);
    if (!markup.includes("<main") || !markup.includes("<h1")) {
      throw new Error("Prerender did not produce meaningful main content for " + route.path);
    }
    let html = template.replace('<div id="root"></div>', '<div id="root">' + markup + '</div>');
    html = html.replace(/<html lang="[^"]*">/i, '<html lang="hi">');
    html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + escapeHtml(route.title) + "</title>");
    html = setMeta(html, "name", "description", route.description);
    html = setMeta(html, "property", "og:title", route.title);
    html = setMeta(html, "property", "og:description", route.description);
    html = setMeta(html, "name", "twitter:card", "summary");
    if (canonicalBase) {
      const canonical = canonicalBase + route.path;
      const tag = '<link rel="canonical" href="' + escapeHtml(canonical) + '" />';
      html = /<link[^>]+rel=["']canonical["'][^>]*>/i.test(html)
        ? html.replace(/<link[^>]+rel=["']canonical["'][^>]*>/i, tag)
        : html.replace("</head>", "    " + tag + "\n  </head>");
      html = setMeta(html, "property", "og:url", canonical);
    }
    const relative = route.path === "/" ? "index.html" : route.path.slice(1) + "index.html";
    const target = resolve(outputDir, relative);
    await mkdir(resolve(target, ".."), { recursive: true });
    await writeFile(target, html, "utf8");
    console.log("Prerendered " + route.path);
  }
  console.log("Successfully prerendered " + routes.length + " public routes.");
} finally {
  await rm(ssrDir, { recursive: true, force: true });
}
