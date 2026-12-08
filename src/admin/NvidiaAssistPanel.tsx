import { useEffect, useState, type FormEvent } from "react";
import { apiUrl } from "../api";
import { Bot, ShieldCheck, Sparkles } from "lucide-react";

type Source = { id: string; source_name: string; source_url: string; enabled: number; terms_reviewed_at: string | null; robots_reviewed_at: string | null; department_name: string; department_active: number; department_verification_status: string; };
type AssistResult = { draft?: string; provider?: string; model?: string; error?: string; saved?: boolean; published?: boolean; human_review_required?: boolean; };

export default function NvidiaAssistPanel() {
  const [sources, setSources] = useState<Source[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [task, setTask] = useState<"article_draft" | "summary" | "seo">("article_draft");
  const [language, setLanguage] = useState<"hi" | "en" | "both">("both");
  const [sourceText, setSourceText] = useState("");
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<AssistResult | null>(null);
  const [sourceState, setSourceState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl("/api/admin/sources"), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async response => {
        if (!response.ok) throw new Error("Source registry is unavailable.");
        return response.json() as Promise<{ sources?: Source[] }>;
      })
      .then(data => {
        const eligible = (Array.isArray(data.sources) ? data.sources : []).filter(source => source.terms_reviewed_at && source.robots_reviewed_at && source.department_active === 1 && source.department_verification_status === "verified");
        setSources(eligible);
        setSourceId(eligible[0]?.id || "");
        setSourceState("ready");
      })
      .catch(() => { if (!controller.signal.aborted) { setSourceState("error"); setSources([]); } });
    return () => controller.abort();
  }, []);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true); setMessage(""); setResult(null);
    try {
      const response = await fetch(apiUrl("/api/admin/ai/assist"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ source_id: sourceId, task, language, source_text: sourceText, context })
      });
      const data = await response.json() as AssistResult;
      if (!response.ok) throw new Error(data.error || "AI assistance failed.");
      setResult(data);
      setMessage("AI suggestion generated. It has not been saved or published.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "AI assistance is temporarily unavailable.");
    } finally { setLoading(false); }
  }

  return <section className="cc-registry" aria-labelledby="nvidia-assist-title">
    <div className="cc-registry-head">
      <div><span>AI EDITORIAL ASSIST · NVIDIA NIM</span><h2 id="nvidia-assist-title"><Bot size={21}/> Nemotron 3 Ultra workspace</h2><p>Generate a working suggestion from administrator-supplied text. No automatic publishing, no source crawling and no claim of independent fact verification.</p></div>
      <span className="cc-editorial-type">HUMAN REVIEW REQUIRED</span>
    </div>
    <div className="cc-draft-form">
      <div className="cc-draft-form-head"><strong><Sparkles size={16}/> Source-grounded AI assistant</strong><span>Backend ready · API secret and live service activation pending</span></div>
      <form onSubmit={generate}>
        <div className="cc-draft-grid">
          <label>Policy-reviewed official source
            <select required value={sourceId} onChange={event => setSourceId(event.target.value)} disabled={sourceState !== "ready" || !sources.length}>
              <option value="">{sourceState === "loading" ? "Loading reviewed sources…" : "Select reviewed source"}</option>
              {sources.map(source => <option key={source.id} value={source.id}>{source.source_name} — {source.department_name}</option>)}
            </select>
          </label>
          <label>AI task
            <select value={task} onChange={event => setTask(event.target.value as typeof task)}>
              <option value="article_draft">Article draft</option><option value="summary">Notice / PDF summary</option><option value="seo">SEO title and description</option>
            </select>
          </label>
          <label>Output language
            <select value={language} onChange={event => setLanguage(event.target.value as typeof language)}>
              <option value="both">Hindi + English</option><option value="hi">Hindi</option><option value="en">English</option>
            </select>
          </label>
          <label>Editorial context (optional)
            <input maxLength={500} value={context} onChange={event => setContext(event.target.value)} placeholder="e.g. MP state scheme update"/>
          </label>
        </div>
        <label>Official notice / source text (100–14,000 characters)
          <textarea required minLength={100} maxLength={14000} rows={10} value={sourceText} onChange={event => setSourceText(event.target.value)} placeholder="Paste text copied from the reviewed official notice or PDF. Do not include personal or sensitive information."/>
        </label>
        <div className="cc-draft-form-actions">
          <span>{sourceText.length.toLocaleString("en-IN")} / 14,000 characters</span>
          <button type="submit" disabled={loading || !sourceId || sourceText.trim().length < 100}>{loading ? "Generating securely…" : "Generate AI suggestion"}</button>
        </div>
      </form>
    </div>
    {sourceState === "error" && <p className="cc-draft-message" role="status">Could not load the protected source registry. Refresh the page and try again.</p>}
    {sourceState === "ready" && sources.length === 0 && <p className="cc-draft-message" role="status">No eligible source is available yet. Add a source candidate under an active, verified department, then record terms and robots policy review. Sources remain disabled for automated scanning.</p>}
    {message && <p className="cc-draft-message" role="status">{message}</p>}
    {result?.draft && <div className="cc-editorial-history">
      <div className="cc-editorial-row-head"><span className="cc-editorial-type">{result.provider} · {result.model}</span><span className="cc-editorial-status status-drafted">UNSAVED SUGGESTION</span></div>
      <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",font:"inherit",lineHeight:1.65,margin:0}}>{result.draft}</pre>
      <p><ShieldCheck size={15}/> Not saved · Not published · Independent human fact-check and editorial approval required.</p>
    </div>}
  </section>;
}
