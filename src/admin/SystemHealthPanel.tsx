import { useEffect, useState } from "react";
import { Activity, Database, RefreshCw, ShieldCheck } from "lucide-react";
import { apiUrl } from "../api";

type Health = { ok?: boolean; service?: string; environment?: string; timestamp?: string };
type Check = { key: string; label: string; detail: string; state: "checking" | "ok" | "error"; value: string };

export default function SystemHealthPanel() {
  const [checks, setChecks] = useState<Check[]>([
    { key: "api", label: "Worker API", detail: "Runtime health endpoint response.", state: "checking", value: "Checking…" },
    { key: "database", label: "Protected admin data", detail: "Authenticated summary query backed by D1.", state: "checking", value: "Checking…" }
  ]);
  const [environment, setEnvironment] = useState("Unknown");
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setChecks([
      { key: "api", label: "Worker API", detail: "Runtime health endpoint response.", state: "checking", value: "Checking…" },
      { key: "database", label: "Protected admin data", detail: "Authenticated summary query backed by D1.", state: "checking", value: "Checking…" }
    ]);
    Promise.all([
      fetch(apiUrl("/api/health"), { signal: controller.signal, cache: "no-store", headers: { Accept: "application/json" } })
        .then(async response => {
          if (!response.ok) throw new Error("HTTP " + response.status);
          const data = await response.json() as Health;
          if (data.ok !== true) throw new Error("Health response invalid");
          setEnvironment(typeof data.environment === "string" ? data.environment : "Unknown");
          return { key: "api", label: "Worker API", detail: "Runtime health endpoint response.", state: "ok" as const, value: "HTTP " + response.status };
        })
        .catch(error => ({ key: "api", label: "Worker API", detail: "Runtime health endpoint response.", state: "error" as const, value: error instanceof Error ? error.message : "Unavailable" })),
      fetch(apiUrl("/api/admin/summary"), { signal: controller.signal, cache: "no-store", headers: { Accept: "application/json" } })
        .then(async response => {
          if (!response.ok) throw new Error(response.status === 403 ? "Permission denied" : "HTTP " + response.status);
          await response.json();
          return { key: "database", label: "Protected admin data", detail: "Authenticated summary query backed by D1.", state: "ok" as const, value: "Query successful" };
        })
        .catch(error => ({ key: "database", label: "Protected admin data", detail: "Authenticated summary query backed by D1.", state: "error" as const, value: error instanceof Error ? error.message : "Unavailable" }))
    ]).then(results => {
      if (!controller.signal.aborted) {
        setChecks(results);
        setCheckedAt(new Date().toISOString());
        setLoading(false);
      }
    });
    return () => controller.abort();
  }, [refresh]);

  const passed = checks.filter(item => item.state === "ok").length;
  return <section className="cc-seo cc-runtime-health">
    <div className="cc-seo-head">
      <div><span>LIVE RUNTIME DIAGNOSTICS</span><h2>API & database health</h2><p>Read-only checks. No configuration, writes, or external services are changed.</p></div>
      <button type="button" onClick={() => setRefresh(value => value + 1)} disabled={loading}><RefreshCw size={14}/> Refresh</button>
    </div>
    <div className="cc-seo-summary"><Activity size={17}/><b>{loading ? "Running health checks…" : passed + " / 2 checks passed"}</b><span>Environment: {environment}</span></div>
    <div className="cc-seo-grid">
      {checks.map(item => <article key={item.key}>
        <div className="cc-seo-card-top"><span>{item.key === "database" ? <Database size={17}/> : <ShieldCheck size={17}/>}</span><small className={"cc-seo-status " + item.state}>{item.state}</small></div>
        <h3>{item.label}</h3><p>{item.detail}</p><b>{item.value}</b>
      </article>)}
    </div>
    <div className="cc-seo-note"><ShieldCheck size={15}/><span>Last checked: {checkedAt ? new Date(checkedAt).toLocaleString() : "Not checked yet"}. A successful API response does not confirm backups, restore readiness, WAF rules or production security configuration.</span></div>
  </section>;
}
