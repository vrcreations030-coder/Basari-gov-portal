import RegistryPanel from "./admin/RegistryPanel";
import NvidiaAssistPanel from "./admin/NvidiaAssistPanel";
import ContentPanel from "./admin/ContentPanel";
import AuditPanel from "./admin/AuditPanel";
import NotificationPanel from "./admin/NotificationPanel";
import SeoPanel from "./admin/SeoPanel";
import SystemHealthPanel from "./admin/SystemHealthPanel";
import CitizenDirectoryPanel from "./admin/CitizenDirectoryPanel";
import LegalReadinessPanel from "./admin/LegalReadinessPanel";
import CampaignPreviewPanel from "./admin/CampaignPreviewPanel";
import MediaReadinessPanel from "./admin/MediaReadinessPanel";
import RevenueReadinessPanel from "./admin/RevenueReadinessPanel";
import { apiUrl } from "./api";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, Archive, ArrowDownToLine, ArrowLeftRight, BookOpen,
  Bot, BriefcaseBusiness, Building2, CheckCircle2, ChevronDown, CircleHelp,
  Command, Database, FileCheck2, FileText, Globe2, Image, LayoutDashboard,
  LifeBuoy, LockKeyhole, Menu, MessageSquare, Megaphone, MonitorCog, Search,
  Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Users, Wallet, X, Zap
} from "lucide-react";

type ModuleId = "overview"|"research"|"content"|"campaigns"|"media"|"departments"|"citizen"|"broadcast"|"seo"|"revenue"|"legal"|"system";
type Module = {id:ModuleId; label:string; group:string; description:string; icon:typeof LayoutDashboard; state:string};
const modules:Module[] = [
 {id:"overview",label:"Command overview",group:"CONTROL ROOM",description:"A live operational picture of the entire BASARI platform.",icon:LayoutDashboard,state:"Foundation"},
 {id:"research",label:"AI Research Lab",group:"INTELLIGENCE",description:"Register official source candidates and record terms / robots policy reviews; automated fetching remains disabled.",icon:Bot,state:"Source registry built · scanner disabled"},
 {id:"content",label:"Content command",group:"INTELLIGENCE",description:"Source-gated drafts, independent review, revision history and guarded publication.",icon:FileText,state:"Governed workflow"},
 {id:"campaigns",label:"Homepage & campaigns",group:"INTELLIGENCE",description:"Preview verified published stories for potential homepage promotion.",icon:Megaphone,state:"Published-content preview built · scheduling pending"},
 {id:"media",label:"Media studio",group:"INTELLIGENCE",description:"Asset rights, source attribution and safe media publishing requirements.",icon:Image,state:"Rights readiness built · asset storage pending"},
 {id:"departments",label:"Department control",group:"PORTAL CONTROL",description:"Central, MP and UP department registry and source health.",icon:Building2,state:"Registry setup"},
 {id:"citizen",label:"Citizen services",group:"PORTAL CONTROL",description:"Tools, official apps, helplines and service directory.",icon:LifeBuoy,state:"Directory setup"},
 {id:"broadcast",label:"Alerts & broadcast",group:"PORTAL CONTROL",description:"Opt-in governance, protected delivery queue and provider readiness.",icon:MessageSquare,state:"Queue monitor built"},
 {id:"seo",label:"SEO command",group:"GROWTH & REVENUE",description:"Robots, static and published-content sitemap health; search indexing account setup.",icon:Globe2,state:"Partial"},
 {id:"revenue",label:"Revenue control",group:"GROWTH & REVENUE",description:"Safe ad placement, affiliate disclosure and sponsor readiness.",icon:Wallet,state:"Readiness panel built · providers pending"},
 {id:"legal",label:"Legal & inbox",group:"GROWTH & REVENUE",description:"Public policy routes, corrections readiness and production compliance gates.",icon:FileCheck2,state:"Readiness panel built · policies incomplete"},
 {id:"system",label:"Security & system",group:"SYSTEM GOVERNANCE",description:"Access, roles, protected audit trail, database, backups and runtime settings.",icon:ShieldCheck,state:"Audit view built"}
];
const statusTone=(s:string)=>s==="Foundation"||s==="Partial"?"ready":s==="Not connected"||s==="Planned"?"pending":"setup";
type AdminIdentity = { id: string; email: string; display_name: string | null; role: string };
export default function AdminCommandCenter(){
 const [active,setActive]=useState<ModuleId>("overview");
 const [mobile,setMobile]=useState(false);
 const [query,setQuery]=useState("");
 const [palette,setPalette]=useState(false);
 const [showDetails,setShowDetails]=useState(false);
 const [identity,setIdentity]=useState<AdminIdentity|null>(null);
 const [authState,setAuthState]=useState<"checking"|"ready"|"blocked">("checking");
 useEffect(()=>{
  const controller=new AbortController();
  fetch(apiUrl("/api/admin/me"),{signal:controller.signal,headers:{Accept:"application/json"}})
   .then(async response=>{if(!response.ok) throw new Error("Admin identity unavailable");return response.json() as Promise<{admin?:AdminIdentity}>})
   .then(data=>{if(data.admin){setIdentity(data.admin);setAuthState("ready")}else setAuthState("blocked")})
   .catch(()=>{if(!controller.signal.aborted)setAuthState("blocked")});
  return ()=>controller.abort();
 },[]);
 useEffect(()=>{
  const handleKeyboard=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){
    event.preventDefault();
    setPalette(true);
   }
   if(event.key==="Escape"){
    setPalette(false);
    setMobile(false);
    setShowDetails(false);
   }
  };
  window.addEventListener("keydown",handleKeyboard);
  return ()=>window.removeEventListener("keydown",handleKeyboard);
 },[]);
 const current=modules.find(m=>m.id===active)!;
 const filtered=useMemo(()=>modules.filter(m=>(m.label+" "+m.description+" "+m.group).toLowerCase().includes(query.toLowerCase())),[query]);
 const go=(id:ModuleId)=>{setActive(id);setMobile(false);setPalette(false);setQuery("");};
 const navGroups=[...new Set(modules.map(m=>m.group))];
 if(authState!=="ready"||!identity) return <main className="cc-auth-gate"><div className="cc-auth-card"><div className="cc-auth-mark"><LockKeyhole size={28}/></div><span>BASARI · COMMAND CENTER</span><h1>{authState==="checking"?"Verifying administrator access":"Administrator access required"}</h1><p>{authState==="checking"?"Checking your Cloudflare Access identity and active administrator membership.":"This control center is locked. Sign in through the protected Cloudflare Access application and ensure your account has an active BASARI administrator record."}</p><small>ACCESS POLICY + MFA REQUIRED · NO PUBLIC ADMIN SESSION</small><a href="/">Return to public portal</a></div></main>;
 return <div className="cc-shell">
  {mobile&&<button className="cc-backdrop" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
  <aside className={"cc-sidebar "+(mobile?"cc-open":"")}>
   <div className="cc-brand"><div className="cc-brand-mark"><ShieldCheck size={23}/></div><div><b>BASARI</b><small>COMMAND CENTER <em>v3</em></small></div><button className="cc-icon cc-mobile-close" onClick={()=>setMobile(false)} aria-label="Close"><X size={18}/></button></div>
   <div className="cc-workspace"><span>MASTER WORKSPACE</span><b><i/> Pre-launch workspace</b></div>
   <nav id="cc-sidebar-navigation" className="cc-nav" aria-label="Command center modules">{navGroups.map(group=><section key={group}><label>{group}</label>{modules.filter(m=>m.group===group).map(m=><button key={m.id} className={active===m.id?"cc-nav-item active":"cc-nav-item"} onClick={()=>go(m.id)}><m.icon size={17}/><span>{m.label}</span>{m.id==="overview"?<i className="cc-nav-live"/>:null}</button>)}</section>)}</nav>
   <div className="cc-sidebar-foot"><div className="cc-guard"><LockKeyhole size={17}/><div><b>Protected operations</b><small>Privileged actions stay locked until identity and permissions are verified.</small></div></div><div className="cc-user"><div className="cc-avatar">{(identity.display_name||identity.email).slice(0,1).toUpperCase()}</div><div><b>{identity.display_name||identity.email}</b><small>{identity.role.replace("_"," ")}</small></div><ChevronDown size={15}/></div></div>
  </aside>
  <main className="cc-main">
   <header className="cc-topbar"><div className="cc-top-left"><button type="button" className="cc-icon cc-menu" onClick={()=>setMobile(true)} aria-label="Open navigation" aria-expanded={mobile} aria-controls="cc-sidebar-navigation"><Menu size={20}/></button><div className="cc-crumb">BASARI <span>/</span> <b>{current.label}</b></div></div><div className="cc-top-actions"><button type="button" className="cc-search-trigger" onClick={()=>setPalette(true)} aria-label="Search commands and modules"><Search size={16}/><span>Search commands and modules</span><kbd>Ctrl K</kbd></button><span className="cc-env"><i/> FOUNDATION MODE</span><button className="cc-icon" aria-label="Help"><CircleHelp size={18}/></button></div></header>
   <div className="cc-content">
    <div className="cc-heading"><div><div className="cc-eyebrow"><span/> CENTRAL OPERATIONS · MP / UP / CENTRAL</div><h1>{current.label}</h1><p>{current.description}</p></div><div className="cc-heading-actions"><button className="cc-btn subtle" onClick={()=>setShowDetails(v=>!v)}><SlidersHorizontal size={15}/>{showDetails?"Hide":"View"} system details</button><button className="cc-btn primary" onClick={()=>go("system")}><LockKeyhole size={15}/> Security setup</button></div></div>
    {active==="overview"?<Overview onGo={go}/>:<ModuleView module={current} onGo={go}/>}
    <footer className="cc-footer"><span>© {new Date().getFullYear()} BASARI · Independent public information platform</span><span>Village Post Basari, District Chhatarpur, Madhya Pradesh 471105, India</span><b>Not an official government website.</b></footer>
   </div>
  </main>
  {palette&&<div className="cc-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPalette(false)}}><section className="cc-command-modal" role="dialog" aria-modal="true" aria-label="Command search"><div className="cc-command-input"><Search size={18}/><input aria-label="Search modules, tools and controls" autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search modules, tools and controls…"/><button onClick={()=>setPalette(false)}><X size={17}/></button></div><div className="cc-command-results">{filtered.map(m=><button key={m.id} onClick={()=>go(m.id)}><m.icon size={17}/><span><b>{m.label}</b><small>{m.description}</small></span><kbd>Open</kbd></button>)}{filtered.length===0&&<p>No matching control found.</p>}</div><div className="cc-command-foot"><span><Command size={13}/> Command search</span><span>Search only available modules · no action runs automatically</span></div></section></div>}
  {showDetails&&<div className="cc-detail-drawer"><div><b>System implementation status</b><button onClick={()=>setShowDetails(false)}><X size={17}/></button></div><p>Dashboard data is intentionally blank until the D1 database is provisioned and verified records are imported.</p><ul><li><CheckCircle2/> React + TypeScript admin shell</li><li><CheckCircle2/> Read-only Worker API foundation</li><li><CheckCircle2/> D1 migration and RBAC permission matrix</li><li><CheckCircle2/> Worker JWT verification and active-member checks implemented</li><li><AlertTriangle/> D1 binding and deployment pending</li></ul></div>}
 </div>;
}
type AdminSummary = { status: string; departments: Array<{ total: number }>; posts: Array<{ status: string; total: number }>; sources: Array<{ health_status: string; total: number }> };
function Overview({onGo}:{onGo:(id:ModuleId)=>void}){
 const [summary,setSummary]=useState<AdminSummary|null>(null);
 const [metricsState,setMetricsState]=useState<"loading"|"ready"|"unavailable">("loading");
 useEffect(()=>{
  const controller=new AbortController();
  fetch(apiUrl("/api/admin/summary"),{signal:controller.signal,headers:{Accept:"application/json"}})
   .then(async response=>{if(!response.ok)throw new Error("Metrics unavailable");return response.json() as Promise<AdminSummary>})
   .then(data=>{setSummary(data);setMetricsState("ready")})
   .catch(()=>{if(!controller.signal.aborted){setSummary(null);setMetricsState("unavailable")}});
  return ()=>controller.abort();
 },[]);
 const format=(value:number)=>new Intl.NumberFormat("en-IN").format(value);
 const published=summary?.posts.find(x=>x.status==="published")?.total??0;
 const pending=summary?.posts.filter(x=>["detected","extracted","analyzed","drafted","verification","approved"].includes(x.status)).reduce((sum,x)=>sum+x.total,0)??0;
 const departmentCount=summary?.departments.reduce((sum,x)=>sum+x.total,0)??0;
 const sourceCount=summary?.sources.reduce((sum,x)=>sum+x.total,0)??0;
 const healthyCount=summary?.sources.find(x=>x.health_status==="healthy")?.total??0;
 const tiles=[["Published content",metricsState==="ready"?format(published):"—",metricsState==="ready"?"Published records only":"Protected metrics unavailable",FileText],["Verified departments",metricsState==="ready"?format(departmentCount):"—",metricsState==="ready"?"Active departments with verified status":"Protected metrics unavailable",Building2],["Items in editorial workflow",metricsState==="ready"?format(pending):"—",metricsState==="ready"?"All non-published workflow stages":"Protected metrics unavailable",FileCheck2],["Alert subscribers","—","Consent service not connected",Users],["Source health",metricsState==="ready"?`${format(healthyCount)} / ${format(sourceCount)} healthy`:"—",metricsState==="ready"?"Enabled sources only":"Protected metrics unavailable",Activity],["Database status",metricsState==="ready"?"Connected":metricsState==="loading"?"Checking":"Unavailable",metricsState==="ready"?"Admin API responded":"D1 / API connection required",Database]] as const;
 return <>
  <section className="cc-integrity"><div><ShieldCheck size={21}/></div><span><b>Integrity mode is active</b><small>Metrics come from live database records and explicit verification rules. No demo metrics, fake live status or unverified government updates.</small></span><label>DATA INTEGRITY ON</label></section>
  <section className="cc-kpis">{tiles.map(([label,value,note,Icon])=><article key={label}><div><span>{label}</span><Icon size={17}/></div><strong>{value}</strong><small>{note}</small></article>)}</section>
  <div className="cc-overview-grid">
   <section className="cc-panel cc-platform"><div className="cc-panel-head"><div><h2>Platform command map</h2><p>One workspace for all operational domains</p></div><span className="cc-tag">12 CONTROL DOMAINS</span></div><div className="cc-domain-grid">{modules.filter(m=>m.id!=="overview").map(m=><button key={m.id} onClick={()=>onGo(m.id)}><span className="cc-domain-icon"><m.icon size={18}/></span><span><b>{m.label}</b><small>{m.description}</small></span><i className={"cc-state "+statusTone(m.state)}>{m.state}</i></button>)}</div></section>
   <section className="cc-panel cc-ops"><div className="cc-panel-head"><div><h2>Operational readiness</h2><p>What is built versus what needs activation</p></div><MonitorCog size={18}/></div><div className="cc-readiness"><div><span>Frontend control shell</span><b className="cc-ready">Built</b></div><div><span>Public API & guarded editorial workflow</span><b className="cc-ready">Built</b></div><div><span>D1 database connection</span><b className="cc-wait">Pending</b></div><div><span>Admin identity verification</span><b className="cc-wait">Access policy + MFA setup pending</b></div><div><span>Official source ingestion</span><b className="cc-wait">Not enabled</b></div><div><span>WhatsApp / Telegram</span><b className="cc-wait">Not connected</b></div></div><button className="cc-wide-link" onClick={()=>onGo("system")}>Open system readiness <span>→</span></button></section>
  </div>
  <div className="cc-bottom-grid"><section className="cc-panel"><div className="cc-panel-head"><div><h2>Editorial control pipeline</h2><p>High-impact public information is never silently auto-published</p></div><span className="cc-tag">GOVERNED FLOW</span></div><div className="cc-flow">{["Detected","Extracted","Analyzed","Drafted","Verified","Approved","Published"].map((s,i)=><div key={s}><i>{i+1}</i><b>{s}</b>{i<6&&<span/>}</div>)}</div><p className="cc-note"><AlertTriangle size={15}/> Eligibility, benefits, recruitment dates, deadlines and application links require source verification and approval.</p></section><section className="cc-panel cc-priority"><div className="cc-panel-head"><div><h2>Next critical actions</h2><p>Owner actions needed before production</p></div><Zap size={18}/></div><button onClick={()=>onGo("system")}><Database size={17}/><span><b>Provision Cloudflare D1</b><small>Bind the production database</small></span><ArrowDownToLine size={15}/></button><button onClick={()=>onGo("departments")}><Globe2 size={17}/><span><b>Onboard verified departments</b><small>Add candidates and attach official directory evidence</small></span><ArrowLeftRight size={15}/></button><button onClick={()=>onGo("system")}><LockKeyhole size={17}/><span><b>Configure admin Access</b><small>MFA, JWT verification and role mapping</small></span><ArrowLeftRight size={15}/></button></section></div>
 </>;
}
function ModuleView({module,onGo}:{module:Module;onGo:(id:ModuleId)=>void}){
 const items:Record<ModuleId,{title:string;desc:string;status:string;icon:typeof Database}[]> = {
 overview:[],
 research:[{title:"Official source discovery",desc:"Find candidate government websites, RSS feeds, APIs and notices.",status:"Planned · allowlist only",icon:Globe2},{title:"PDF and page extraction",desc:"Extract text, dates, tables and source references with size and MIME limits.",status:"Not connected",icon:FileText},{title:"Change detection & deduplication",desc:"Compare revisions, hashes and duplicate announcements.",status:"Not connected",icon:ArrowLeftRight},{title:"AI drafting workspace",desc:"Create sourced Hindi and English drafts; never invent missing facts.",status:"NVIDIA backend committed · UI and secret activation pending",icon:Sparkles}],
 content:[{title:"Schemes & benefits",desc:"Eligibility, benefits, documents, application process and official links.",status:"Database pending",icon:BookOpen},{title:"Recruitment & results",desc:"Vacancies, deadlines, admit cards, results and correction history.",status:"Database pending",icon:BriefcaseBusiness},{title:"Review and publishing",desc:"Draft → verify → approve → publish with immutable revision history.",status:"Independent review + guarded publishing built",icon:FileCheck2}],
 campaigns:[{title:"Homepage hero slots",desc:"Manage featured cards using verified published content only.",status:"Planned",icon:Image},{title:"Breaking update ticker",desc:"Schedule urgent notices with start and expiry controls.",status:"Planned",icon:Zap},{title:"Pinned PM / CM updates",desc:"Highlight source-backed official announcements without implying endorsement.",status:"Planned",icon:Megaphone}],
 media:[{title:"Thumbnail studio",desc:"Generate and review article thumbnails and social cards.",status:"Planned",icon:Image},{title:"Infographic library",desc:"Store charts and explainers with source attribution.",status:"Planned",icon:Archive},{title:"Asset rights register",desc:"Track origin, license, consent and usage restrictions.",status:"Planned",icon:FileCheck2}],
 departments:[{title:"Central Government directory",desc:"Ministries, departments and attached offices tracked as distinct classes.",status:"Discovery references only",icon:Building2},{title:"Madhya Pradesh directory",desc:"Departments, directorates, commissions and public bodies.",status:"Discovery references only",icon:Building2},{title:"Uttar Pradesh directory",desc:"Departments, directorates, commissions and public bodies.",status:"Discovery references only",icon:Building2},{title:"Source health monitor",desc:"Last checked, HTTP result, next review, retry history and host policy.",status:"No sources enabled",icon:Activity}],
 citizen:[{title:"Citizen tools directory",desc:"IFSC, PIN, postal tracking and other authorized service integrations.",status:"Official links first",icon:Settings2},{title:"Government apps",desc:"Publisher, purpose and official Play Store / App Store links.",status:"Directory setup",icon:MonitorCog},{title:"Helplines",desc:"Department, operating hours, official source and last verified date.",status:"Verification required",icon:LifeBuoy}],
 broadcast:[{title:"WhatsApp Business alerts",desc:"Explicit opt-in, OTP verification, templates, STOP and unsubscribe handling.",status:"Not connected · approval required",icon:MessageSquare},{title:"Telegram channel",desc:"Bot API queue, delivery status, retries and error logs.",status:"Not connected",icon:MessageSquare},{title:"Social publishing queue",desc:"Meta-approved APIs, scheduling and manual-required states.",status:"Not connected",icon:Megaphone}],
 seo:[{title:"Technical SEO",desc:"Canonical URLs, metadata, structured data, robots and sitemap.",status:"Static prerender + metadata built · indexing setup pending",icon:Globe2},{title:"Indexing diagnostics",desc:"Search Console and Bing verification, coverage and crawl errors.",status:"Account connection required",icon:Activity},{title:"Link monitor",desc:"Check official destinations with safe redirect and host restrictions.",status:"Not connected",icon:ArrowLeftRight},{title:"llms.txt",desc:"Public description and content-integrity guidance.",status:"File added · CI checked",icon:FileText}],
 revenue:[{title:"Ad placement manager",desc:"Label ads and block placements near critical government actions.",status:"Planned",icon:Wallet},{title:"Affiliate & sponsor registry",desc:"Disclosure text, partner links, campaign dates and approval records.",status:"Partner accounts not connected",icon:BriefcaseBusiness},{title:"Revenue analytics",desc:"Only measured impressions, clicks and confirmed earnings.",status:"Analytics not connected",icon:Activity}],
 legal:[{title:"Policy manager",desc:"Privacy, terms, disclaimer, corrections and editorial policy.",status:"Review required",icon:FileCheck2},{title:"Corrections & contact inbox",desc:"Track public reports, evidence, resolution and response history.",status:"Inbox not connected",icon:LifeBuoy},{title:"Compliance register",desc:"Consent records, retention rules and third-party disclosures.",status:"Planned",icon:ShieldCheck}],
 system:[{title:"Admin identity & MFA",desc:"Cloudflare Access JWT validation, stable subject mapping and active member check.",status:"Code built · Access setup pending",icon:LockKeyhole},{title:"Role-based permissions",desc:"Super admin, editor, researcher, reviewer, social and ads roles.",status:"Permission matrix defined",icon:Users},{title:"Audit trail",desc:"Record privileged actions, actor, timestamp and outcome.",status:"Audited editorial, source and department writes",icon:FileCheck2},{title:"Database & backups",desc:"D1 binding, encrypted exports, restore drills and retention policy.",status:"D1 provisioning pending",icon:Database},{title:"Runtime & security",desc:"WAF, rate limits, Turnstile, secret storage and dependency checks.",status:"Configuration pending",icon:ShieldCheck}]
 };
 const rows=items[module.id]||[];
 if(module.id==="departments") return <RegistryPanel initialMode="departments"/>;
 if(module.id==="research") return <><RegistryPanel initialMode="sources"/><NvidiaAssistPanel/></>;
 if(module.id==="citizen") return <CitizenDirectoryPanel/>;
 if(module.id==="legal") return <LegalReadinessPanel/>;
 if(module.id==="campaigns") return <CampaignPreviewPanel/>;
 if(module.id==="media") return <MediaReadinessPanel/>;
 if(module.id==="revenue") return <RevenueReadinessPanel/>;
 if(module.id==="content") return <ContentPanel/>;
 if(module.id==="broadcast") return <NotificationPanel/>;
 if(module.id==="seo") return <SeoPanel/>;
 if(module.id==="system") return <>
  <section className="cc-module-page">
   <div className="cc-module-banner"><div className="cc-module-symbol"><module.icon size={23}/></div><div><span>SYSTEM GOVERNANCE</span><h2>{module.label}</h2><p>{module.description}</p></div><i className={"cc-state "+statusTone(module.state)}>{module.state}</i></div>
   <div className="cc-module-toolbar"><div><b>Security readiness</b><small>Live controls remain unavailable until Cloudflare Access, D1 and production policies are configured.</small></div><button className="cc-btn subtle" onClick={()=>onGo("overview")}><LayoutDashboard size={15}/> Back to overview</button></div>
   <div className="cc-module-grid">{rows.map((r,i)=><article key={r.title}><div className="cc-module-card-top"><span><r.icon size={18}/></span><small>CONTROL {String(i+1).padStart(2,"0")}</small></div><h3>{r.title}</h3><p>{r.desc}</p><div className="cc-module-status"><i/>{r.status}</div><button disabled title="This control becomes available after its service and security requirements are met">Configure when ready <LockKeyhole size={13}/></button></article>)}</div>
   <div className="cc-module-warning"><AlertTriangle size={17}/><span><b>Production gate:</b> Source scanning and outbound notifications remain disabled until safe networking, provider credentials, Access/MFA, D1 backups and monitoring are configured and tested. Guarded publication requires independent review and a separate publisher identity.</span></div>
  </section>
  <SystemHealthPanel/>
  <AuditPanel/>
 </>;
 return <section className="cc-module-page"><div className="cc-module-banner"><div className="cc-module-symbol"><module.icon size={23}/></div><div><span>CONTROL MODULE</span><h2>{module.label}</h2><p>{module.description}</p></div><i className={"cc-state "+statusTone(module.state)}>{module.state}</i></div><div className="cc-module-toolbar"><div><b>Control surfaces</b><small>Actions remain disabled until required services and permissions are configured.</small></div><button className="cc-btn subtle" onClick={()=>onGo("overview")}><LayoutDashboard size={15}/> Back to overview</button></div><div className="cc-module-grid">{rows.map((r,i)=><article key={r.title}><div className="cc-module-card-top"><span><r.icon size={18}/></span><small>MODULE {String(i+1).padStart(2,"0")}</small></div><h3>{r.title}</h3><p>{r.desc}</p><div className="cc-module-status"><i/>{r.status}</div><button disabled title="This control becomes available after its service and security requirements are met">Configure when ready <LockKeyhole size={13}/></button></article>)}</div><div className="cc-module-warning"><AlertTriangle size={17}/><span><b>Control safety:</b> This module is a management surface blueprint, not a claim that external integrations are active. No outbound messages, publishing, payments or destructive operations can run from this screen yet.</span></div></section>;
}
