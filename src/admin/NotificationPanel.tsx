import { useEffect, useState } from "react";
import { Bell, RefreshCw, ShieldCheck } from "lucide-react";
import { apiUrl } from "../api";

type QueueCount = { channel: string; status: string; total: number };
function formatQueueDate(value: string | null | undefined): string {
  if (!value) return "Not available";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(value);
  const date = dateOnly
    ? new Date(Date.UTC(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])))
    : new Date(value);
  if (!Number.isFinite(date.getTime())) return "Not available";
  const options: Intl.DateTimeFormatOptions = dateOnly
    ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }
    : { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" };
  return new Intl.DateTimeFormat("en-IN", options).format(date);
}

type QueueJob = {
  id: string; channel: string; template_category: string | null; status: string;
  attempts: number; last_error_code: string | null; scheduled_at: string | null;
  sent_at: string | null; created_at: string; content_title: string;
  subscriber_status: string;
};

export default function NotificationPanel() {
  const [counts, setCounts] = useState<QueueCount[]>([]);
  const [jobs, setJobs] = useState<QueueJob[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    fetch(apiUrl("/api/admin/notifications"), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async response => {
        if (!response.ok) throw new Error(response.status === 403
          ? "Your role cannot view notification operations."
          : "Notification queue is unavailable. Check D1 and administrator access.");
        return response.json() as Promise<{ counts?: QueueCount[]; jobs?: QueueJob[]; sending_enabled?: boolean }>;
      })
      .then(data => {
        setCounts(Array.isArray(data.counts) ? data.counts : []);
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setMessage(data.sending_enabled === false ? "Queue monitor only. Outbound delivery is disabled until provider credentials, consent and webhook verification are configured." : "");
        setState("ready");
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setMessage(error instanceof Error ? error.message : "Notification queue could not be loaded.");
          setState("error");
        }
      });
    return () => controller.abort();
  }, [refresh]);

  const total = counts.reduce((sum, item) => sum + Number(item.total || 0), 0);
  const queued = counts.filter(item => item.status === "queued").reduce((sum, item) => sum + Number(item.total || 0), 0);
  const failed = counts.filter(item => item.status === "failed").reduce((sum, item) => sum + Number(item.total || 0), 0);
  const sent = counts.filter(item => item.status === "sent" || item.status === "delivered").reduce((sum, item) => sum + Number(item.total || 0), 0);

  return <section className="cc-notifications">
    <div className="cc-notifications-head">
      <div><span>PROTECTED DELIVERY QUEUE</span><h2>Notifications & broadcast</h2><p>Delivery jobs are monitored without exposing phone numbers or provider message identifiers.</p></div>
      <button type="button" onClick={() => setRefresh(value => value + 1)} disabled={state === "loading"}><RefreshCw size={14}/> Refresh</button>
    </div>
    <div className="cc-notifications-gate"><ShieldCheck size={16}/><span><b>Outbound sending is disabled.</b> WhatsApp, Telegram and social providers need approved credentials, verified consent flows and webhook configuration before delivery can be enabled.</span></div>
    {message && <p className={state === "error" ? "cc-notifications-message error" : "cc-notifications-message"} role="status">{message}</p>}
    <div className="cc-notifications-stats">
      <article><small>TOTAL JOBS</small><b>{state === "ready" ? total : "—"}</b></article>
      <article><small>QUEUED</small><b>{state === "ready" ? queued : "—"}</b></article>
      <article><small>SENT / DELIVERED</small><b>{state === "ready" ? sent : "—"}</b></article>
      <article><small>FAILED</small><b>{state === "ready" ? failed : "—"}</b></article>
    </div>
    <div className="cc-notifications-list">
      <div className="cc-notifications-list-head"><b><Bell size={14}/> Recent delivery jobs</b><small>Latest 50 · no phone data</small></div>
      {state === "loading" ? <div className="cc-notifications-empty">Loading protected delivery queue…</div>
        : state === "error" ? <div className="cc-notifications-empty error">{message}</div>
        : jobs.length === 0 ? <div className="cc-notifications-empty">No notification jobs have been queued. No sample activity is shown.</div>
        : jobs.map(job => <article key={job.id}>
          <div className="cc-notifications-job-top"><b>{job.content_title}</b><span className={"cc-notifications-status status-" + job.status}>{job.status}</span></div>
          <div className="cc-notifications-job-meta"><span>{job.channel}</span><span>{job.template_category || "General"}</span><span>Attempts: {job.attempts}</span><span>Subscriber: {job.subscriber_status}</span></div>
          <small>Created: {formatQueueDate(job.created_at)} · Scheduled: {job.scheduled_at ? formatQueueDate(job.scheduled_at) : "Not scheduled"} · Sent: {job.sent_at ? formatQueueDate(job.sent_at) : "Not sent"}</small>
          {job.last_error_code && <small className="cc-notifications-error-code">Last error: {job.last_error_code}</small>}
        </article>)}
    </div>
  </section>;
}
