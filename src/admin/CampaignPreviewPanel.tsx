import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, Megaphone, RefreshCw, ShieldCheck, Star } from "lucide-react";
import { apiUrl } from "../api";

type Item = { id:string; title:string; title_hi?:string|null; slug:string; summary?:string|null; summary_hi?:string|null; content_type:string; official_source_url:string; announcement_date?:string|null; state_code?:string|null; level:string };
type Region = "ALL"|"CENTRAL"|"MP"|"UP";
type PreviewLanguage = "en" | "hi";

function formatCampaignDate(value: string | null | undefined): string {
  if (!value) return "Date unavailable";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(value);
  let date: Date;
  if (dateOnly) {
    const year = Number(dateOnly[1]), month = Number(dateOnly[2]), day = Number(dateOnly[3]);
    date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "Date unavailable";
  } else {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return "Date unavailable";
    date = new Date(timestamp);
  }
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export default function CampaignPreviewPanel() {
  const [items,setItems]=useState<Item[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [region,setRegion]=useState<Region>("ALL");
  const [language,setLanguage]=useState<PreviewLanguage>("en");
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState("");
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true); setError("");
    const params=new URLSearchParams({limit:"50"});
    if(region!=="ALL") params.set("region",region);
    fetch(apiUrl("/api/v1/content?"+params.toString()),{signal:controller.signal,headers:{Accept:"application/json"}})
      .then(async response=>{if(!response.ok) throw new Error("Published records are not available"); return response.json() as Promise<{items?:Item[]}>;})
      .then(data=>{const rows=Array.isArray(data.items)?data.items:[];setItems(rows);setSelected(current=>rows.some(row=>row.id===current)?current:rows[0]?.id||"");})
      .catch(err=>{if(!controller.signal.aborted){setItems([]);setError(err instanceof Error?err.message:"Could not load published records");}})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[region,refresh]);
  const filteredItems=useMemo(()=>{const query=search.trim().toLocaleLowerCase();if(!query)return items;return items.filter(item=>[item.title,item.title_hi,item.summary,item.summary_hi,item.content_type,item.slug].some(value=>value?.toLocaleLowerCase().includes(query)));},[items,search]);
  useEffect(()=>{if(!filteredItems.some(item=>item.id===selected))setSelected(filteredItems[0]?.id||"");},[filteredItems,selected]);
  const current=useMemo(()=>filteredItems.find(item=>item.id===selected)||null,[filteredItems,selected]);
  const articleUrl=current?(current.content_type==="scheme"?"/yojana/":"/news/")+encodeURIComponent(current.slug)+"/":"";
  const previewTitle=current?(language==="hi"?(current.title_hi||current.title):current.title):"";
  const previewSummary=current?(language==="hi"?(current.summary_hi||current.summary):current.summary):"";
  return <section className="cc-campaign-panel">
    <header className="cc-campaign-head"><div><span>HOMEPAGE EDITORIAL PREVIEW</span><h2>Verified content campaign preview</h2><p>Choose from already published records and inspect how a featured story could be presented. This is a preview only; no homepage slot, ticker or schedule is written.</p></div><Megaphone size={24}/></header>
    <div className="cc-campaign-toolbar"><label>Region <select value={region} onChange={event=>setRegion(event.target.value as Region)}><option value="ALL">All regions</option><option value="CENTRAL">Central</option><option value="MP">Madhya Pradesh</option><option value="UP">Uttar Pradesh</option></select></label><button type="button" onClick={()=>setRefresh(value=>value+1)} disabled={loading}><RefreshCw size={14}/> Refresh published records</button><span>{filteredItems.length} of {items.length} records</span><label className="cc-campaign-search">Find story <input type="search" value={search} onChange={event=>setSearch(event.target.value)} maxLength={120} placeholder="Search title, type or slug"/></label><div className="cc-campaign-language" role="group" aria-label="Preview language"><button type="button" aria-pressed={language==="en"} className={language==="en"?"active":""} onClick={()=>setLanguage("en")}>English</button><button type="button" aria-pressed={language==="hi"} className={language==="hi"?"active":""} onClick={()=>setLanguage("hi")}>हिन्दी</button></div></div>
    {loading?<p className="cc-campaign-empty">Loading published records…</p>:error?<div className="cc-campaign-warning"><AlertTriangle size={16}/>{error}. Confirm the Worker API is deployed and available.</div>:items.length===0?<div className="cc-campaign-empty"><ShieldCheck size={20}/> No published records are available for this region. Drafts and unverified records are intentionally excluded.</div>:<div className="cc-campaign-layout"><div className="cc-campaign-list"><b>Published story candidates</b>{filteredItems.length===0?<p className="cc-campaign-empty">No published stories match this search.</p>:filteredItems.map(item=><button type="button" key={item.id} className={selected===item.id?"active":""} onClick={()=>setSelected(item.id)}><span>{item.content_type.replace("_"," ").toUpperCase()}</span><strong>{language==="hi"?(item.title_hi||item.title):item.title}</strong><small>{item.level} · {formatCampaignDate(item.announcement_date)}</small></button>)}</div><div className="cc-campaign-preview"><div className="cc-campaign-preview-label"><Star size={14}/> FEATURED STORY PREVIEW</div>{current&&<><span className="cc-campaign-type">{current.content_type.replace("_"," ").toUpperCase()}</span><h3>{previewTitle}</h3><p>{previewSummary|| (language==="hi"?"इस प्रकाशित रिकॉर्ड में सारांश उपलब्ध नहीं है।":"No summary was supplied in the published record.")}</p><small>{current.level} · {formatCampaignDate(current.announcement_date)}</small><a href={articleUrl} target="_blank" rel="noopener noreferrer">Open public article <ExternalLink size={13}/></a></>}</div></div>}
    <div className="cc-campaign-warning"><ShieldCheck size={16}/><span>Only published records are eligible for preview. Do not imply government endorsement. Breaking notices need verified dates, explicit expiry and a separate editorial approval workflow before scheduling.</span></div>
  </section>;
}
