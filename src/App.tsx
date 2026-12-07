import { useMemo, useState } from "react";
import PublicSite from "./PublicSite";
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BriefcaseBusiness, Building2,
  ChevronDown, CircleHelp, FileCheck2, FileText, Globe2, GraduationCap, HeartPulse,
  LayoutDashboard, Menu, Search, ShieldCheck, Smartphone, Sprout,
  TrendingUp, Users, Wallet, X
} from "lucide-react";

type Tab = "overview" | "departments" | "updates";
const departments = [
  { name: "कृषि एवं किसान कल्याण", group: "मध्य प्रदेश", posts: "—", status: "स्रोत सूची तैयार हो रही है", icon: Sprout },
  { name: "स्कूल शिक्षा", group: "मध्य प्रदेश", posts: "—", status: "स्रोत सूची तैयार हो रही है", icon: GraduationCap },
  { name: "स्वास्थ्य एवं परिवार कल्याण", group: "उत्तर प्रदेश", posts: "—", status: "स्रोत सूची तैयार हो रही है", icon: HeartPulse },
  { name: "ग्रामीण विकास", group: "केंद्र सरकार", posts: "—", status: "स्रोत सूची तैयार हो रही है", icon: Building2 },
  { name: "श्रम एवं रोजगार", group: "केंद्र सरकार", posts: "—", status: "स्रोत सूची तैयार हो रही है", icon: BriefcaseBusiness },
  { name: "वित्त", group: "उत्तर प्रदेश", posts: "—", status: "स्रोत सूची तैयार हो रही है", icon: Wallet }
];

function AdminApp() {
  const [tab, setTab] = useState<Tab>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => departments.filter(d => (d.name + d.group).toLowerCase().includes(query.toLowerCase())), [query]);

  const nav = [
    { id: "overview" as Tab, label: "Overview", icon: LayoutDashboard },
    { id: "departments" as Tab, label: "विभाग निगरानी", icon: Building2 },
    { id: "updates" as Tab, label: "Update Pipeline", icon: Activity }
  ];

  return <div className="app-shell">
    <aside className={mobileOpen ? "sidebar open" : "sidebar"}>
      <div className="brand">
        <div className="brand-mark"><ShieldCheck size={22}/></div>
        <div><strong>BASARI</strong><span>GOVERNMENT PORTAL</span></div>
        <button className="icon-btn mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={19}/></button>
      </div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{nav.map(item => <button key={item.id} className={tab === item.id ? "nav-item active" : "nav-item"} onClick={() => {setTab(item.id);setMobileOpen(false);}}><item.icon size={18}/><span>{item.label}</span>{item.id === "updates" && <i className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-divider"/>
      <div className="workspace-label">PLATFORM MODULES</div>
      <div className="nav-static"><FileText size={18}/> Content manager</div>
      <div className="nav-static"><Globe2 size={18}/> Source registry</div>
      <div className="nav-static"><Smartphone size={18}/> WhatsApp alerts</div>
      <div className="nav-static"><TrendingUp size={18}/> Analytics</div>
      <div className="sidebar-bottom">
        <div className="secure-card"><div className="secure-icon"><ShieldCheck size={17}/></div><strong>Security first</strong><p>Source verification and approval controls are part of the publishing workflow.</p><span><i/> FOUNDATION MODE</span></div>
        <div className="profile"><div className="avatar">B</div><div><strong>BASARI Admin</strong><span>Owner workspace</span></div><ChevronDown size={15}/></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <button className="icon-btn menu-trigger" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20}/></button>
        <div className="crumb">Workspace <span>/</span> <strong>{nav.find(n => n.id === tab)?.label}</strong></div>
        <div className="top-actions"><span className="environment"><i/> DEVELOPMENT</span><button className="icon-btn" aria-label="Help"><CircleHelp size={19}/></button><button className="icon-btn notification" aria-label="Notifications"><Bell size={19}/><i/></button></div>
      </header>

      <div className="page-content">
        <section className="welcome-row">
          <div><div className="eyebrow"><span/> GOVERNMENT INTELLIGENCE PLATFORM</div><h1>{tab === "overview" ? "Command overview" : tab === "departments" ? "Department intelligence" : "Update pipeline"}</h1><p>Central Government · Madhya Pradesh · Uttar Pradesh</p></div>
          <div className="date-chip"><Activity size={15}/> System foundation in progress</div>
        </section>

        {tab === "overview" && <>
          <section className="notice"><div className="notice-icon"><ShieldCheck size={19}/></div><div><strong>Verified information. Transparent sources.</strong><p>Live collection is not enabled yet. Department counts and post totals will appear after official source records are imported and verified.</p></div><span className="notice-tag">HONEST DATA MODE</span></section>
          <section className="stat-grid">
            <Stat icon={FileText} label="Total published posts" value="—" note="Awaiting verified content import" tone="blue"/>
            <Stat icon={Building2} label="Departments tracked" value="0" note="Registry setup in progress" tone="violet"/>
            <Stat icon={FileCheck2} label="Awaiting verification" value="0" note="No items ingested yet" tone="amber"/>
            <Stat icon={Users} label="Alert subscribers" value="0" note="WhatsApp activation not connected" tone="green"/>
          </section>
          <section className="content-grid">
            <div className="panel coverage-panel">
              <div className="panel-heading"><div><h2>Coverage workspace</h2><p>Three government levels, one monitoring system</p></div><span className="live-pill"><i/> CONFIGURATION</span></div>
              <div className="coverage-list">
                <Coverage flag="MP" title="Madhya Pradesh" subtitle="State government departments" count="54*" />
                <Coverage flag="UP" title="Uttar Pradesh" subtitle="State government departments" count="53*" />
                <Coverage flag="IN" title="Central Government" subtitle="Ministries and departments tracked separately" count="53 + 50 + 2*" />
              </div>
              <p className="footnote">*Directory reference counts to be reconciled with the latest official directories before activation. Ministry and department totals are not interchangeable.</p>
            </div>
            <div className="panel pipeline-panel">
              <div className="panel-heading"><div><h2>Editorial pipeline</h2><p>Every update follows a controlled path</p></div><span className="pipeline-icon"><Activity size={17}/></span></div>
              {["Detected","Extracted","Analyzed","Drafted","Verified","Approved","Published"].map((step,i)=><div className="pipeline-step" key={step}><span className={i===0?"step-number current":"step-number"}>{i+1}</span><strong>{step}</strong><span className="step-state">{i===0?"Ready for setup":"Not started"}</span></div>)}
            </div>
          </section>
          <section className="panel table-panel">
            <div className="panel-heading"><div><h2>Department watchlist</h2><p>Initial registry preview — not live post counts</p></div><button className="text-button" onClick={() => setTab("departments")}>View all departments <ArrowRight size={15}/></button></div>
            <DepartmentTable rows={departments.slice(0,4)}/>
          </section>
        </>}

        {tab === "departments" && <section className="panel table-panel department-page">
          <div className="panel-heading"><div><h2>Department source registry</h2><p>Department-level post counts will be calculated from verified database records.</p></div><span className="count-chip">6 preview records</span></div>
          <div className="search-row"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="विभाग या सरकार खोजें…"/></div>
          <DepartmentTable rows={filtered}/>
        </section>}

        {tab === "updates" && <section className="panel pipeline-full">
          <div className="panel-heading"><div><h2>Automated update workflow</h2><p>Scheduled source checks with auditability and human review.</p></div><span className="count-chip">Not connected</span></div>
          <div className="workflow-grid">{[
            ["01","Source discovery","Official websites, RSS, APIs and public notices","Globe2"],
            ["02","Scheduled scanner","Cron checks, retries and source health","Cloud"],
            ["03","Change detection","Duplicate checks and page/PDF revisions","Activity"],
            ["04","Fact extraction","Department, dates, benefits and official links","BookOpen"],
            ["05","Editorial verification","High-impact items require human approval","CheckCircle2"],
            ["06","Publishing & alerts","Website, Telegram and opted-in WhatsApp","Smartphone"]
          ].map(([n,t,d,ic])=><div className="workflow-card" key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p><small>{ic === "Cloud" ? "SCHEDULER" : "MODULE PLANNED"}</small></div>)}</div>
          <div className="security-note"><ShieldCheck size={20}/><div><strong>No unverified auto-publishing</strong><p>Recruitment, eligibility, benefits, deadlines and application URLs remain in review until their official source is checked.</p></div></div>
        </section>}

        <footer><span>© {new Date().getFullYear()} BASARI · Independent information portal</span><span>Village Post Basari, District Chhatarpur, Madhya Pradesh 471105, India</span><span>Not an official government website.</span></footer>
      </div>
    </main>
  </div>;
}

function Stat({icon:Icon,label,value,note,tone}:{icon:typeof FileText;label:string;value:string;note:string;tone:string}) {
  return <div className="stat-card"><div className={"stat-icon "+tone}><Icon size={19}/></div><span className="stat-label">{label}</span><strong>{value}</strong><small>{note}</small></div>;
}
function Coverage({flag,title,subtitle,count}:{flag:string;title:string;subtitle:string;count:string}) {
  return <div className="coverage-row"><div className="flag">{flag}</div><div className="coverage-name"><strong>{title}</strong><span>{subtitle}</span></div><strong className="coverage-count">{count}</strong><ArrowUpRight size={16}/></div>;
}
function DepartmentTable({rows}:{rows:typeof departments}) {
  return <div className="table-wrap"><table><thead><tr><th>DEPARTMENT</th><th>GOVERNMENT</th><th>POSTS</th><th>SOURCE STATUS</th></tr></thead><tbody>{rows.map(d=><tr key={d.name}><td><div className="department-name"><span><d.icon size={17}/></span><strong>{d.name}</strong></div></td><td>{d.group}</td><td className="post-count">{d.posts}</td><td><span className="status-muted"><i/>{d.status}</span></td></tr>)}</tbody></table>{rows.length===0&&<div className="empty-state">कोई विभाग नहीं मिला।</div>}</div>;
}
export default function App() {
  return window.location.pathname.startsWith("/admin") ? <AdminApp /> : <PublicSite />;
}