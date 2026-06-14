import { useState, useRef } from "react";

// ── Sample data ────────────────────────────────────────────────────────────────
const SAMPLES = [
  { id:"fin",  name:"Q3_Financials.pdf",   icon:"📊", desc:"Quarterly earnings report",
    preview:"Q3 Revenue: $4.2M\nEBITDA margin: 18.3%\nNet profit after tax: $760K\nForecast revised upward...",
    keywords:["revenue","profit","EBITDA","quarterly","forecast","audit","balance","equity"] },
  { id:"enc",  name:"Encryption_RFC.pdf",  icon:"📄", desc:"Cryptography specification",
    preview:"Abstract: This document specifies\nthe AES block cipher in CBC mode.\nKey derivation via PBKDF2...\nNonce generation requirements...",
    keywords:["encryption","cipher","AES","key","nonce","block","padding","IV"] },
  { id:"med",  name:"Medical_Records.pdf", icon:"📋", desc:"Patient clinical data",
    preview:"Patient ID: 00482-B\nDiagnosis: Type 2 Diabetes\nMedication: Metformin 500mg\nBlood glucose: 126 mg/dL...",
    keywords:["patient","diagnosis","medication","dosage","blood","pressure","glucose","allergy"] },
  { id:"proj", name:"Project_Phoenix.pdf", icon:"📝", desc:"Engineering project plan",
    preview:"Sprint 4 — Milestone Review\nBacklog items: 14 open\nStakeholder sign-off pending\nBudget utilisation: 67%...",
    keywords:["milestone","sprint","backlog","stakeholder","deliverable","roadmap","budget","risk"] },
  { id:"res",  name:"Research_Paper.pdf",  icon:"🔬", desc:"Academic research draft",
    preview:"Abstract: We present a novel\nmethodology for dataset analysis.\nHypothesis confirmed at p<0.05\nCitation count: 42...",
    keywords:["abstract","hypothesis","methodology","results","analysis","citation","dataset","peer"] },
];

// ── Helpers ────────────────────────────────────────────────────────────────────
function hashKw(kw) {
  let h = 0;
  for (let i = 0; i < kw.length; i++) h = (Math.imul(h, 31) + kw.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function xtoken(kw) {
  return "0x" + hashKw(kw).toString(16).padStart(8, "0").toUpperCase();
}
function sha256ish(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2 = Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return ((4294967296*(2097151&h2)+h1)>>>0).toString(16).padStart(16,"0").toUpperCase();
}
function gibberish(seed, len = 200) {
  let s = seed; const chars = "ABCDEFabcdef0123456789+/=\n";
  let out = "";
  for (let i = 0; i < len; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    out += chars[s % chars.length];
    if (i % 22 === 21) out += "\n";
  }
  return out;
}
function extractKeywordsFromText(text, name) {
  const stopwords = new Set(["the","and","for","that","this","with","from","are","was","were","have","has","been","will","not","but","they","their","what","when","which","who","how","its","can","may","our","your","all","any","one","two","per","via","also","into","more","over","some","than","then","each","both","such","even","much","most","only","very","just","been","said","use","used","after","before","about","above","below","first","last","next","new","old","own","same","other","these","those","like","well","back","here","there","where","make","made","come","came","take","took","time","year","way","day","man","get","got","see","saw","know","knew","find","found","give","gave","good","great","long","little","right","big","high","low","still","never","again","always","often","now","then","here","there","too","very","just","also"]);
  const words = text.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/);
  const freq = {};
  words.forEach(w => { if (w.length > 4 && !stopwords.has(w)) freq[w] = (freq[w]||0)+1; });
  const fromName = name.replace(/\.[^.]+$/,"").split(/[_\-\s]+/).filter(w=>w.length>3).map(w=>w.toLowerCase());
  const sorted = Object.entries(freq).sort((a,b)=>b[1]-a[1]).map(e=>e[0]);
  const combined = [...new Set([...fromName, ...sorted])].slice(0, 8);
  return combined.length >= 4 ? combined : [...combined, "document","secure","private","data"].slice(0,8);
}

// ── Animation Panel ────────────────────────────────────────────────────────────
function AnimPanel({ anim, searchAnim }) {
  const empty = !anim && !searchAnim;
  return (
    <div style={A.panel}>
      {empty && (
        <div style={A.empty}>
          <div style={A.emptyIcon}>◀</div>
          <div style={A.emptyText}>Upload a document to see the encryption pipeline</div>
        </div>
      )}

      {anim && (
        <>
          {/* Step 1: document preview */}
          <div style={A.step}>
            <div style={A.stepNum(anim.phase==="doc", anim.phase!=="doc")}>1</div>
            <div style={{flex:1}}>
              <div style={A.stepTitle}>Document uploaded</div>
              {anim.phase === "doc" || anim.docVisible ? (
                <div style={A.docCard}>
                  <div style={A.docCardHeader}>
                    <span style={A.docIcon}>{anim.doc.icon}</span>
                    <span style={A.docName}>{anim.doc.name}</span>
                  </div>
                  <pre style={A.docPreview}>{anim.doc.preview || anim.doc.desc}</pre>
                </div>
              ) : null}
            </div>
          </div>

          {/* Step 2: keywords extracted */}
          {(anim.phase === "keywords" || anim.phase === "hash" || anim.phase === "send" || anim.phase === "done") && (
            <div style={A.step}>
              <div style={A.stepNum(anim.phase==="keywords", ["hash","send","done"].includes(anim.phase))}>2</div>
              <div style={{flex:1}}>
                <div style={A.stepTitle}>Keywords extracted</div>
                <div style={A.kwRow}>
                  {anim.visibleKws.map(kw => (
                    <span key={kw} style={A.kwChip}>{kw}</span>
                  ))}
                  {anim.phase === "keywords" && anim.visibleKws.length < anim.doc.keywords.length && (
                    <span style={A.kwPulse}>...</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: hashing */}
          {(anim.phase === "hash" || anim.phase === "send" || anim.phase === "done") && (
            <div style={A.step}>
              <div style={A.stepNum(anim.phase==="hash", ["send","done"].includes(anim.phase))}>3</div>
              <div style={{flex:1}}>
                <div style={A.stepTitle}>Encrypted for server</div>
                <div style={{display:"flex", gap:10, marginTop:8, alignItems:"flex-start"}}>
                  {/* hashed doc */}
                  <div style={{flex:1}}>
                    <div style={A.hashLabel}>Document hash</div>
                    <div style={A.hashBox}>
                      <pre style={A.hashText}>{anim.docHash ? gibberish(parseInt(anim.docHash.slice(0,8),16)||1, 120) : ""}</pre>
                    </div>
                  </div>
                  {/* keyword tokens */}
                  <div style={{flex:1}}>
                    <div style={A.hashLabel}>Keyword tokens</div>
                    <div style={{display:"flex", flexDirection:"column", gap:4}}>
                      {anim.doc.keywords.map((kw,i) => (
                        <div key={kw} style={{display:"flex", alignItems:"center", gap:6, opacity: anim.encKws[i] ? 1 : 0.2, transition:"opacity 0.3s"}}>
                          <span style={A.kwSmall}>{kw}</span>
                          <span style={{color:"#FFD200", fontSize:9}}>→</span>
                          <span style={A.tokenSmall}>{xtoken(kw)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: sent to server */}
          {(anim.phase === "send" || anim.phase === "done") && (
            <div style={A.step}>
              <div style={A.stepNum(anim.phase==="send", anim.phase==="done")}>4</div>
              <div style={{flex:1}}>
                <div style={A.stepTitle}>Sent to server</div>
                <div style={A.transmitRow}>
                  <div style={A.nodeBox}>💻 Client</div>
                  <div style={A.trackWrap}>
                    <div style={A.trackLine}/>
                    <div style={{
                      ...A.packet,
                      left: anim.sent ? "calc(100% - 20px)" : "0%",
                      opacity: anim.sent ? 0 : 1,
                    }}>🔒</div>
                    <div style={A.trackLabel}>{anim.sent ? "delivered ✓" : "transmitting..."}</div>
                  </div>
                  <div style={{...A.nodeBox, borderColor: anim.sent?"#FFD200":"#444"}}>🗄 Server</div>
                </div>
                {anim.sent && <div style={A.sentNote}>Plaintext never left the client</div>}
              </div>
            </div>
          )}
        </>
      )}

      {/* Step 5: search */}
      {searchAnim && (
        <div style={{...A.step, borderColor:"#FFD200"}}>
          <div style={A.stepNum(true, searchAnim.done)}>5</div>
          <div style={{flex:1}}>
            <div style={A.stepTitle}>Blind search</div>
            <div style={{display:"flex", flexDirection:"column", gap:8, marginTop:8}}>

              <div style={A.searchRow(true)}>
                <span style={A.searchLabel}>Keyword token</span>
                <span style={A.tokenSmall}>{searchAnim.token}</span>
              </div>

              <div style={A.searchRow(searchAnim.probing)}>
                <span style={A.searchLabel}>Matching on server</span>
                <span style={{fontSize:10, color: searchAnim.probing ? "#FFD200" : "#888"}}>
                  {searchAnim.probing ? "scanning encrypted index..." : "pending"}
                </span>
              </div>

              <div style={A.searchRow(searchAnim.fetching)}>
                <span style={A.searchLabel}>Encrypted record fetched</span>
                <span style={{fontFamily:"monospace", fontSize:9, color:"#FFD200"}}>
                  {searchAnim.fetching ? `0x${sha256ish(searchAnim.kw).slice(0,16)}...` : ""}
                </span>
              </div>

              <div style={A.searchRow(searchAnim.done)}>
                <span style={A.searchLabel}>Decrypted on client</span>
                {searchAnim.done && (
                  <span style={{fontSize:11, fontWeight:700, color: searchAnim.result.length ? "#FFD200" : "#aaa"}}>
                    {searchAnim.result.length ? searchAnim.result.join(", ") : "no match"}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Server Panel doc card ──────────────────────────────────────────────────────
function ServerDoc({ doc }) {
  const seed = parseInt(sha256ish(doc.name).slice(0,8),16)||1;
  return (
    <div style={SV.docCard}>
      <div style={SV.docCardTop}>
        <span style={SV.docIcon}>{doc.icon}</span>
        <div>
          <div style={SV.docEncName}>{sha256ish(doc.name).slice(0,18)}...</div>
          <div style={SV.docSub}>encrypted document</div>
        </div>
      </div>
      <pre style={SV.gibberish}>{gibberish(seed, 160)}</pre>
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────────
export default function App() {
  const [vault, setVault]         = useState([]);
  const [indexedKws, setIndexedKws] = useState({});
  const [anim, setAnim]           = useState(null);
  const [searchAnim, setSearchAnim] = useState(null);
  const [query, setQuery]         = useState("");
  const [queryResult, setQueryResult] = useState(null);
  const [dropActive, setDropActive] = useState(false);
  const [libOpen, setLibOpen]     = useState(false);
  const fileRef = useRef();

  // ── run upload pipeline ──
  function runPipeline(doc) {
    setSearchAnim(null);
    setQueryResult(null);

    // phase: doc
    setAnim({ phase:"doc", doc, docVisible:true, visibleKws:[], encKws:[], docHash:"", sending:false, sent:false });

    const T = (ms, fn) => setTimeout(fn, ms);

    // phase: keywords — pop in one by one
    T(900, () => {
      setAnim(p => p ? {...p, phase:"keywords"} : p);
      doc.keywords.forEach((_, i) => {
        T(200 + i * 280, () => {
          setAnim(p => p ? {...p, visibleKws:[...p.visibleKws, doc.keywords[i]]} : p);
        });
      });
    });

    const afterKws = 900 + 200 + doc.keywords.length * 280 + 400;

    // phase: hash
    T(afterKws, () => {
      const dh = sha256ish(doc.name);
      setAnim(p => p ? {...p, phase:"hash", docHash:dh} : p);
      doc.keywords.forEach((kw, i) => {
        T(150 + i * 180, () => {
          setAnim(p => p ? {...p, encKws:[...p.encKws, xtoken(kw)]} : p);
        });
      });
    });

    const afterHash = afterKws + 150 + doc.keywords.length * 180 + 500;

    // phase: send
    T(afterHash, () => {
      setAnim(p => p ? {...p, phase:"send", sending:true} : p);
      T(1600, () => {
        setAnim(p => p ? {...p, sent:true, phase:"done"} : p);
        commitDoc(doc);
      });
    });
  }

  function commitDoc(doc) {
    setVault(prev => {
      if (prev.find(v => v.name === doc.name)) return prev;
      return [...prev, doc];
    });
    setIndexedKws(prev => {
      const next = {...prev};
      doc.keywords.forEach(kw => {
        if (!next[kw]) next[kw] = [];
        if (!next[kw].includes(doc.name)) next[kw].push(doc.name);
      });
      return next;
    });
  }

  // ── search ──
  function doSearch() {
    const q = query.trim().toLowerCase();
    if (!q || vault.length === 0) return;
    const token = xtoken(q);
    const matches = indexedKws[q] || [];
    setQueryResult({ q, matches });
    setSearchAnim({ kw:q, token, probing:false, fetching:false, done:false, result:matches });
    setTimeout(() => setSearchAnim(p => p ? {...p, probing:true}  : p), 400);
    setTimeout(() => setSearchAnim(p => p ? {...p, fetching:true} : p), 1300);
    setTimeout(() => setSearchAnim(p => p ? {...p, done:true}     : p), 2300);
  }

  // ── file handling ──
  function handleRealFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const keywords = extractKeywordsFromText(text, file.name);
      const preview = text.replace(/[^\x20-\x7E\n]/g," ").slice(0,200).trim();
      const lines = preview.split("\n").slice(0,5).join("\n");
      const doc = {
        id: file.name,
        name: file.name,
        icon: "📄",
        desc: "Uploaded document",
        preview: lines || "(binary content)",
        keywords,
      };
      runPipeline(doc);
    };
    reader.readAsText(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDropActive(false);
    const sampleId = e.dataTransfer.getData("sampleId");
    if (sampleId) {
      const doc = SAMPLES.find(s => s.id === sampleId);
      if (doc && !vault.find(v => v.name === doc.name)) runPipeline(doc);
      return;
    }
    const file = e.dataTransfer.files[0];
    if (file) handleRealFile(file);
  }

  return (
    <div style={R.root}>

      {/* Header */}
      <div style={R.header}>
        <div style={R.logo}>SEC / SEAL Lab</div>
        <div style={R.headerRight}>
          <span style={R.badge}>Searchable Symmetric Encryption</span>
        </div>
      </div>

      {/* 3-col grid */}
      <div style={R.grid}>

        {/* ── Client ── */}
        <div style={R.panel}>
          <div style={R.panelLabel}>CLIENT</div>

          {/* Drop zone */}
          <div
            style={{...R.dropZone, ...(dropActive ? R.dropActive : {})}}
            onDragOver={e => { e.preventDefault(); setDropActive(true); }}
            onDragLeave={() => setDropActive(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current.click()}
          >
            <input ref={fileRef} type="file" accept=".pdf,.txt" style={{display:"none"}}
              onChange={e => { if(e.target.files[0]) handleRealFile(e.target.files[0]); e.target.value=""; }} />
            <div style={R.dropIcon}>↑</div>
            <div style={R.dropText}>{dropActive ? "Drop to encrypt" : "Drop or click to upload"}</div>
            <div style={R.dropSub}>PDF or TXT</div>
          </div>

          {/* Sample library — collapsible */}
          <div style={R.libWrap}>
            <button style={R.libToggle} onClick={() => setLibOpen(o => !o)}>
              <span>📁 Sample PDFs to upload</span>
              <span style={{fontSize:10, color:"#888"}}>{libOpen ? "▲" : "▼"}</span>
            </button>
            {libOpen && (
              <div style={R.libList}>
                {SAMPLES.map(s => {
                  const indexed = vault.some(v => v.name === s.name);
                  return (
                    <div
                      key={s.id}
                      draggable={!indexed}
                      onDragStart={e => e.dataTransfer.setData("sampleId", s.id)}
                      style={{...R.libFile, opacity: indexed ? 0.4 : 1, cursor: indexed ? "default" : "grab"}}
                    >
                      <span style={{fontSize:16}}>{s.icon}</span>
                      <div style={{flex:1, minWidth:0}}>
                        <div style={R.libFileName}>{s.name} {indexed && <span style={R.indexedTag}>indexed</span>}</div>
                        <div style={R.libFileDesc}>{s.desc}</div>
                        <div style={R.libKwHint}>{s.keywords.slice(0,4).join(", ")}...</div>
                      </div>
                      {!indexed && <span style={{fontSize:11, color:"#888"}}>⠿ drag</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Keyword index — only populated after animation */}
          {vault.length > 0 && (
            <div style={R.kwIndex}>
              <div style={R.kwIndexTitle}>Keyword index</div>
              {vault.map(doc => (
                <div key={doc.name} style={R.kwIndexRow}>
                  <div style={R.kwIndexDoc}>
                    <span style={{fontSize:13}}>{doc.icon}</span>
                    <span style={R.kwIndexDocName}>{doc.name}</span>
                  </div>
                  <div style={R.kwIndexKws}>
                    {doc.keywords.map(kw => (
                      <span
                        key={kw}
                        style={{...R.kwTag, ...(queryResult?.q === kw ? R.kwTagHit : {})}}
                        onClick={() => { setQuery(kw); }}
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Search */}
          {vault.length > 0 && (
            <div style={R.searchWrap}>
              <div style={R.panelLabel}>SEARCH</div>
              <div style={R.searchRow}>
                <input
                  style={R.input}
                  placeholder="Type a keyword..."
                  value={query}
                  onChange={e => { setQuery(e.target.value); setQueryResult(null); }}
                  onKeyDown={e => e.key==="Enter" && doSearch()}
                />
                <button style={R.searchBtn} onClick={doSearch}>→</button>
              </div>
              {queryResult && (
                <div style={{...R.result, borderColor: queryResult.matches.length ? "#FFD200" : "#444"}}>
                  {queryResult.matches.length
                    ? <><span style={{color:"#FFD200", fontWeight:700}}>Found</span> in {queryResult.matches.join(", ")}</>
                    : <span style={{color:"#888"}}>No match found</span>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Animation ── */}
        <AnimPanel anim={anim} searchAnim={searchAnim} />

        {/* ── Server ── */}
        <div style={R.serverPanel}>
          <div style={{...R.panelLabel, color:"#888"}}>SERVER</div>
          <div style={R.serverNote}>Stores encrypted documents only. No plaintext.</div>
          {vault.length === 0
            ? <div style={R.serverEmpty}>No documents stored yet</div>
            : <div style={{display:"flex", flexDirection:"column", gap:12}}>
                {vault.map(doc => <ServerDoc key={doc.name} doc={doc} />)}
              </div>
          }
        </div>

      </div>
    </div>
  );
}

// ── Styles: Root / Client ──────────────────────────────────────────────────────
const R = {
  root: { minHeight:"100vh", background:"#000", color:"#fff", fontFamily:"'Inter',system-ui,sans-serif", padding:"24px 28px" },
  header: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:28, paddingBottom:16, borderBottom:"1px solid #111" },
  logo: { fontSize:18, fontWeight:800, letterSpacing:"-0.03em", color:"#FFD200" },
  headerRight: { display:"flex", alignItems:"center", gap:10 },
  badge: { fontSize:11, color:"#888", letterSpacing:"0.05em", textTransform:"uppercase" },

  grid: { display:"grid", gridTemplateColumns:"1fr 340px 1fr", gap:16, alignItems:"start" },

  panel: { background:"#0a0a0a", border:"1px solid #222", borderRadius:10, padding:20, display:"flex", flexDirection:"column", gap:14 },
  serverPanel: { background:"#0a0a0a", border:"1px solid #222", borderRadius:10, padding:20, display:"flex", flexDirection:"column", gap:12 },
  panelLabel: { fontSize:10, fontWeight:700, letterSpacing:"0.12em", color:"#888", textTransform:"uppercase" },

  dropZone: { border:"1.5px dashed #444", borderRadius:8, padding:"28px 16px", textAlign:"center", cursor:"pointer", transition:"all 0.2s", background:"#050505" },
  dropActive: { borderColor:"#FFD200", background:"#0d0b00" },
  dropIcon: { fontSize:22, color:"#888", marginBottom:6 },
  dropText: { fontSize:13, fontWeight:600, color:"#ccc" },
  dropSub: { fontSize:10, color:"#777", marginTop:3 },

  libWrap: { border:"1px solid #222", borderRadius:8, overflow:"hidden" },
  libToggle: { width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", background:"#0d0d0d", border:"none", color:"#aaa", fontSize:12, fontWeight:600, cursor:"pointer", textAlign:"left" },
  libList: { background:"#080808", borderTop:"1px solid #222", display:"flex", flexDirection:"column", gap:0 },
  libFile: { display:"flex", alignItems:"flex-start", gap:10, padding:"10px 14px", borderBottom:"1px solid #222", userSelect:"none", transition:"opacity 0.2s" },
  libFileName: { fontSize:11, fontWeight:600, color:"#fff", marginBottom:2 },
  libFileDesc: { fontSize:10, color:"#888", marginBottom:3 },
  libKwHint: { fontSize:9, color:"#777", fontStyle:"italic" },
  indexedTag: { fontSize:8, color:"#FFD200", fontWeight:400, marginLeft:4 },

  kwIndex: { background:"#050505", border:"1px solid #222", borderRadius:8, padding:"12px 14px" },
  kwIndexTitle: { fontSize:10, fontWeight:700, letterSpacing:"0.1em", color:"#888", textTransform:"uppercase", marginBottom:10 },
  kwIndexRow: { marginBottom:10 },
  kwIndexDoc: { display:"flex", alignItems:"center", gap:6, marginBottom:5 },
  kwIndexDocName: { fontSize:11, color:"#aaa", fontWeight:600 },
  kwIndexKws: { display:"flex", flexWrap:"wrap", gap:4 },
  kwTag: { fontSize:10, padding:"2px 8px", borderRadius:20, background:"#111", color:"#aaa", border:"1px solid #333", cursor:"pointer", transition:"all 0.15s" },
  kwTagHit: { background:"#1a1500", color:"#FFD200", borderColor:"#FFD200" },

  searchWrap: { display:"flex", flexDirection:"column", gap:8 },
  searchRow: { display:"flex", gap:6 },
  input: { flex:1, padding:"8px 12px", fontSize:12, background:"#0d0d0d", border:"1px solid #333", borderRadius:6, color:"#fff", fontFamily:"inherit", outline:"none" },
  searchBtn: { width:40, fontSize:16, background:"#FFD200", border:"none", borderRadius:6, color:"#000", cursor:"pointer", fontWeight:700 },
  result: { padding:"10px 12px", borderRadius:6, border:"1px solid", fontSize:12, color:"#aaa" },

  serverNote: { fontSize:11, color:"#888" },
  serverEmpty: { fontSize:12, color:"#666", textAlign:"center", padding:"20px 0" },
};

// ── Styles: Animation Panel ────────────────────────────────────────────────────
const A = {
  panel: { background:"#050505", border:"1px solid #FFD200", borderRadius:10, padding:18, display:"flex", flexDirection:"column", gap:0, minHeight:480 },
  empty: { flex:1, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"60px 0" },
  emptyIcon: { fontSize:22, color:"#555", marginBottom:10, transform:"rotate(180deg)" },
  emptyText: { fontSize:13, color:"#888", textAlign:"center", lineHeight:1.6 },

  step: { display:"flex", gap:12, paddingBottom:18, marginBottom:4, borderLeft:"1.5px solid #333", paddingLeft:14, marginLeft:6, position:"relative" },
  stepNum: (active, done) => ({
    width:22, height:22, borderRadius:"50%", flexShrink:0,
    display:"flex", alignItems:"center", justifyContent:"center",
    fontSize:10, fontWeight:700,
    background: done ? "#FFD200" : active ? "#1a1500" : "#0d0d0d",
    color: done ? "#000" : active ? "#FFD200" : "#666",
    border: `1.5px solid ${done ? "#FFD200" : active ? "#FFD200" : "#444"}`,
    transition:"all 0.4s",
    marginLeft:"-19px", marginTop:2, flexShrink:0,
  }),
  stepTitle: { fontSize:12, fontWeight:700, color:"#aaa", textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:8 },

  docCard: { background:"#0d0d0d", border:"1px solid #333", borderRadius:6, overflow:"hidden" },
  docCardHeader: { display:"flex", alignItems:"center", gap:8, padding:"8px 12px", borderBottom:"1px solid #333", background:"#111" },
  docIcon: { fontSize:14 },
  docName: { fontSize:12, fontWeight:600, color:"#fff" },
  docPreview: { fontFamily:"monospace", fontSize:10, color:"#999", padding:"10px 12px", margin:0, lineHeight:1.7, whiteSpace:"pre-wrap", wordBreak:"break-word" },

  kwRow: { display:"flex", flexWrap:"wrap", gap:5 },
  kwChip: { fontSize:10, padding:"3px 9px", borderRadius:20, background:"#0d0b00", color:"#FFD200", border:"1px solid #2a2000", fontWeight:600, transition:"all 0.2s" },
  kwPulse: { fontSize:10, color:"#888", padding:"3px 6px" },

  hashLabel: { fontSize:10, fontWeight:700, letterSpacing:"0.08em", color:"#888", textTransform:"uppercase", marginBottom:5 },
  hashBox: { background:"#0d0d0d", border:"1px solid #333", borderRadius:5, padding:"8px 10px", overflow:"hidden" },
  hashText: { fontFamily:"monospace", fontSize:9, color:"#666", margin:0, lineHeight:1.5, whiteSpace:"pre-wrap", wordBreak:"break-all" },
  kwSmall: { fontSize:10, padding:"1px 6px", borderRadius:20, background:"#111", color:"#aaa", border:"1px solid #333" },
  tokenSmall: { fontFamily:"monospace", fontSize:10, color:"#FFD200" },

  transmitRow: { display:"flex", alignItems:"center", gap:8, marginTop:10 },
  nodeBox: { flexShrink:0, fontSize:11, color:"#aaa", background:"#0d0d0d", border:"1px solid #444", borderRadius:6, padding:"6px 10px", textAlign:"center", transition:"border-color 0.4s" },
  trackWrap: { flex:1, position:"relative", height:32 },
  trackLine: { height:1, background:"#333", position:"absolute", top:"50%", left:0, right:0 },
  packet: { position:"absolute", top:"calc(50% - 10px)", fontSize:16, transition:"left 1.4s cubic-bezier(0.4,0,0.2,1), opacity 0.3s 1.3s", zIndex:2 },
  trackLabel: { position:"absolute", bottom:0, left:0, right:0, textAlign:"center", fontSize:10, color:"#888", fontFamily:"monospace" },
  sentNote: { marginTop:6, fontSize:11, color:"#FFD200", background:"#0d0b00", border:"1px solid #2a2000", borderRadius:5, padding:"5px 10px", textAlign:"center" },

  searchRow: (active) => ({
    display:"flex", alignItems:"center", justifyContent:"space-between",
    background: active ? "#0d0b00" : "#0a0a0a",
    border: `1px solid ${active ? "#2a2000" : "#333"}`,
    borderRadius:6, padding:"8px 11px",
    opacity: active ? 1 : 0.35,
    transition:"all 0.5s",
  }),
  searchLabel: { fontSize:11, color:"#aaa" },
};

// ── Styles: Server ─────────────────────────────────────────────────────────────
const SV = {
  docCard: { background:"#0a0a0a", border:"1px solid #333", borderRadius:8, overflow:"hidden" },
  docCardTop: { display:"flex", alignItems:"center", gap:10, padding:"10px 12px", background:"#0d0d0d", borderBottom:"1px solid #333" },
  docIcon: { fontSize:18 },
  docEncName: { fontFamily:"monospace", fontSize:11, color:"#aaa", marginBottom:2 },
  docSub: { fontSize:10, color:"#777", textTransform:"uppercase", letterSpacing:"0.06em" },
  gibberish: { fontFamily:"monospace", fontSize:9, color:"#4a4a4a", padding:"10px 12px", margin:0, lineHeight:1.6, whiteSpace:"pre-wrap", wordBreak:"break-all", maxHeight:100, overflow:"hidden" },
};