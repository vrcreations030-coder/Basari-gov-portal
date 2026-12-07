import { useEffect, useState } from "react";
import { Activity, ExternalLink, Globe2, RefreshCw, ShieldCheck } from "lucide-react";
import { apiUrl } from "../api";

type Check = { key: string; label: string; detail: string; path: string; api?: boolean };
type Result = { key: string; label: string; detail: string; path: string; api?: boolean; status: "checking" | "ok" | "warning" | "error"; http: string };

const checks: Check[] = [
  { key: "robots", label: "Robots policy", detail: "Public crawler rules and admin/API exclusions.", path: "/robots.txt" },
  { key: "sitemap", label: "Static sitemap", detail: "Stable prerendered public routes.", path: "/sitemap.xml" },
  { key: "llms", label: "LLMs guidance", detail: "Public content and source-integrity guidance.", path: "/llms.txt" },
  { key: "published", label: "Published-content sitemap", detail: "Dynamic sitemap of published articles from D1.", path: "/api/v1/sitemap.xml", api: true }
];

export default function SeoPanel() {
  const [results, setResults] = useState<Result[]>([]);
  const [state, setState] = useState<"loading" | "ready">("loading");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    setResults(checks.map(item => ({ ...item, status: "checking", http: "Checking…" })));
    Promise.all(checks.map(async item => {
      try {
        const url = item.api ? apiUrl(item.path) : item.path;
        const response = await fetch(url, { method: "GET", cache: "no-store", signal: controller.signal, headers: { Accept: "text/plain, application/xml, text/xml, */*" } });
        const ok = response.ok && (item.key !== "published" || response.headers.get("content-type")?.includes("xml"));
        return { ...item, status: ok ? "ok" as const : response.status === 503 ? "warning" as const : "error" as const, http: "HTTP " + response.status };
      } catch {
        return { ...item, status: "error" as const, http: "Unavailable" };
      }
    })).then(data => {
      if (!controller.signal.aborted) { setResults(data); setState("ready"); }
    });
    return () => controller.abort();
  }, [refresh]);

  const passed = results.filter(item => item.status === "ok").length;
  return <section className="cc-seo">
    <div className="cc-seo-head">
      <div><span>PUBLIC DISCOVERY & INDEXING</span><h2>SEO command</h2><p>Checks public discovery files and the published-content sitemap without requiring third-party account access.</p></div>
      <button type="button" onClick={() => setRefresh(value => value + 1)} disabled={state === "loading"}><RefreshCw size={14}/> Refresh</button>
    </div>
    <div className="cc-seo-summary"><Globe2 size={17}/><b>{state === "ready" ? passed + " / " + checks.length + " checks passed" : "Checking public SEO files…"}</b><span>Search Console and Bing ownership verification still require the domain owner.</span></div>
    <div className="cc-seo-grid">
      {results.map(item => <article key={item.key}>
        <div className="cc-seo-card-top"><span><ShieldCheck size={17}/></span><small className={"cc-seo-status " + item.status}>{item.status}</small></div>
        <h3>{item.label}</h3><p>{item.detail}</p><b>{item.http}</b><a href={item.api ? apiUrl(item.path) : item.path} target="_blank" rel="noopener noreferrer">Open file <ExternalLink size={12}/></a>
      </article>)}
    </div>
    <div className="cc-seo-note"><Activity size={15}/><span>Passing these checks confirms the files respond. It does not confirm indexing, ranking, Search Console ownership or that the API database contains published articles.</span></div>
  </section>;
}
