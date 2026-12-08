import { useMemo, useState } from "react";
import { AlertTriangle, BadgeIndianRupee, CheckCircle2, Copy, ExternalLink, ShieldCheck } from "lucide-react";

type Placement={name:string;location:string;allowed:boolean;reason:string};
const placements:Placement[]=[
 {name:"Homepage feed",location:"Between regular editorial cards",allowed:true,reason:"Clearly labeled and visually separate from news content."},
 {name:"Article body",location:"Between long-form sections",allowed:true,reason:"Only with spacing, ad label and no interruption of critical instructions."},
 {name:"Scheme application steps",location:"Apply Now, eligibility and document instructions",allowed:false,reason:"Never place ads over, beside or in a way that could be mistaken for the official action."},
 {name:"Helpline / emergency actions",location:"Call buttons and urgent contact details",allowed:false,reason:"Keep emergency and public-service actions unobstructed."},
 {name:"Official source links",location:"Source citations and government portal buttons",allowed:false,reason:"Do not disguise paid links as official government destinations."},
 {name:"Footer",location:"Clearly separated sponsor area",allowed:true,reason:"Label paid placements and keep them distinct from publisher identity."},
];
const disclosures=[
 {label:"Affiliate link disclosure (English)",text:"Disclosure: Some links on this page may be affiliate links. If you purchase through them, BASARI may earn a commission at no additional cost to you. This does not affect our editorial assessment."},
 {label:"Affiliate link disclosure (Hindi)",text:"खुलासा: इस पेज के कुछ लिंक एफिलिएट लिंक हो सकते हैं। इनके माध्यम से खरीदारी करने पर BASARI को कमीशन मिल सकता है; आपको अतिरिक्त शुल्क नहीं देना होगा। इससे हमारी संपादकीय राय प्रभावित नहीं होती।"},
 {label:"Sponsored content label",text:"SPONSORED CONTENT — This material is paid for by the named sponsor. BASARI's independent editorial team has not presented it as a government announcement or official endorsement."},
];
export default function RevenueReadinessPanel(){
 const [active,setActive]=useState(0);
 const [copied,setCopied]=useState(false);
 const current=useMemo(()=>disclosures[active],[active]);
 const copy=()=>{void navigator.clipboard?.writeText(current.text).then(()=>setCopied(true)).catch(()=>setCopied(false));};
 return <section className="cc-revenue-panel">
  <header className="cc-revenue-head"><div><span>REVENUE GOVERNANCE</span><h2>Ads, affiliate & sponsor readiness</h2><p>Define safe placements and prepare clear disclosure text before connecting any advertising or partner account. No ads are currently being served and no revenue is being reported.</p></div><BadgeIndianRupee size={25}/></header>
  <div className="cc-revenue-alert"><AlertTriangle size={17}/><span>Do not claim earnings, impressions, clicks or partner approval until a provider is connected and its reports are verified. Keep public-service information independent of paid placement.</span></div>
  <div className="cc-revenue-stats"><article><small>AD PROVIDERS</small><b>Not connected</b></article><article><small>AFFILIATE PARTNERS</small><b>Not connected</b></article><article><small>VERIFIED REVENUE</small><b>Not available</b></article></div>
  <div className="cc-revenue-section"><div className="cc-revenue-title"><ShieldCheck size={17}/><b>Placement safety matrix</b></div><div className="cc-revenue-placement">{placements.map(item=><article key={item.name}><span className={item.allowed?"allowed":"blocked"}>{item.allowed?"Allowed with label":"Blocked"}</span><div><b>{item.name}</b><small>{item.location}</small><p>{item.reason}</p></div></article>)}</div></div>
  <div className="cc-revenue-section"><div className="cc-revenue-title"><CheckCircle2 size={17}/><b>Disclosure copy preview</b></div><div className="cc-revenue-tabs">{disclosures.map((item,index)=><button key={item.label} type="button" className={active===index?"active":""} onClick={()=>{setActive(index);setCopied(false);}}>{item.label}</button>)}</div><div className="cc-revenue-copy"><b>{current.label}</b><p>{current.text}</p><button type="button" onClick={copy}><Copy size={14}/>{copied?"Copied":"Copy disclosure"}</button></div></div>
  <footer><ExternalLink size={15}/><span>Before launch: review applicable Indian advertising and consumer-protection rules, platform policies, affiliate contracts and required disclosures. This readiness panel is not legal advice and does not connect an ad network.</span></footer>
 </section>;
}
