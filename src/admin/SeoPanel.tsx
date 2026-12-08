import { useEffect, useState } from "react";
import { Activity, ExternalLink, Globe2, RefreshCw, ShieldCheck } from "lucide-react";
import { apiUrl } from "../api";

type Check = { key: string; label: string; detail: string; path: string; api?: boolean };
type Result = { key: string; label: string; detail: string; path: string; api?: boolean; status: "checking" | "ok" | "warning" | "error"; http: string; validation: string };

const checks: Check[] = [
  { key: "robots", label: "Robots policy", detail: "Public crawler rules and admin/API exclusions.", path: "/robots.txt" },
  { key: "sitemap", label: "Static sitemap", detail: "Stable prerendered public routes.", path: "/sitemap.xml" },
  { key: "llms", label: "LLMs guidance", detail: "Public content and source-integrity guidance.", path: "/llms.txt" },
  { key: "published", label: "Published-content sitemap", detail: "Dynamic sitemap of published articles from D1.", path: "/api/v1/sitemap.xml", api: true }
];

function validateBody(key: string, body: string, contentType: string): string | null {
  const sample = body.trim().slice(0, 12000);
  if (!sample) return "Response body is empty";
  if (/<(?:!doctype\s+html|html|body)\b/i.test(sample)) return "Received an HTML page instead of the expected discovery file";
  if (key === "robots") {
    if (!/^\s*(?:#.*\n\s*)*(?:user-agent\s*:|sitemap\s*:)/im.test(sample)) return "Robots directives were not found";
    return null;
  }
  if (key === "sitemap" || key === "published") {
    if (!/xml/i.test(contentType) && !/^\s*<\?xml/i.test(sample)) return "Response is not identified as XML";
    if (!/<urlset\b[^>]*>/i.test(sample) || !/<\/urlset\s*>/i.test(sample)) return "Sitemap URL-set structure is missing or incomplete";
    if (key === "sitemap" && !/<loc>[^<]+<\/loc>/i.test(sample)) return "Static sitemap contains no readable URL entry";
    return null;
  }
  if (key === "llms" && !/(?:#\s+|https?:\/\/|\b(?:content|source|publisher|policy)\b)/i.test(sample)) return "Expected guidance text was not detected";
  return null;
}

export default function SeoPanel() {
  const [results, setResults] = useState<Result[]>([]);
  const [state, setState] = useState<"loading" | "ready">("loading");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    setResults(checks.map(item => ({ ...item, status: "checking", http: "Checking…", validation: "Waiting for response" })));
    Promise.all(checks.map(async item => {
      try {
        const url = item.api ? apiUrl(item.path) : item.path;
        const response = await fetch(url, { method: "GET", cache: "no-store", signal: controller.signal, headers: { Accept: "text/plain, application/xml, text/xml, */*" } });
        const contentType = response.headers.get("content-type") || "unknown content type";
        const body = response.ok ? await response.text() : "";
        const problem = response.ok ? validateBody(item.key, body, contentType) : null;
        const status = !response.ok
          ? response.status === 503 ? "warning" as const : "error" as const
          : problem ? "error" as const : "ok" as const;
        return { ...item, status, http: "HTTP " + response.status, validation: problem || (response.ok ? "Expected content detected · " + contentType : "Endpoint did not return a successful response") };
      } catch (error) {
        if (controller.signal.aborted) return { ...item, status: "error" as const, http: "Cancelled", validation: "Check was cancelled" };
        return { ...item, status: "error" as const, http: "Unavailable", validation: error instanceof Error ? error.message : "Request failed" };
      }
    })).then(data => {
      if (!controller.signal.aborted) { setResults(data); setState("ready"); }
    });
    return () => controller.abort();
  }, [refresh]);

  const passed = results.filter(item => item.status === "ok").length;
  return <section className="cc-seo">
    <div className="cc-seo-head">
      <div><span>PUBLIC DISCOVERY & INDEXING</span><h2>SEO command</h2><p>Checks public discovery files, response content and the published-content sitemap without requiring third-party account access.</p></div>
      <button type="button" onClick={() => setRefresh(value => value + 1)} disabled={state === "loading"}><RefreshCw size={14}/> Refresh</button>
    </div>
    <div className="cc-seo-summary"><Globe2 size={17}/><b>{state === "ready" ? passed + " / " + checks.length + " checks passed" : "Checking public SEO files…"}</b><span>Search Console and Bing ownership verification still require the domain owner.</span></div>
    <div className="cc-seo-grid">
      {results.map(item => <article key={item.key}>
        <div className="cc-seo-card-top"><span><ShieldCheck size={17}/></span><small className={"cc-seo-status " + item.status}>{item.status}</small></div>
        <h3>{item.label}</h3><p>{item.detail}</p><b>{item.http}</b><small>{item.validation}</small><a href={item.api ? apiUrl(item.path) : item.path} target="_blank" rel="noopener noreferrer">Open file <ExternalLink size={12}/></a>
      </article>)}
    </div>
    <div className="cc-seo-note"><Activity size={15}/><span>Passing checks confirms that the endpoint responds with the expected basic file structure. It does not validate every URL, confirm indexing or ranking, prove Search Console ownership, or confirm that the API database contains published articles.</span></div>
  </section>;
}
