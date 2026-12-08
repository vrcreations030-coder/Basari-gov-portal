import { useMemo, useState } from "react";
import { ExternalLink, Search, ShieldCheck, AlertTriangle, Phone, Smartphone, Globe2 } from "lucide-react";

type Entry = { category: "Helpline" | "Government app" | "Citizen service"; name: string; detail: string; publisher: string; url: string; note: string };
const entries: Entry[] = [
  {category:"Helpline",name:"112 · Emergency response",detail:"Police, fire and emergency assistance",publisher:"Ministry of Home Affairs",url:"https://www.mha.gov.in/emergency-response-support-system-erss",note:"Confirm state routing and availability before making local claims."},
  {category:"Helpline",name:"1930 · Cyber financial fraud",detail:"Report cyber financial fraud promptly",publisher:"National Cyber Crime Reporting Portal",url:"https://www.cybercrime.gov.in/",note:"Do not promise case resolution or response time."},
  {category:"Helpline",name:"181 · Women helpline",detail:"Support for women in distress",publisher:"National Portal of India",url:"https://www.india.gov.in/directory/helpline",note:"State operation and availability may vary."},
  {category:"Helpline",name:"1098 · Child helpline",detail:"Support for children in distress or at risk",publisher:"National Portal of India",url:"https://www.india.gov.in/directory/helpline",note:"Reconfirm current routing before publication."},
  {category:"Helpline",name:"1915 · Consumer helpline",detail:"Consumer complaints and guidance",publisher:"Department of Consumer Affairs",url:"https://consumerhelpline.gov.in/",note:"Official consumer portal."},
  {category:"Helpline",name:"1947 · Aadhaar assistance",detail:"Aadhaar-related assistance",publisher:"UIDAI",url:"https://uidai.gov.in/",note:"Confirm current contact details on UIDAI."},
  {category:"Helpline",name:"139 · Railway assistance",detail:"Railway enquiry and passenger assistance",publisher:"Indian Railways",url:"https://www.india.gov.in/directory/helpline",note:"Confirm current service scope."},
  {category:"Helpline",name:"14416 · Tele-MANAS",detail:"Tele-mental health support",publisher:"Ministry of Health and Family Welfare",url:"https://mohfw.gov.in/",note:"Verify current service details before adding hours or language claims."},
  {category:"Government app",name:"UMANG",detail:"Access participating government services",publisher:"NeGD / MeitY",url:"https://web.umang.gov.in/",note:"Link to official web destination; verify app-store publisher separately."},
  {category:"Government app",name:"DigiLocker",detail:"Issued digital documents and sharing",publisher:"Ministry of Electronics and IT",url:"https://www.digilocker.gov.in/",note:"Do not host APKs or third-party mirrors."},
  {category:"Government app",name:"mAadhaar",detail:"Aadhaar profile and UIDAI services",publisher:"UIDAI",url:"https://uidai.gov.in/",note:"Verify the app-store publisher before linking an app listing."},
  {category:"Government app",name:"Postinfo",detail:"India Post information and services",publisher:"Department of Posts",url:"https://www.indiapost.gov.in/",note:"Official department destination."},
  {category:"Government app",name:"mParivahan",detail:"Transport and vehicle-related services",publisher:"Ministry of Road Transport and Highways",url:"https://parivahan.gov.in/",note:"Verify app-store publisher before linking an app listing."},
  {category:"Government app",name:"BHIM",detail:"UPI payments through BHIM",publisher:"NPCI",url:"https://www.bhimupi.org.in/",note:"Do not imply BASARI processes payments."},
  {category:"Government app",name:"Mission Shakti",detail:"Women and child support information",publisher:"Ministry of Women and Child Development",url:"https://missionshakti.wcd.gov.in/",note:"Official programme destination."},
  {category:"Citizen service",name:"EPFO / UAN",detail:"Member, PF and pension services",publisher:"Employees' Provident Fund Organisation",url:"https://www.epfindia.gov.in/",note:"Users must complete transactions on the official portal."},
  {category:"Citizen service",name:"Voter services",detail:"Electoral registration and voter services",publisher:"Election Commission of India",url:"https://voters.eci.gov.in/",note:"Official voter services portal."},
  {category:"Citizen service",name:"Passport Seva",detail:"Passport application and status services",publisher:"Ministry of External Affairs",url:"https://www.passportindia.gov.in/",note:"Official passport portal."},
  {category:"Citizen service",name:"PAN information",detail:"PAN information and authorized application routes",publisher:"Income Tax Department",url:"https://www.incometaxindia.gov.in/en/pan",note:"Do not direct users to unofficial agents."},
  {category:"Citizen service",name:"NFSA / Ration",detail:"Food security and ration-card information",publisher:"Department of Food and Public Distribution",url:"https://nfsa.gov.in/",note:"State-specific ration services may use separate official portals."},
  {category:"Citizen service",name:"PM-KISAN",detail:"Farmer scheme information and beneficiary services",publisher:"Department of Agriculture and Farmers Welfare",url:"https://pmkisan.gov.in/",note:"Check current eligibility and status only on the official portal."},
  {category:"Citizen service",name:"MP Bhulekh",detail:"Madhya Pradesh land-record portal",publisher:"Government of Madhya Pradesh",url:"https://mpbhulekh.gov.in/",note:"Verify district and record details on the official state portal."},
  {category:"Citizen service",name:"UP Bhulekh",detail:"Uttar Pradesh land-record portal",publisher:"Government of Uttar Pradesh",url:"https://upbhulekh.gov.in/",note:"Verify district and record details on the official state portal."},
  {category:"Citizen service",name:"CPGRAMS",detail:"Central government public grievance portal",publisher:"Department of Administrative Reforms and Public Grievances",url:"https://pgportal.gov.in/",note:"Use the portal for grievance submission and tracking."},
  {category:"Citizen service",name:"ABHA / ABDM",detail:"Ayushman Bharat Digital Mission health account portal",publisher:"National Health Authority",url:"https://abha.abdm.gov.in/",note:"Review privacy information before creating or sharing a health account."}
];

export default function CitizenDirectoryPanel() {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => entries.filter(item =>
    (category === "All" || item.category === category) &&
    (item.name + " " + item.detail + " " + item.publisher).toLowerCase().includes(query.toLowerCase())
  ), [category, query]);
  const counts = ["Helpline", "Government app", "Citizen service"].map(label => ({label,total:entries.filter(item=>item.category===label).length}));
  return <section className="cc-directory">
    <div className="cc-directory-head"><div><span>PUBLIC-FACING REFERENCE REGISTER</span><h2>Citizen services directory</h2><p>Curated official destinations used by the public directory. This panel is read-only; it does not perform Aadhaar, PAN, IFSC, PIN or payment lookups.</p></div><ShieldCheck size={20}/></div>
    <div className="cc-directory-stats">{counts.map(item=><article key={item.label}><small>{item.label}</small><b>{item.total}</b></article>)}</div>
    <div className="cc-directory-controls"><label><Search size={15}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search service, publisher or helpline"/></label><div>{["All","Helpline","Government app","Citizen service"].map(item=><button key={item} className={category===item?"active":""} onClick={()=>setCategory(item)}>{item}</button>)}</div></div>
    <div className="cc-directory-list">{filtered.map(item=><article key={item.category+item.name}><div className="cc-directory-icon">{item.category==="Helpline"?<Phone size={16}/>:item.category==="Government app"?<Smartphone size={16}/>:<Globe2 size={16}/>}</div><div className="cc-directory-copy"><b>{item.name}</b><span>{item.detail}</span><small>{item.publisher}</small><em>{item.note}</em></div><a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={"Open official source for "+item.name}><ExternalLink size={15}/></a></article>)}</div>
    <div className="cc-directory-warning"><AlertTriangle size={16}/><span><b>Verification gate:</b> These are reference destinations, not a live-verified register. No automated link checks or last-verified timestamps are claimed. Recheck each authority's current page, number and state coverage before production publication.</span></div>
    {filtered.length===0&&<p className="cc-directory-empty">No matching directory entry.</p>}
  </section>;
}
