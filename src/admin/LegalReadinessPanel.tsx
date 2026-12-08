import { AlertTriangle, ExternalLink, FileCheck2, ShieldCheck, MessageSquareText } from "lucide-react";

const policies = [
  { title: "Public disclaimer", path: "/disclaimer/", purpose: "Independent publisher status, source limitations and official-portal warning.", state: "Public page exists · editorial review required" },
  { title: "Privacy policy", path: "/privacy/", purpose: "Personal-data collection, retention, consent, processors and user rights.", state: "Starter notice only · full policy required before data collection" },
  { title: "Contact & corrections", path: "/contact/", purpose: "Public route for correction and source-verification requests.", state: "Information page only · no submission inbox connected" },
];

const gates = [
  "Publish a complete privacy notice before enabling accounts, OTP, alerts, analytics or other personal-data collection.",
  "Document lawful basis, purpose, retention, deletion, security and processor disclosures for every data flow.",
  "Publish editorial standards covering official-source hierarchy, AI assistance, verification, corrections and update timestamps.",
  "Provide a working correction intake and response process before inviting public submissions.",
  "Label advertisements, affiliate links and sponsored content clearly; keep them away from urgent public-service actions.",
  "Review applicable Indian legal requirements with qualified counsel before production launch.",
];

export default function LegalReadinessPanel() {
  return <section className="cc-legal-panel">
    <header className="cc-legal-head"><div><span>PUBLIC TRUST & COMPLIANCE</span><h2>Policy and corrections readiness</h2><p>Review the actual public-facing policy routes and the launch gates that remain open. This panel does not represent legal advice or a compliance certification.</p></div><ShieldCheck size={24}/></header>
    <div className="cc-legal-links">{policies.map(item=><article key={item.path}><div className="cc-legal-link-icon"><FileCheck2 size={18}/></div><div><b>{item.title}</b><p>{item.purpose}</p><small>{item.state}</small></div><a href={item.path} target="_blank" rel="noopener noreferrer" aria-label={`Open ${item.title}`}><ExternalLink size={15}/></a></article>)}</div>
    <div className="cc-legal-section-title"><MessageSquareText size={17}/><b>Production review checklist</b><span>Manual owner / counsel review</span></div>
    <ol className="cc-legal-gates">{gates.map((gate,index)=><li key={gate}><i>{String(index+1).padStart(2,"0")}</i><span>{gate}</span><em>OPEN</em></li>)}</ol>
    <div className="cc-legal-warning"><AlertTriangle size={17}/><span><b>Important:</b> The current Privacy page explicitly says it is a starter notice and that a full policy is pending. The Contact page is informational only; there is no corrections/contact inbox or persistent case tracking yet. Do not collect sensitive personal information or launch alerts until the relevant policy, consent and deletion workflows are implemented.</span></div>
  </section>;
}
