import { AlertTriangle, Copyright, FileCheck2, Image, ShieldCheck } from "lucide-react";

const rights = [
 {name:"Original artwork",detail:"Created by BASARI or a commissioned creator with written ownership / usage terms.",tag:"Preferred"},
 {name:"Government document or logo",detail:"Use only where permitted, preserve context, and never suggest official affiliation or endorsement.",tag:"Restricted review"},
 {name:"Third-party photograph or illustration",detail:"Record creator, exact source URL, license, attribution text and allowed commercial use.",tag:"License required"},
 {name:"AI-generated visual",detail:"Record generation date, prompt/source references and a human review for misleading seals, maps or claims.",tag:"Human review"},
 {name:"User-submitted media",detail:"Obtain documented permission, purpose, retention and removal contact before publishing.",tag:"Consent required"},
];
const gates=[
 "Store the original asset and a stable asset identifier; do not rely on copied social-media images.",
 "Record creator / source URL, license type, proof of permission and attribution requirements.",
 "Confirm commercial-use rights and derivative/editing permissions before using an asset with ads.",
 "Check that maps, charts, badges and government marks do not imply official endorsement or distort public data.",
 "Add descriptive alt text and ensure the image does not expose personal data or sensitive documents.",
 "Set review / expiry dates and remove assets when permission is withdrawn or a license expires.",
];
export default function MediaReadinessPanel(){
 return <section className="cc-media-panel">
  <header className="cc-media-head"><div><span>ASSET GOVERNANCE</span><h2>Media rights & publishing readiness</h2><p>Use this register to review permitted media types and required evidence. Asset upload, metadata persistence, image generation and approval actions are not connected yet.</p></div><Image size={24}/></header>
  <div className="cc-media-warning"><AlertTriangle size={17}/><span>No asset should be published merely because it is available online. A visible source URL alone is not proof of a reusable license or commercial-use permission.</span></div>
  <div className="cc-media-rights">{rights.map(item=><article key={item.name}><div><b>{item.name}</b><p>{item.detail}</p></div><small>{item.tag}</small></article>)}</div>
  <div className="cc-media-check-title"><FileCheck2 size={17}/><b>Pre-publication checks</b><span>All gates open until evidence is recorded</span></div>
  <ol className="cc-media-gates">{gates.map((gate,index)=><li key={gate}><i>{String(index+1).padStart(2,"0")}</i><span>{gate}</span><em>REQUIRED</em></li>)}</ol>
  <footer><ShieldCheck size={16}/><span>Never use fabricated government seals, misleading official-looking letterheads, or unlicensed press photographs. Use original or explicitly licensed visuals and preserve source attribution.</span></footer>
 </section>;
}
