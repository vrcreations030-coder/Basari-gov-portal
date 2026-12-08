import { apiUrl, safeExternalUrl } from "./api";
import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, BookOpen, Building2, ChevronDown, ExternalLink, FileCheck2, FileText, Globe2, Home, Menu, Search, ShieldCheck, Smartphone, X } from "lucide-react";

type Region = "ALL" | "CENTRAL" | "MP" | "UP";
type Language = "hi" | "en";
type PublishedItem = { id: string; content_type: string; title: string; title_hi?: string | null; slug: string; summary: string | null; summary_hi?: string | null; article_body?: string | null; details_json?: string | null; official_source_url: string; announcement_date: string | null; first_published_at: string | null; last_updated_at: string | null; next_review_at?: string | null; revision_count?: number; department_name_en: string | null; department_name_hi: string | null; level: string; state_code: string | null };
type GovernmentUnit = { id: string; level: string; state_code: string | null; unit_type: string; name_en: string; name_hi: string | null; official_url: string | null; verification_status: string };

function formatDisplayDate(value: string | null | undefined, language: Language): string | null {
  if (!value) return null;
  let date: Date;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  } else {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return null;
    date = new Date(timestamp);
  }
  try {
    return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
    }).format(date);
  } catch {
    return null;
  }
}

const copy = {
  hi: {
    strap: "स्वतंत्र सरकारी जानकारी पोर्टल", title: "सरकारी जानकारी,", titleAccent: "अब समझना आसान।",
    intro: "केंद्र सरकार, मध्य प्रदेश और उत्तर प्रदेश की योजनाओं, भर्ती, परिणाम और नागरिक सेवाओं की जानकारी — आधिकारिक स्रोतों के साथ।",
    search: "योजना, नौकरी, विभाग या सेवा खोजें…", searchBtn: "खोजें",
    schemes: "सरकारी योजनाएँ", updates: "नए अपडेट", services: "नागरिक सेवाएँ", departments: "विभाग निर्देशिका",
    latest: "ताज़ा सरकारी अपडेट", all: "सभी अपडेट", empty: "सत्यापित अपडेट प्रकाशित होने पर यहाँ दिखाई देंगे।",
    emptySub: "हम अभी आधिकारिक स्रोतों की समीक्षा और डेटा कनेक्शन तैयार कर रहे हैं।",
    quick: "लोकप्रिय नागरिक सेवाएँ", weather: "मौसम और AQI", metals: "सोना और चाँदी",
    pending: "डेटा कनेक्शन बाकी", selected: "जानकारी का क्षेत्र", central: "केंद्र", mp: "मध्य प्रदेश", up: "उत्तर प्रदेश", allIndia: "सभी क्षेत्र",
    trust: "स्रोत पहले, जानकारी बाद में", trustText: "हर प्रकाशित अपडेट के साथ आधिकारिक स्रोत, तारीख और अंतिम समीक्षा की जानकारी दी जाएगी।",
    disclaimer: "यह एक स्वतंत्र सूचना सेवा है, सरकारी वेबसाइट नहीं। आवेदन या भुगतान केवल संबंधित आधिकारिक पोर्टल पर ही करें।",
    footer: "BASARI · स्वतंत्र सूचना प्रकाशक"
  },
  en: {
    strap: "Independent government information portal", title: "Government information,", titleAccent: "made easier to understand.",
    intro: "Schemes, recruitment, results and citizen services from Central Government, Madhya Pradesh and Uttar Pradesh — with official sources.",
    search: "Search schemes, jobs, departments or services…", searchBtn: "Search",
    schemes: "Government schemes", updates: "Latest updates", services: "Citizen services", departments: "Department directory",
    latest: "Latest government updates", all: "All updates", empty: "Verified updates will appear here once published.",
    emptySub: "We are reviewing official sources and preparing the data connection.",
    quick: "Popular citizen services", weather: "Weather & AQI", metals: "Gold & silver",
    pending: "Data connection pending", selected: "Information region", central: "Central", mp: "Madhya Pradesh", up: "Uttar Pradesh", allIndia: "All regions",
    trust: "Sources before stories", trustText: "Every published update will show its official source, date and last review information.",
    disclaimer: "This is an independent information service, not a government website. Apply or pay only on the relevant official portal.",
    footer: "BASARI · Independent information publisher"
  }
};

const serviceCards = [
  { icon: Smartphone, title: "DigiLocker", desc: "डिजिटल दस्तावेज़", descEn: "Digital documents", url: "https://www.digilocker.gov.in/" },
  { icon: Globe2, title: "UMANG", desc: "सरकारी सेवाएँ", descEn: "Government services", url: "https://web.umang.gov.in/" },
  { icon: FileCheck2, title: "UIDAI / Aadhaar", desc: "आधार सेवाएँ", descEn: "Aadhaar services", url: "https://uidai.gov.in/" },
  { icon: Building2, title: "India Post", desc: "डाक और ट्रैकिंग", descEn: "Postal services and tracking", url: "https://www.indiapost.gov.in/" },
  { icon: FileText, title: "EPFO / UAN", desc: "PF और पेंशन सेवाएँ", descEn: "Provident fund and pension services", url: "https://www.epfindia.gov.in/" },
  { icon: ShieldCheck, title: "Voter Services", desc: "मतदाता पंजीकरण और सेवाएँ", descEn: "Voter registration and services", url: "https://voters.eci.gov.in/" },
  { icon: Globe2, title: "Passport Seva", desc: "पासपोर्ट आवेदन और स्थिति", descEn: "Passport applications and status", url: "https://www.passportindia.gov.in/" },
  { icon: FileCheck2, title: "PAN Services", desc: "PAN जानकारी और आवेदन", descEn: "PAN information and applications", url: "https://www.incometaxindia.gov.in/en/pan" },
  { icon: Building2, title: "NFSA / Ration", desc: "खाद्य सुरक्षा और राशन जानकारी", descEn: "Food security and ration services", url: "https://nfsa.gov.in/" },
  { icon: FileCheck2, title: "PM-KISAN", desc: "किसान योजना की आधिकारिक सेवाएँ", descEn: "Official farmer-scheme services", url: "https://pmkisan.gov.in/" },
  { icon: Globe2, title: "MP Bhulekh", desc: "मध्य प्रदेश भू-अभिलेख पोर्टल", descEn: "Madhya Pradesh land records portal", url: "https://mpbhulekh.gov.in/" },
  { icon: Globe2, title: "UP Bhulekh", desc: "उत्तर प्रदेश भू-अभिलेख पोर्टल", descEn: "Uttar Pradesh land records portal", url: "https://upbhulekh.gov.in/" },
  { icon: ShieldCheck, title: "CPGRAMS", desc: "केंद्र सरकार जन शिकायत पोर्टल", descEn: "Central Government public grievance portal", url: "https://pgportal.gov.in/" },
  { icon: FileText, title: "ABHA / ABDM", desc: "आयुष्मान भारत डिजिटल मिशन", descEn: "Ayushman Bharat Digital Mission", url: "https://abha.abdm.gov.in/" }
];

const helplineEntries = [
  { number: "112", name: "National Emergency Response", nameHi: "राष्ट्रीय आपातकालीन सहायता", detail: "Police, fire and emergency assistance", detailHi: "पुलिस, अग्निशमन और आपातकालीन सहायता", source: "https://www.mha.gov.in/emergency-response-support-system-erss" },
  { number: "1930", name: "Cyber Crime Helpline", nameHi: "साइबर अपराध हेल्पलाइन", detail: "Report cyber financial fraud promptly", detailHi: "साइबर वित्तीय धोखाधड़ी की तुरंत शिकायत करें", source: "https://www.cybercrime.gov.in/" },
  { number: "181", name: "Women Helpline", nameHi: "महिला हेल्पलाइन", detail: "Support for women in distress; availability can vary by state", detailHi: "संकट में महिलाओं के लिए सहायता; उपलब्धता राज्य के अनुसार बदल सकती है", source: "https://www.india.gov.in/directory/helpline" },
  { number: "1098", name: "Child Helpline", nameHi: "चाइल्ड हेल्पलाइन", detail: "Help for children in distress or at risk", detailHi: "संकट या जोखिम में बच्चों के लिए सहायता", source: "https://www.india.gov.in/directory/helpline" },
  { number: "1915", name: "National Consumer Helpline", nameHi: "राष्ट्रीय उपभोक्ता हेल्पलाइन", detail: "Consumer complaints and guidance", detailHi: "उपभोक्ता शिकायत और मार्गदर्शन", source: "https://consumerhelpline.gov.in/" },
  { number: "1947", name: "UIDAI Aadhaar Helpline", nameHi: "UIDAI आधार हेल्पलाइन", detail: "Aadhaar-related assistance", detailHi: "आधार से संबंधित सहायता", source: "https://uidai.gov.in/" },
  { number: "139", name: "Railway Assistance", nameHi: "रेलवे सहायता", detail: "Railway enquiry and passenger assistance", detailHi: "रेलवे पूछताछ और यात्री सहायता", source: "https://www.india.gov.in/directory/helpline" },
  { number: "14416", name: "Tele-MANAS", nameHi: "टेली-मानस", detail: "National tele-mental health support", detailHi: "राष्ट्रीय टेली-मानसिक स्वास्थ्य सहायता", source: "https://mohfw.gov.in/" }
];

const governmentApps = [
  { name: "UMANG", purpose: "Access multiple participating government services", purposeHi: "कई सरकारी सेवाओं तक एक ही मंच से पहुँच", publisher: "NeGD / Ministry of Electronics and IT", publisherHi: "NeGD / इलेक्ट्रॉनिक्स और सूचना प्रौद्योगिकी मंत्रालय", url: "https://web.umang.gov.in/" },
  { name: "DigiLocker", purpose: "Access and share issued digital documents", purposeHi: "जारी किए गए डिजिटल दस्तावेज़ सुरक्षित रूप से प्राप्त और साझा करें", publisher: "Ministry of Electronics and IT", publisherHi: "इलेक्ट्रॉनिक्स और सूचना प्रौद्योगिकी मंत्रालय", url: "https://www.digilocker.gov.in/" },
  { name: "mAadhaar", purpose: "Aadhaar profile and related UIDAI services", purposeHi: "आधार प्रोफाइल और UIDAI की संबंधित सेवाएँ", publisher: "UIDAI", publisherHi: "UIDAI", url: "https://uidai.gov.in/" },
  { name: "Postinfo", purpose: "India Post information and postal services", purposeHi: "डाक विभाग की जानकारी और डाक सेवाएँ", publisher: "Department of Posts", publisherHi: "डाक विभाग", url: "https://www.indiapost.gov.in/" },
  { name: "mParivahan", purpose: "Transport and vehicle-related services", purposeHi: "परिवहन और वाहन से संबंधित सेवाएँ", publisher: "Ministry of Road Transport and Highways", publisherHi: "सड़क परिवहन और राजमार्ग मंत्रालय", url: "https://parivahan.gov.in/" },
  { name: "BHIM", purpose: "UPI payments through the official BHIM platform", purposeHi: "आधिकारिक BHIM मंच के माध्यम से UPI भुगतान", publisher: "NPCI", publisherHi: "NPCI", url: "https://www.bhimupi.org.in/" },
  { name: "Mission Shakti", purpose: "Information and access to women and child support services", purposeHi: "महिला और बाल सहायता सेवाओं की जानकारी और पहुँच", publisher: "Ministry of Women and Child Development", publisherHi: "महिला एवं बाल विकास मंत्रालय", url: "https://missionshakti.wcd.gov.in/" }
];


function StructuredArticleDetails({ item, language }: { item: PublishedItem; language: Language }) {
  const details = useMemo(() => {
    if (!item.details_json) return {};
    try {
      const parsed: unknown = JSON.parse(item.details_json);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed as Record<string, unknown> : {};
    } catch { return {}; }
  }, [item.details_json]);
  const labels: Record<string, [string, string]> = {
    eligibility: ["पात्रता", "Eligibility"],
    benefits: ["लाभ", "Benefits"],
    documents: ["आवश्यक दस्तावेज़", "Required documents"],
    applicationSteps: ["आवेदन प्रक्रिया", "Application steps"],
    importantDates: ["महत्वपूर्ण तारीखें", "Important dates"],
    vacancies: ["रिक्तियाँ", "Vacancies"],
    qualifications: ["योग्यता", "Qualifications"],
    ageLimit: ["आयु सीमा", "Age limit"],
    fees: ["आवेदन शुल्क", "Application fees"],
    examDates: ["परीक्षा तारीखें", "Exam dates"],
    resultInstructions: ["परिणाम देखने की प्रक्रिया", "How to check the result"]
  };
  const sections = Object.entries(labels).flatMap(([key, label]) => {
    const value = details[key];
    if (!Array.isArray(value)) return [];
    const entries = value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
    return entries.length ? [{ key, title: label[language === "hi" ? 0 : 1], entries }] : [];
  });
  if (!item.article_body && sections.length === 0) return null;
  return <section className="article-structured-details" aria-label={language === "hi" ? "विस्तृत जानकारी" : "Detailed information"}>
    {item.article_body && <div className="article-body-text">{item.article_body}</div>}
    {sections.map(section => <article className="article-detail-section" key={section.key}>
      <h2>{section.title}</h2>
      <ul>{section.entries.map((entry, index) => <li key={index}>{entry}</li>)}</ul>
    </article>)}
  </section>;
}

export default function PublicSite() {
  const [region, setRegion] = useState<Region>(() => {
    try { const saved = localStorage.getItem("basari-region"); return saved === "CENTRAL" || saved === "MP" || saved === "UP" ? saved : "ALL"; } catch { return "ALL"; }
  });
  const [language, setLanguage] = useState<Language>("hi");
  const [serviceFilter, setServiceFilter] = useState("");
  const [readerSize, setReaderSize] = useState<"normal" | "large" | "largest">(() => { try { const saved = localStorage.getItem("basari-reader-size"); return saved === "large" || saved === "largest" ? saved : "normal"; } catch { return "normal"; } });
  const [query, setQuery] = useState(() => { try { return new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("q") ?? ""; } catch { return ""; } });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [publishedItems, setPublishedItems] = useState<PublishedItem[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentAvailable, setContentAvailable] = useState(false);
  const [articleItem, setArticleItem] = useState<PublishedItem | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [departments, setDepartments] = useState<GovernmentUnit[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentsAvailable, setDepartmentsAvailable] = useState(false);
  const t = copy[language];
  const routePath = (typeof window !== "undefined" ? window.location.pathname : "/").replace(/\/+$/, "") || "/";
  const routeContent: Record<string, { title: string; description: string; note: string }> = {
    "/yojana": { title: t.schemes, description: language === "hi" ? "योजनाओं की पात्रता, लाभ, आवश्यक दस्तावेज़ और आधिकारिक आवेदन प्रक्रिया।" : "Eligibility, benefits, required documents and official application steps.", note: t.empty },
    "/updates": { title: t.updates, description: language === "hi" ? "सरकारी भर्ती, परिणाम, नोटिस और घोषणाएँ।" : "Government recruitment, results, notices and announcements.", note: t.empty },
    "/citizen-services": { title: t.services, description: language === "hi" ? "नागरिक सेवाओं के आधिकारिक पोर्टल तक सुरक्षित पहुँच।" : "Direct access to official citizen-service portals.", note: language === "hi" ? "नीचे दिए गए लिंक संबंधित आधिकारिक पोर्टल पर खुलेंगे।" : "Links below open the respective official portals." },
    "/departments": { title: t.departments, description: language === "hi" ? "केंद्र, मध्य प्रदेश और उत्तर प्रदेश के सरकारी विभाग।" : "Government departments across Central, Madhya Pradesh and Uttar Pradesh.", note: language === "hi" ? "आधिकारिक विभाग रिकॉर्ड की समीक्षा और आयात अभी बाकी है।" : "Official department records are still being reviewed and imported." },
    "/state/madhya-pradesh": { title: language === "hi" ? "मध्य प्रदेश सरकारी जानकारी" : "Madhya Pradesh government information", description: language === "hi" ? "मध्य प्रदेश की योजनाएँ, भर्ती, परिणाम और नागरिक सेवाएँ।" : "Schemes, recruitment, results and citizen services for Madhya Pradesh.", note: t.empty },
    "/state/uttar-pradesh": { title: language === "hi" ? "उत्तर प्रदेश सरकारी जानकारी" : "Uttar Pradesh government information", description: language === "hi" ? "उत्तर प्रदेश की योजनाएँ, भर्ती, परिणाम और नागरिक सेवाएँ।" : "Schemes, recruitment, results and citizen services for Uttar Pradesh.", note: t.empty },
    "/central": { title: language === "hi" ? "केंद्र सरकार की जानकारी" : "Central Government information", description: language === "hi" ? "केंद्र सरकार की योजनाएँ, मंत्रालय, भर्ती और नागरिक सेवाएँ।" : "Central Government schemes, ministries, recruitment and citizen services.", note: t.empty },
    "/eligibility": { title: language === "hi" ? "योजना पात्रता कैसे जाँचें" : "How to check scheme eligibility", description: language === "hi" ? "किसी सरकारी योजना की पात्रता, दस्तावेज़ और आवेदन की शर्तें आधिकारिक स्रोत से जाँचने की सरल मार्गदर्शिका।" : "A practical guide to checking scheme eligibility, documents and application conditions against official sources.", note: language === "hi" ? "पात्रता हर योजना और राज्य के अनुसार अलग होती है। अंतिम निर्णय संबंधित विभाग के आधिकारिक नियमों के अनुसार ही होगा।" : "Eligibility varies by scheme and state. The relevant department’s official rules are authoritative." },
    "/disclaimer": { title: "Disclaimer", description: t.disclaimer, note: language === "hi" ? "हम आधिकारिक स्रोतों का संदर्भ देंगे; अंतिम पुष्टि संबंधित विभाग से करें।" : "We reference official sources; confirm final details with the relevant department." },
    "/privacy": { title: language === "hi" ? "गोपनीयता नीति" : "Privacy policy", description: language === "hi" ? "हम अनावश्यक निजी जानकारी एकत्र नहीं करना चाहते। अलर्ट सुविधा शुरू होने पर स्पष्ट सहमति ली जाएगी।" : "We aim to collect no unnecessary personal data. Explicit consent will be required before alerts are enabled.", note: language === "hi" ? "विस्तृत नीति सेवा शुरू होने से पहले प्रकाशित होगी।" : "The full policy will be published before the service launches." },
    "/contact": { title: language === "hi" ? "संपर्क करें" : "Contact BASARI", description: language === "hi" ? "सुधार, स्रोत सत्यापन या वेबसाइट संबंधी सुझाव भेजें।" : "Send corrections, source-verification requests or website feedback.", note: "BASARI · Village Post Basari, District Chhatarpur, Madhya Pradesh 471105, India" },
    "/helplines": { title: language === "hi" ? "महत्वपूर्ण हेल्पलाइन" : "Important helplines", description: language === "hi" ? "आपातकालीन और नागरिक सहायता के आधिकारिक संपर्क नंबर।" : "Official contact numbers for emergency and citizen support.", note: language === "hi" ? "कॉल करने से पहले सेवा और राज्य की उपलब्धता आधिकारिक स्रोत पर जाँचें।" : "Check service and state availability on the official source before calling." },
    "/government-apps": { title: language === "hi" ? "सरकारी ऐप निर्देशिका" : "Government app directory", description: language === "hi" ? "सरकारी सेवाओं के आधिकारिक ऐप और पोर्टल।" : "Official apps and portals for government services.", note: language === "hi" ? "ऐप इंस्टॉल करने से पहले publisher का नाम और आधिकारिक लिंक जाँचें।" : "Check the publisher name and official destination before installing an app." }
  };
  const page = routeContent[routePath];
  const isSearchPage = routePath === "/search";
  const searchTerm = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("q")?.trim() ?? "";
  const articleSlug = routePath.startsWith("/yojana/") || routePath.startsWith("/news/") ? routePath.split("/").filter(Boolean).at(-1) ?? "" : "";
  const routeRegion = routePath === "/state/madhya-pradesh" ? "MP" : routePath === "/state/uttar-pradesh" ? "UP" : routePath === "/central" ? "CENTRAL" : region;
  const isDepartmentRoute = routePath === "/departments" || routePath === "/central" || routePath.startsWith("/state/");
  const isNotFoundRoute = !page && !articleSlug && !isSearchPage && routePath !== "/";
  const isUnavailableArticle = Boolean(articleSlug) && !articleLoading && !articleItem;
  const shouldNoIndex = isSearchPage || isNotFoundRoute || isUnavailableArticle;
  useEffect(() => {
    if (!isDepartmentRoute) { setDepartments([]); return; }
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (routePath === "/central") params.set("level", "central");
    if (routeRegion === "MP" || routeRegion === "UP") { params.set("level", "state"); params.set("state", routeRegion); }
    setDepartmentsLoading(true);
    fetch(apiUrl(`/api/v1/departments?${params.toString()}`), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async res => { if (!res.ok) throw new Error("Directory unavailable"); return res.json() as Promise<{ departments?: GovernmentUnit[] }>; })
      .then(data => { setDepartments(Array.isArray(data.departments) ? data.departments : []); setDepartmentsAvailable(true); })
      .catch(() => { if (!controller.signal.aborted) { setDepartments([]); setDepartmentsAvailable(false); } })
      .finally(() => { if (!controller.signal.aborted) setDepartmentsLoading(false); });
    return () => controller.abort();
  }, [isDepartmentRoute, routePath, routeRegion]);
  useEffect(() => {
    if (!articleSlug) { setArticleItem(null); return; }
    const controller = new AbortController();
    setArticleItem(null);
    setArticleLoading(true);
    fetch(apiUrl(`/api/v1/content/${encodeURIComponent(articleSlug)}`), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async (res) => { if (!res.ok) throw new Error("Article unavailable"); return res.json() as Promise<{ item?: PublishedItem }>; })
      .then(data => setArticleItem(data.item ?? null))
      .catch(() => { if (!controller.signal.aborted) setArticleItem(null); })
      .finally(() => { if (!controller.signal.aborted) setArticleLoading(false); });
    return () => controller.abort();
  }, [articleSlug]);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: isSearchPage ? "50" : "8" });
    if (routeRegion !== "ALL") params.set("region", routeRegion);
    if (routePath === "/yojana") params.set("type", "scheme");
    if (isSearchPage && searchTerm) params.set("q", searchTerm);
    setContentLoading(true);
    fetch(apiUrl(`/api/v1/content?${params.toString()}`), { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (!res.ok) throw new Error("Published content unavailable");
        return res.json() as Promise<{ items?: PublishedItem[] }>;
      })
      .then((data) => {
        setPublishedItems(Array.isArray(data.items) ? data.items : []);
        setContentAvailable(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPublishedItems([]);
          setContentAvailable(false);
        }
      })
      .finally(() => { if (!controller.signal.aborted) setContentLoading(false); });
    return () => controller.abort();
  }, [routeRegion, routePath, isSearchPage, searchTerm]);
  useEffect(() => {
    if (!mobileMenu) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileMenu(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenu]);
  useEffect(() => {
    const title = articleItem?.title ?? page?.title ?? (language === "hi" ? "सरकारी जानकारी, एक जगह" : "Government information, in one place");
    const fullTitle = title + " | BASARI";
    document.title = fullTitle;
    const description = articleItem?.summary ?? page?.description ?? t.intro;
    const setMeta = (selector: string, attribute: string, value: string) => {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement("meta");
        if (selector.startsWith('meta[property=')) element.setAttribute("property", selector.match(/property="([^"]+)"/)?.[1] ?? "");
        else element.setAttribute("name", selector.match(/name="([^"]+)"/)?.[1] ?? "");
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:title"]', "content", fullTitle);
    setMeta('meta[property="og:description"]', "content", description);
    const canonicalUrl = window.location.origin + window.location.pathname;
    setMeta('meta[property="og:url"]', "content", canonicalUrl);
    setMeta('meta[property="og:type"]', "content", articleItem ? "article" : "website");
    setMeta('meta[name="twitter:card"]', "content", "summary");
    setMeta('meta[name="robots"]', "content", shouldNoIndex ? "noindex,follow" : "index,follow");
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    document.documentElement.lang = language;
  }, [language, page?.title, page?.description, t.intro, articleItem, isSearchPage, shouldNoIndex]);


  const links = useMemo(() => [
    { label: t.schemes, href: "/yojana/" }, { label: t.updates, href: "/updates/" },
    { label: t.services, href: "/citizen-services/" }, { label: t.departments, href: "/departments/" },
    { label: language === "hi" ? "पात्रता जाँच" : "Eligibility", href: "/eligibility/" },
    { label: language === "hi" ? "हेल्पलाइन" : "Helplines", href: "/helplines/" },
    { label: language === "hi" ? "सरकारी ऐप" : "Govt apps", href: "/government-apps/" }
  ], [t]);
  const chooseReaderSize = (value: "normal" | "large" | "largest") => { setReaderSize(value); try { localStorage.setItem("basari-reader-size", value); } catch { /* storage may be unavailable */ } };
  const chooseRegion = (value: Region) => {
    setRegion(value);
    try { localStorage.setItem("basari-region", value); } catch { /* storage may be unavailable */ }
  };
  const search = () => {
    const value = query.trim();
    if (value) window.location.href = "/search/?q=" + encodeURIComponent(value);
  };
  return <div className="public-shell" lang={language} data-reader-size={readerSize}>
    <a className="skip-to-content" href="#main-content">{language === "hi" ? "मुख्य सामग्री पर जाएँ" : "Skip to main content"}</a>
    <div className="public-topline"><span><ShieldCheck size={13}/> {t.strap}</span><span className="topline-right"><label className="topline-region"><span>{t.selected}</span><select aria-label={t.selected} value={region} onChange={event => chooseRegion(event.target.value as Region)}><option value="ALL">{t.allIndia}</option><option value="CENTRAL">{t.central}</option><option value="MP">MP</option><option value="UP">UP</option></select></label><span className="reader-size-controls" role="group" aria-label={language === "hi" ? "पढ़ने के लिए अक्षर आकार" : "Reading text size"}><button type="button" onClick={() => chooseReaderSize("normal")} aria-pressed={readerSize === "normal"} aria-label={language === "hi" ? "सामान्य अक्षर" : "Normal text"}>A</button><button type="button" onClick={() => chooseReaderSize("large")} aria-pressed={readerSize === "large"} aria-label={language === "hi" ? "बड़े अक्षर" : "Large text"}>A+</button><button type="button" onClick={() => chooseReaderSize("largest")} aria-pressed={readerSize === "largest"} aria-label={language === "hi" ? "सबसे बड़े अक्षर" : "Largest text"}>A++</button></span>BASARI · भारत <button onClick={() => setLanguage(language === "hi" ? "en" : "hi")}>{language === "hi" ? "English" : "हिन्दी"}</button></span></div>
    <header className="public-header">
      <a className="public-brand" href="/" aria-label="BASARI home"><span className="public-brand-mark"><ShieldCheck size={25}/></span><span><strong>BASARI</strong><small>GOVERNMENT INFORMATION</small></span></a>
      <nav id="public-main-navigation" className={mobileMenu ? "public-nav show" : "public-nav"} aria-label={language === "hi" ? "मुख्य नेविगेशन" : "Main navigation"}>{links.map(item => { const normalizedHref = item.href.replace(/\/+$/, "") || "/"; const isActive = routePath === normalizedHref || (normalizedHref === "/yojana" && routePath.startsWith("/yojana/")) || (normalizedHref === "/updates" && routePath.startsWith("/news/")); return <a key={item.href} href={item.href} className={isActive ? "active" : undefined} aria-current={isActive ? "page" : undefined} onClick={() => setMobileMenu(false)}>{item.label}</a>; })}</nav>
      <div className="header-actions"><button className="region-select" onClick={() => chooseRegion(region === "ALL" ? "MP" : region === "MP" ? "UP" : region === "UP" ? "CENTRAL" : "ALL")}><Globe2 size={15}/>{region === "ALL" ? t.allIndia : region === "CENTRAL" ? t.central : region}<ChevronDown size={13}/></button><button className="public-mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label={language === "hi" ? "नेविगेशन खोलें या बंद करें" : "Toggle navigation"} aria-expanded={mobileMenu} aria-controls="public-main-navigation">{mobileMenu ? <X/> : <Menu/>}</button></div>
    </header>
    <main id="main-content">{page ? <section className="route-content">
        <div className="route-breadcrumb"><a href="/">Home</a> / {page.title}</div>
        <span className="section-eyebrow">BASARI INFORMATION DIRECTORY</span>
        <h1>{page.title}</h1>
        <p className="route-description">{page.description}</p>
        {routePath === "/privacy" ? <div className="eligibility-guide-grid"><article className="eligibility-guide-card"><h2>{language === "hi" ? "1. अभी कौन-सी जानकारी रखी जाती है?" : "1. What information is stored today?"}</h2><p>{language === "hi" ? "क्षेत्र चयन और पढ़ने के अक्षर आकार की पसंद आपके ब्राउज़र के local storage में रखी जाती है। खोज शब्द URL में दिख सकता है ताकि परिणाम लिंक साझा किया जा सके।" : "Your region selection and reading text-size preference are stored in your browser local storage. Search terms may appear in the page URL so a results link can be shared."}</p></article><article className="eligibility-guide-card"><h2>{language === "hi" ? "2. खाते और संदेश अलर्ट" : "2. Accounts and message alerts"}</h2><p>{language === "hi" ? "फिलहाल सार्वजनिक पोर्टल पर उपयोगकर्ता खाता, WhatsApp/SMS सदस्यता या भुगतान सुविधा सक्रिय नहीं है। भविष्य में अलर्ट शुरू होने पर स्पष्ट सहमति, उद्देश्य और unsubscribe प्रक्रिया बताई जाएगी।" : "User accounts, WhatsApp/SMS subscriptions and payment features are not currently active on this public portal. Any future alerts will require clear consent and explain their purpose and unsubscribe process."}</p></article><article className="eligibility-guide-card"><h2>{language === "hi" ? "3. आधिकारिक बाहरी वेबसाइटें" : "3. External official websites"}</h2><p>{language === "hi" ? "नागरिक सेवाओं के लिंक आपको संबंधित विभाग या सेवा प्रदाता की वेबसाइट पर ले जाते हैं। वहाँ की गोपनीयता और डेटा प्रक्रिया उस वेबसाइट की अपनी नीति के अधीन होगी।" : "Citizen-service links take you to the relevant department or service provider. Their privacy and data practices are governed by that website’s own policy."}</p></article><article className="eligibility-guide-card"><h2>{language === "hi" ? "4. आवश्यक सुधार और संपर्क" : "4. Updates and contact"}</h2><p>{language === "hi" ? "यह प्रारंभिक गोपनीयता जानकारी है। होस्टिंग लॉग, डेटा प्रतिधारण, कुकीज़ और कानूनी संपर्क विवरण की अंतिम समीक्षा तथा प्रकाशन सेवा के सार्वजनिक लॉन्च से पहले आवश्यक है।" : "This is an initial privacy notice. Hosting logs, data retention, cookies and legal contact details still require final review and publication before public launch."}</p></article><p className="directory-safety-note">{language === "hi" ? "यह पृष्ठ पूर्ण कानूनी गोपनीयता नीति का विकल्प नहीं है।" : "This page is not a substitute for a complete legal privacy policy."}</p></div> : {routePath === "/eligibility" ? <div className="eligibility-guide-grid"><article className="eligibility-guide-card"><h2>{language === "hi" ? "1. योजना की आधिकारिक जानकारी खोलें" : "1. Open the official scheme information"}</h2><p>{language === "hi" ? "योजना का नाम, जारी करने वाला विभाग, लागू राज्य और नवीनतम दिशा-निर्देश की पुष्टि करें।" : "Confirm the scheme name, issuing department, applicable state and latest guidelines."}</p></article><article className="eligibility-guide-card"><h2>{language === "hi" ? "2. पात्रता की हर शर्त मिलाएँ" : "2. Match every eligibility condition"}</h2><p>{language === "hi" ? "आयु, निवास, आय सीमा, श्रेणी, रोजगार/शिक्षा स्थिति और अन्य शर्तें केवल तभी मानें जब वे आधिकारिक नियमों में लिखी हों।" : "Check age, residence, income limits, category, employment or education status and other conditions only where specified in the official rules."}</p></article><article className="eligibility-guide-card"><h2>{language === "hi" ? "3. दस्तावेज़ और तारीखें जाँचें" : "3. Check documents and dates"}</h2><p>{language === "hi" ? "आवश्यक प्रमाण-पत्र, आवेदन शुरू/अंतिम तिथि, शुल्क और नवीनीकरण नियम मूल अधिसूचना से देखें।" : "Use the original notification to verify certificates, opening and closing dates, fees and renewal rules."}</p></article><article className="eligibility-guide-card"><h2>{language === "hi" ? "4. आवेदन केवल आधिकारिक पोर्टल पर करें" : "4. Apply only through the official portal"}</h2><p>{language === "hi" ? "किसी एजेंट को OTP, पासवर्ड या भुगतान न दें। वेबसाइट का डोमेन और विभागीय लिंक जाँचें।" : "Never share OTPs or passwords with agents. Verify the website domain and department link before submitting details or payment."}</p></article><p className="directory-safety-note">{page.note} {language === "hi" ? "यह सामान्य मार्गदर्शिका है, पात्रता प्रमाण-पत्र या सरकारी निर्णय नहीं।" : "This is general guidance, not an eligibility certificate or government decision."}</p><a className="route-home-link" href="/yojana/">{language === "hi" ? "योजनाओं की सूची देखें" : "Browse government schemes"} <ArrowRight size={14}/></a></div> : routePath === "/citizen-services" ? <><label className="route-service-search"><Search size={16}/><input aria-label={language === "hi" ? "नागरिक सेवा खोजें" : "Search citizen services"} value={serviceFilter} onChange={event => setServiceFilter(event.target.value)} placeholder={language === "hi" ? "सेवा खोजें — जैसे राशन, भूमि रिकॉर्ड, पेंशन…" : "Search services — e.g. ration, land records, pension…"}/></label><div className="service-grid route-services">{serviceCards.filter(item => (item.title + " " + item.desc + " " + item.descEn).toLowerCase().includes(serviceFilter.trim().toLowerCase())).map(s=><a href={s.url} target="_blank" rel="noopener noreferrer" className="service-card" key={s.title}><span><s.icon size={20}/></span><div><strong>{s.title}</strong><small>{language === "hi" ? s.desc : s.descEn}</small></div><ExternalLink size={14}/></a>)}</div>{serviceCards.filter(item => (item.title + " " + item.desc + " " + item.descEn).toLowerCase().includes(serviceFilter.trim().toLowerCase())).length===0 && <p className="directory-safety-note">{language === "hi" ? "कोई मिलती-जुलती सेवा नहीं मिली।" : "No matching service found."}</p>}</> : routePath === "/helplines" ? <><div className="directory-entry-grid">{helplineEntries.map(item=><article className="directory-entry-card" key={item.number}><span className="entry-number">{item.number}</span><div><h2>{language === "hi" ? item.nameHi : item.name}</h2><p>{language === "hi" ? item.detailHi : item.detail}</p><a href={item.source} target="_blank" rel="noopener noreferrer">{language === "hi" ? "आधिकारिक स्रोत" : "Official source"} <ExternalLink size={12}/></a></div><a className="entry-call" href={"tel:"+item.number} aria-label={(language === "hi" ? "कॉल करें " : "Call ") + item.number}>{language === "hi" ? "कॉल" : "Call"}</a></article>)}</div><p className="directory-safety-note">{language === "hi" ? "आपात स्थिति में 112 पर कॉल करें। हेल्पलाइन की उपलब्धता और कार्यक्षेत्र राज्य के अनुसार बदल सकते हैं; नवीनतम जानकारी आधिकारिक स्रोत से जाँचें।" : "For emergencies, call 112. Availability and coverage may vary by state; confirm current details with the official source."}</p></> : routePath === "/government-apps" ? <><div className="directory-entry-grid">{governmentApps.map(app=><article className="directory-entry-card app-entry" key={app.name}><span className="app-entry-icon"><Smartphone size={20}/></span><div><h2>{app.name}</h2><p>{language === "hi" ? app.purposeHi : app.purpose}</p><small>{language === "hi" ? "प्रकाशक: " + app.publisherHi : "Publisher: " + app.publisher}</small><a href={app.url} target="_blank" rel="noopener noreferrer">{language === "hi" ? "आधिकारिक वेबसाइट / ऐप जानकारी" : "Official website / app information"} <ExternalLink size={12}/></a></div></article>)}</div><p className="directory-safety-note">{language === "hi" ? "नकली ऐप से बचें। केवल आधिकारिक वेबसाइट से दिए गए ऐप स्टोर लिंक और सत्यापित publisher का उपयोग करें।" : "Avoid fake apps. Use only app-store links provided by the official website and verify the publisher."}</p></> : isDepartmentRoute ? departments.length > 0 ? <div className="department-directory-grid">{departments.map(unit=><article className="department-directory-card" key={unit.id}><span className="published-type">{unit.unit_type.replace("_", " ").toUpperCase()}</span><h2>{language === "hi" ? unit.name_hi || unit.name_en : unit.name_en}</h2><small>{unit.verification_status === "verified" ? (language === "hi" ? "सत्यापित रिकॉर्ड" : "Verified record") : (language === "hi" ? "समीक्षा लंबित" : "Review pending")}</small>{safeExternalUrl(unit.official_url) && <a href={safeExternalUrl(unit.official_url)!} target="_blank" rel="noopener noreferrer">{language === "hi" ? "आधिकारिक विभागीय वेबसाइट" : "Official department website"} <ExternalLink size={13}/></a>}</article>)}</div> : <div className="route-empty"><Building2 size={25}/><strong>{departmentsLoading ? (language === "hi" ? "विभाग निर्देशिका लोड हो रही है…" : "Loading department directory…") : departmentsAvailable ? (language === "hi" ? "इस क्षेत्र के विभाग रिकॉर्ड अभी आयात नहीं हुए हैं।" : "Department records for this region have not been imported yet.") : (language === "hi" ? "विभाग निर्देशिका सेवा अभी उपलब्ध नहीं है।" : "Department directory service is not available yet.")}</strong><p>{language === "hi" ? "आधिकारिक विभाग रिकॉर्ड सत्यापन के बाद ही यहाँ दिखेंगे।" : "Official department records will appear here only after verification."}</p></div> : publishedItems.length > 0 ? <div className="published-list">{publishedItems.map(item => <article className="published-item" key={item.id}><span className="published-type">{item.content_type.replace("_", " ").toUpperCase()}</span><h2><a href={item.content_type === "scheme" ? `/yojana/${item.slug}/` : `/news/${item.slug}/`}>{language === "hi" ? item.title_hi || item.title : item.title}</a></h2>{(language === "hi" ? item.summary_hi || item.summary : item.summary) && <p>{language === "hi" ? item.summary_hi || item.summary : item.summary}</p>}<div className="published-meta">{(language === "hi" ? item.department_name_hi || item.department_name_en : item.department_name_en || item.department_name_hi) || (language === "hi" ? "सरकारी विभाग" : "Government department")} · {formatDisplayDate(item.announcement_date, language) || (language === "hi" ? "तारीख उपलब्ध नहीं" : "Date not provided")}</div>{safeExternalUrl(item.official_source_url) && <a className="official-source-link" href={safeExternalUrl(item.official_source_url)!} target="_blank" rel="noopener noreferrer">Official source <ExternalLink size={13}/></a>}</article>)}</div> : <div className="route-empty"><ShieldCheck size={25}/><strong>{contentLoading ? (language === "hi" ? "सत्यापित रिकॉर्ड खोजे जा रहे हैं…" : "Loading verified records…") : page.note}</strong><p>{t.emptySub}</p><small>VERIFIED CONTENT ONLY</small></div>}
        <a className="route-home-link" href="/">← {language === "hi" ? "मुखपृष्ठ पर वापस जाएँ" : "Back to homepage"}</a>
      </section> : articleSlug ? <section className="route-content article-detail-page">
        <div className="route-breadcrumb"><a href="/">Home</a> / <a href={routePath.startsWith("/yojana/") ? "/yojana/" : "/updates/"}>{routePath.startsWith("/yojana/") ? t.schemes : t.updates}</a> / {articleItem?.title ?? articleSlug}</div>
        {articleItem ? <>
          <span className="section-eyebrow">{articleItem.content_type.replace("_", " ").toUpperCase()} · VERIFIED PUBLISHED RECORD</span>
          <h1>{language === "hi" ? articleItem.title_hi || articleItem.title : articleItem.title}</h1>
          <p className="route-description">{(language === "hi" ? articleItem.summary_hi || articleItem.summary : articleItem.summary) || (language === "hi" ? "इस रिकॉर्ड के लिए विस्तृत सारांश उपलब्ध नहीं है। आधिकारिक सूचना के लिए मूल स्रोत देखें।" : "A detailed summary is not available for this record. Refer to the official source for complete information.")}</p>
          <div className="article-facts">
            <div><small>{language === "hi" ? "विभाग" : "DEPARTMENT"}</small><strong>{articleItem.department_name_hi || articleItem.department_name_en || "—"}</strong></div>
            <div><small>{language === "hi" ? "घोषणा की तारीख" : "ANNOUNCEMENT"}</small><strong>{formatDisplayDate(articleItem.announcement_date, language) || (language === "hi" ? "उपलब्ध नहीं" : "Not provided")}</strong></div>
            <div><small>{language === "hi" ? "अंतिम अपडेट" : "LAST UPDATED"}</small><strong>{formatDisplayDate(articleItem.last_updated_at, language) || (language === "hi" ? "दर्ज नहीं" : "Not recorded")}</strong></div>
            <div><small>{language === "hi" ? "पहली बार प्रकाशित" : "FIRST PUBLISHED"}</small><strong>{formatDisplayDate(articleItem.first_published_at, language) || (language === "hi" ? "दर्ज नहीं" : "Not recorded")}</strong></div>
            <div><small>{language === "hi" ? "अगली समीक्षा" : "NEXT REVIEW"}</small><strong>{formatDisplayDate(articleItem.next_review_at, language) || (language === "hi" ? "निर्धारित नहीं" : "Not scheduled")}</strong></div>
            <div><small>{language === "hi" ? "संशोधन" : "REVISIONS"}</small><strong>{articleItem.revision_count ?? 0}</strong></div>
          </div>
          <StructuredArticleDetails item={articleItem} language={language}/>
          <div className="article-content-grid">
            <article className="article-guide-card">
              <span className="section-eyebrow">{language === "hi" ? "इस जानकारी को कैसे पढ़ें" : "HOW TO USE THIS UPDATE"}</span>
              <h2>{articleItem.content_type === "scheme" ? (language === "hi" ? "योजना की जानकारी" : "Scheme information") : articleItem.content_type === "recruitment" ? (language === "hi" ? "भर्ती सूचना" : "Recruitment notice") : articleItem.content_type === "result" ? (language === "hi" ? "परिणाम सूचना" : "Result notice") : articleItem.content_type === "news" ? (language === "hi" ? "समाचार अपडेट" : "News update") : (language === "hi" ? "सरकारी सूचना" : "Government notice")}</h2>
              <p>{articleItem.content_type === "scheme" ? (language === "hi" ? "पात्रता, लाभ, जरूरी दस्तावेज़, आवेदन की समय-सीमा और प्रक्रिया की पुष्टि आधिकारिक योजना दिशा-निर्देश से करें।" : "Check the official scheme guidelines for eligibility, benefits, required documents, application dates and process.") : articleItem.content_type === "recruitment" ? (language === "hi" ? "पदों की संख्या, योग्यता, आयु सीमा, आरक्षण, शुल्क, परीक्षा और आवेदन की अंतिम तिथि मूल भर्ती विज्ञापन से जाँचें।" : "Check vacancies, qualifications, age limits, reservation, fees, exam details and closing date in the original recruitment notice.") : articleItem.content_type === "result" ? (language === "hi" ? "रोल नंबर, परिणाम सूची, कट-ऑफ, चयन स्थिति और आगे की प्रक्रिया केवल आधिकारिक परिणाम पोर्टल पर जाँचें।" : "Use the official result portal to verify roll number, merit list, cut-off, selection status and next steps.") : articleItem.content_type === "news" ? (language === "hi" ? "यह प्रकाशित समाचार-सारांश है। किसी नीति, योजना या सेवा में बदलाव लागू होने की तारीख आधिकारिक आदेश से जाँचें।" : "This is a published news summary. Verify effective dates and implementation details against the official order.") : (language === "hi" ? "निर्देश, लागू क्षेत्र, जरूरी कार्रवाई और समय-सीमा मूल सरकारी नोटिस में जाँचें।" : "Check instructions, affected region, required action and deadlines in the original government notice.")}</p>
              <div className="article-checklist">
                {(articleItem.content_type === "scheme" ? (language === "hi" ? ["पात्रता और लाभार्थी श्रेणी", "दस्तावेज़ और आवेदन माध्यम", "अंतिम तिथि और आधिकारिक आवेदन लिंक"] : ["Eligibility and beneficiary category", "Documents and application channel", "Deadline and official application link"]) : articleItem.content_type === "recruitment" ? (language === "hi" ? ["पद और शैक्षणिक योग्यता", "आयु सीमा, शुल्क और आरक्षण", "आवेदन व परीक्षा की तारीखें"] : ["Posts and educational qualifications", "Age limit, fee and reservation", "Application and examination dates"]) : articleItem.content_type === "result" ? (language === "hi" ? ["आधिकारिक परिणाम लिंक", "रोल नंबर / आवेदन संख्या", "अगली चयन प्रक्रिया"] : ["Official result link", "Roll number / application number", "Next selection stage"]) : (language === "hi" ? ["मूल आदेश और जारीकर्ता विभाग", "प्रभावी तारीख और लागू क्षेत्र", "आधिकारिक स्पष्टीकरण / संशोधन"] : ["Original order and issuing department", "Effective date and applicable region", "Official clarification or amendments"])).map(point => <div key={point}><ShieldCheck size={15}/><span>{point}</span></div>)}
              </div>
            </article>
            <aside className="article-source-panel"><ShieldCheck size={22}/><div><strong>{language === "hi" ? "आधिकारिक स्रोत से पुष्टि करें" : "Verify with the official source"}</strong><p>{language === "hi" ? "यहाँ उपलब्ध सारांश पूरी सरकारी अधिसूचना का विकल्प नहीं है। आवेदन, पात्रता, अंतिम तिथि और भुगतान संबंधी अंतिम जानकारी संबंधित विभाग से ही जाँचें।" : "This summary is not a substitute for the full government notification. Confirm eligibility, deadlines, applications and payments directly with the department."}</p>{safeExternalUrl(articleItem.official_source_url) ? <a href={safeExternalUrl(articleItem.official_source_url)!} target="_blank" rel="noopener noreferrer">{language === "hi" ? "मूल आधिकारिक सूचना खोलें" : "Open original official source"} <ExternalLink size={14}/></a> : <span>{language === "hi" ? "सुरक्षित आधिकारिक लिंक उपलब्ध नहीं है।" : "A safe official source link is unavailable."}</span>}</div></aside>
          </div>
          <p className="article-disclaimer">{t.disclaimer}</p>
        </> : <div className="route-empty"><ShieldCheck size={25}/><strong>{articleLoading ? (language === "hi" ? "रिकॉर्ड लोड हो रहा है…" : "Loading record…") : (language === "hi" ? "यह प्रकाशित रिकॉर्ड उपलब्ध नहीं है।" : "This published record is not available.")}</strong><p>{language === "hi" ? "केवल प्रकाशित और सत्यापित रिकॉर्ड ही उपलब्ध कराए जाते हैं।" : "Only published and verified records are available."}</p></div>}
        <a className="route-home-link" href="/">← {language === "hi" ? "मुखपृष्ठ पर वापस जाएँ" : "Back to homepage"}</a>
      </section> : isSearchPage ? <section className="route-content search-results-page">
        <div className="route-breadcrumb"><a href="/">Home</a> / {language === "hi" ? "खोज परिणाम" : "Search results"}</div>
        <span className="section-eyebrow">BASARI VERIFIED SEARCH</span>
        <h1>{language === "hi" ? "खोज परिणाम" : "Search results"}</h1>
        <p className="route-description">{language === "hi" ? "आपकी खोज:" : "Your search:"} <strong>{searchTerm || (language === "hi" ? "कोई शब्द नहीं दिया गया" : "No search term entered")}</strong></p>
        {publishedItems.length > 0 ? <div className="published-list">{publishedItems.map(item => <article className="published-item" key={item.id}><span className="published-type">{item.content_type.replace("_", " ").toUpperCase()}</span><h2><a href={item.content_type === "scheme" ? `/yojana/${item.slug}/` : `/news/${item.slug}/`}>{language === "hi" ? item.title_hi || item.title : item.title}</a></h2>{(language === "hi" ? item.summary_hi || item.summary : item.summary) && <p>{language === "hi" ? item.summary_hi || item.summary : item.summary}</p>}<div className="published-meta">{item.department_name_hi || item.department_name_en || "Government department"} · {formatDisplayDate(item.announcement_date, language) || (language === "hi" ? "तारीख उपलब्ध नहीं" : "Date not provided")}</div>{safeExternalUrl(item.official_source_url) && <a className="official-source-link" href={safeExternalUrl(item.official_source_url)!} target="_blank" rel="noopener noreferrer">Official source <ExternalLink size={13}/></a>}</article>)}</div> : <div className="route-empty"><ShieldCheck size={25}/><strong>{contentLoading ? (language === "hi" ? "सत्यापित रिकॉर्ड खोजे जा रहे हैं…" : "Searching verified records…") : language === "hi" ? (contentAvailable ? "इस खोज से कोई प्रकाशित रिकॉर्ड नहीं मिला।" : "प्रकाशित रिकॉर्ड सेवा अभी उपलब्ध नहीं है।") : (contentAvailable ? "No published records matched this search." : "The published-record service is not available yet.")}</strong><p>{language === "hi" ? "केवल आधिकारिक स्रोत से जाँचे और प्रकाशित रिकॉर्ड ही दिखाए जाएँगे।" : "Only records verified against official sources and approved for publication will appear."}</p><small>NO FABRICATED SEARCH RESULTS</small></div>}
        <a className="route-home-link" href="/">← {language === "hi" ? "मुखपृष्ठ पर वापस जाएँ" : "Back to homepage"}</a>
      </section> : routePath === "/" ? <>
      <section className="public-hero">
        <div className="hero-copy"><div className="hero-kicker"><span/> {t.strap}</div><h1>{t.title}<br/><em>{t.titleAccent}</em></h1><p>{t.intro}</p>
          <div className="public-search"><Search size={20} aria-hidden="true"/><input aria-label={language === "hi" ? "सरकारी जानकारी खोजें" : "Search government information"} type="search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&search()} placeholder={t.search}/><button type="button" onClick={search}>{t.searchBtn}<ArrowRight size={16}/></button></div>
          <div className="region-pills"><span>{t.selected}:</span>{(["ALL","CENTRAL","MP","UP"] as Region[]).map(v=><button key={v} className={region===v?"selected":""} onClick={()=>chooseRegion(v)}>{v==="ALL"?t.allIndia:v==="CENTRAL"?t.central:v==="MP"?"MP":"UP"}</button>)}</div>
        </div>
        <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-seal"><ShieldCheck size={65}/><span>VERIFIED<br/>SOURCES</span></div><div className="floating-chip chip-a"><FileCheck2 size={16}/> Official references</div><div className="floating-chip chip-b"><Globe2 size={16}/> Central · MP · UP</div></div>
      </section>
      <section className="public-trust"><div className="trust-icon"><ShieldCheck size={23}/></div><div><strong>{t.trust}</strong><p>{t.trustText}</p></div><span>EDITORIAL INTEGRITY</span></section>
      <section className="public-update-strip" aria-label={language === "hi" ? "सत्यापित सरकारी अपडेट" : "Verified government updates"}>
        <div className="update-strip-label"><span className="update-strip-dot"/>{language === "hi" ? "सत्यापित अपडेट" : "VERIFIED UPDATES"}</div>
        <div className="update-strip-content">{publishedItems.length > 0 ? publishedItems.slice(0, 4).map(item => <a key={item.id} href={item.content_type === "scheme" ? `/yojana/${item.slug}/` : `/news/${item.slug}/`}><span>{item.content_type.replace("_", " ").toUpperCase()}</span>{language === "hi" ? item.title_hi || item.title : item.title}<ArrowRight size={13}/></a>) : <span className="update-strip-empty">{language === "hi" ? "सत्यापित अपडेट प्रकाशित होने पर यहाँ दिखाई देंगे।" : "Verified updates will appear here after publication."}</span>}</div>
      </section>
      <section className="public-section">
        <div className="public-section-head"><div><span className="section-eyebrow">EXPLORE BASARI</span><h2>{language==="hi"?"जानकारी की श्रेणियाँ":"Explore information"}</h2></div></div>
        <div className="category-grid">
          <a href="/yojana/" className="category-card"><span className="category-icon c-blue"><BookOpen/></span><strong>{t.schemes}</strong><small>{language==="hi"?"पात्रता, लाभ और आवेदन प्रक्रिया":"Eligibility, benefits and how to apply"}</small><ArrowRight/></a>
          <a href="/updates/" className="category-card"><span className="category-icon c-gold"><FileText/></span><strong>{t.updates}</strong><small>{language==="hi"?"भर्ती, परिणाम, नोटिस और घोषणाएँ":"Recruitment, results, notices and announcements"}</small><ArrowRight/></a>
          <a href="/citizen-services/" className="category-card"><span className="category-icon c-green"><Smartphone/></span><strong>{t.services}</strong><small>{language==="hi"?"आधिकारिक डिजिटल सेवाओं के लिंक":"Links to official digital services"}</small><ArrowRight/></a>
          <a href="/departments/" className="category-card"><span className="category-icon c-violet"><Building2/></span><strong>{t.departments}</strong><small>{language==="hi"?"केंद्र, MP और UP के विभाग":"Central, MP and UP departments"}</small><ArrowRight/></a>
          <a href="/helplines/" className="category-card"><span className="category-icon c-green"><Smartphone/></span><strong>{language==="hi"?"जरूरी हेल्पलाइन":"Important helplines"}</strong><small>{language==="hi"?"आपातकालीन और नागरिक सहायता नंबर":"Emergency and citizen support contacts"}</small><ArrowRight/></a>
          <a href="/eligibility/" className="category-card"><span className="category-icon c-gold"><FileCheck2/></span><strong>{language==="hi"?"पात्रता जाँच":"Eligibility guide"}</strong><small>{language==="hi"?"योजना की शर्तें और जरूरी दस्तावेज़":"Scheme conditions and required documents"}</small><ArrowRight/></a>
        </div>
      </section>
      <section className="public-section updates-layout">
        <div className="updates-main"><div className="public-section-head"><div><span className="section-eyebrow">OFFICIAL SOURCE TRACKER</span><h2>{t.latest}</h2></div><a href="/updates/">{t.all} <ArrowRight size={15}/></a></div>{publishedItems.length > 0 ? <div className="published-list compact">{publishedItems.slice(0,5).map(item => <article className="published-item" key={item.id}><span className="published-type">{item.content_type.replace("_", " ").toUpperCase()}</span><strong><a href={item.content_type === "scheme" ? `/yojana/${item.slug}/` : `/news/${item.slug}/`}>{language === "hi" ? item.title_hi || item.title : item.title}</a></strong>{(language === "hi" ? item.summary_hi || item.summary : item.summary) && <p>{language === "hi" ? item.summary_hi || item.summary : item.summary}</p>}{safeExternalUrl(item.official_source_url) && <a className="official-source-link" href={safeExternalUrl(item.official_source_url)!} target="_blank" rel="noopener noreferrer">Official source <ExternalLink size={13}/></a>}</article>)}</div> : <div className="empty-updates"><span><Activity size={25}/></span><strong>{contentLoading ? (language === "hi" ? "अपडेट जाँचे जा रहे हैं…" : "Checking published updates…") : t.empty}</strong><p>{t.emptySub}</p><small>{contentAvailable ? "NO MATCHING PUBLISHED POSTS" : "CONTENT SERVICE NOT CONNECTED"}</small></div>}</div>
        <aside className="public-side-cards"><div className="info-widget"><div className="widget-heading"><span><Activity size={17}/>{t.weather}</span><small>DATA PENDING</small></div><strong>—</strong><p>{t.pending}</p></div><div className="info-widget metals"><div className="widget-heading"><span><Globe2 size={17}/>{t.metals}</span><small>DATA PENDING</small></div><div className="metal-values"><span>GOLD <b>—</b></span><span>SILVER <b>—</b></span></div><p>{t.pending}</p></div></aside>
      </section>
      <section className="public-section services-section"><div className="public-section-head"><div><span className="section-eyebrow">OFFICIAL DESTINATIONS</span><h2>{t.quick}</h2></div><a href="/citizen-services/">{t.all} <ArrowRight size={15}/></a></div><div className="service-grid">{serviceCards.map(s=><a href={s.url} target="_blank" rel="noopener noreferrer" className="service-card" key={s.title}><span><s.icon size={20}/></span><div><strong>{s.title}</strong><small>{language === "hi" ? s.desc : s.descEn}</small></div><ExternalLink size={14}/></a>)}</div></section>
</> : null}{!page && !articleSlug && !isSearchPage && routePath !== "/" && <section className="route-content not-found-page">
        <span className="section-eyebrow">BASARI INFORMATION DIRECTORY</span>
        <h1>404 · {language === "hi" ? "पृष्ठ नहीं मिला" : "Page not found"}</h1>
        <p className="route-description">{language === "hi" ? "यह पता उपलब्ध नहीं है या पृष्ठ स्थानांतरित कर दिया गया है।" : "This address is unavailable or the page may have moved."}</p>
        <a className="route-home-link" href="/">← {language === "hi" ? "मुखपृष्ठ पर वापस जाएँ" : "Back to homepage"}</a>
      </section>}    </main>
    <nav className="public-bottom-nav" aria-label="Mobile navigation">
      <a href="/"><Home size={17}/><span>{language === "hi" ? "होम" : "Home"}</span></a>
      <a href="/yojana/"><BookOpen size={17}/><span>{language === "hi" ? "योजनाएँ" : "Schemes"}</span></a>
      <a href="/updates/"><Activity size={17}/><span>{language === "hi" ? "अपडेट" : "Updates"}</span></a>
      <a href="/citizen-services/"><Smartphone size={17}/><span>{language === "hi" ? "सेवाएँ" : "Services"}</span></a>
      <button type="button" onClick={() => setMobileMenu(value => !value)} aria-label={language === "hi" ? "नेविगेशन खोलें या बंद करें" : "Toggle navigation"} aria-expanded={mobileMenu} aria-controls="public-main-navigation"><Menu size={17}/><span>{language === "hi" ? "मेनू" : "Menu"}</span></button>
    </nav>
    <footer className="public-footer"><div><a className="public-brand" href="/"><span className="public-brand-mark"><ShieldCheck size={22}/></span><span><strong>BASARI</strong><small>GOVERNMENT INFORMATION</small></span></a><p>{t.footer}</p></div><div className="footer-address">Village Post Basari, District Chhatarpur,<br/>Madhya Pradesh 471105, India</div><div className="footer-disclaimer">{t.disclaimer}<br/><a href="/disclaimer/">Disclaimer</a> · <a href="/privacy/">Privacy</a> · <a href="/contact/">Contact</a></div></footer>
  </div>;
}
