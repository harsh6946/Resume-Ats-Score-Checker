import { useState, useRef, useCallback, useEffect } from "react";


// ─── Utility helpers ───────────────────────────────────────────────────────────
function cn(...classes) { return classes.filter(Boolean).join(" "); }

function CircularProgress({ value, size = 140, stroke = 10, color = "#6366f1" }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (value / 100) * circ;
  const label = value >= 80 ? "Excellent" : value >= 60 ? "Good" : value >= 40 ? "Average" : "Poor";
  const labelColor = value >= 80 ? "#22c55e" : value >= 60 ? "#6366f1" : value >= 40 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color}
          strokeWidth={stroke} strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1)" }} />
      </svg>
      <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
        <span style={{ fontSize: 32, fontWeight: 800, color: "#1e293b", fontFamily:"'DM Sans',sans-serif", lineHeight:1 }}>{value}</span>
        <span style={{ fontSize: 11, fontWeight: 600, color: labelColor, letterSpacing: "0.08em", marginTop: 2 }}>{label.toUpperCase()}</span>
      </div>
    </div>
  );
}

function MiniProgress({ value, color }) {
  return (
    <div style={{ background:"#f1f5f9", borderRadius:99, height:6, overflow:"hidden" }}>
      <div style={{ height:"100%", width:`${value}%`, background:color, borderRadius:99, transition:"width 1s cubic-bezier(.4,0,.2,1)" }} />
    </div>
  );
}

function Tag({ children, type = "matched" }) {
  const styles = {
    matched: { bg:"#dcfce7", color:"#15803d", border:"#86efac" },
    missing:  { bg:"#fee2e2", color:"#dc2626", border:"#fca5a5" },
    neutral:  { bg:"#f1f5f9", color:"#475569", border:"#cbd5e1" },
  };
  const s = styles[type];
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 10px", borderRadius:99,
      fontSize:12, fontWeight:600, background:s.bg, color:s.color, border:`1px solid ${s.border}`, margin:"2px 3px" }}>
      {type==="matched" && <span style={{fontSize:9}}>✓</span>}
      {type==="missing" && <span style={{fontSize:9}}>✕</span>}
      {children}
    </span>
  );
}

function Card({ children, style }) {
  return (
    <div style={{ background:"#fff", borderRadius:16, border:"1px solid #e2e8f0",
      boxShadow:"0 1px 3px rgba(0,0,0,0.06)", padding:"20px 24px", ...style }}>
      {children}
    </div>
  );
}

function SectionHeading({ icon, title }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
      <span style={{ fontSize:18 }}>{icon}</span>
      <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:"#1e293b", fontFamily:"'DM Sans',sans-serif" }}>{title}</h3>
    </div>
  );
}

// ─── Text Extraction Utilities ─────────────────────────────────────────────────
async function extractTextFromFile(file) {
  if (file.type === "application/pdf") {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedArray = new Uint8Array(e.target.result);
          if (window.pdfjsLib) {
            const pdf = await window.pdfjsLib.getDocument({ data: typedArray }).promise;
            let text = "";
            for (let i = 1; i <= pdf.numPages; i++) {
              const page = await pdf.getPage(i);
              const content = await page.getTextContent();
              text += content.items.map(item => item.str).join(" ") + "\n";
            }
            resolve(text);
          } else {
            resolve("[PDF text extraction requires pdf.js – paste resume text below]");
          }
        } catch {
          resolve("[Could not parse PDF – paste resume text below]");
        }
      };
      reader.readAsArrayBuffer(file);
    });
  }
  if (file.type === "text/plain" || file.name.endsWith(".txt")) {
    return new Promise((res) => {
      const r = new FileReader();
      r.onload = e => res(e.target.result);
      r.readAsText(file);
    });
  }
  // DOCX – read as ArrayBuffer and extract readable text
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = e => {
      try {
        const bytes = new Uint8Array(e.target.result);
        let text = "";
        for (let i = 0; i < bytes.length; i++) {
          const c = bytes[i];
          if (c >= 32 && c < 127) text += String.fromCharCode(c);
          else if (c === 10 || c === 13) text += " ";
        }
        text = text.replace(/\s{3,}/g, " ").trim();
        res(text.length > 100 ? text : "[Paste resume text in the box below for DOCX files]");
      } catch {
        res("[Could not read file]");
      }
    };
    r.readAsArrayBuffer(file);
  });
}

function analyzeResume(resumeText, jobDescription) {
  const resume = resumeText.toLowerCase();
  const jd = jobDescription.toLowerCase();

  // Extract keywords (simple split)
  const jdWords = [...new Set((jd.match(/\b[a-z]{3,}\b/g) || []))];
  const resumeWords = new Set(resume.match(/\b[a-z]{3,}\b/g) || []);

  const matched = jdWords.filter(word => resumeWords.has(word));
  const missing = jdWords.filter(word => !resumeWords.has(word));

  const keywordScore = Math.min(100, Math.floor((matched.length / jdWords.length) * 100));

  // Skills (basic detection)
  const commonSkills = ["javascript","react","node","python","java","sql","html","css"];
  const matchedSkills = commonSkills.filter(skill => resume.includes(skill));
  const missingSkills = commonSkills.filter(skill => !resume.includes(skill));

  const skillsScore = Math.min(100, matchedSkills.length * 15);

  // Formatting (basic rules)
  const formattingScore = (
    (resume.includes("experience") ? 25 : 0) +
    (resume.includes("education") ? 25 : 0) +
    (resume.includes("skills") ? 25 : 0) +
    (resume.length > 500 ? 25 : 0)
  );

  // Readability
  const sentences = resume.split(".");
  const avgLength = sentences.reduce((a,s) => a + s.length, 0) / sentences.length;
  const readabilityScore = avgLength < 120 ? 80 : 50;

  const overallScore = Math.floor(
    (keywordScore * 0.4 +
     skillsScore * 0.2 +
     formattingScore * 0.2 +
     readabilityScore * 0.2)
  );

  return {
    overallScore,
    keywordScore,
    formattingScore,
    readabilityScore,
    skillsScore,
    matchedKeywords: matched.slice(0, 15),
    missingKeywords: missing.slice(0, 15),
    suggestedKeywords: missing.slice(0, 5),
    matchedSkills,
    missingSkills,
    improvements: [
      {
        category: "Keywords",
        priority: "high",
        suggestion: "Add missing keywords from job description",
        detail: `Missing keywords: ${missing.slice(0,5).join(", ")}`
      },
      {
        category: "Skills",
        priority: "medium",
        suggestion: "Include more relevant technical skills",
        detail: `Consider adding: ${missingSkills.join(", ")}`
      }
    ],
    sectionFeedback: {
      experience: "Ensure your experience includes measurable achievements.",
      skills: "Add more relevant skills based on job description.",
      education: "Keep it concise and relevant.",
      summary: "Include a strong professional summary."
    },
    readabilityFeedback: "Keep sentences short and clear.",
    formattingFeedback: "Use proper headings and bullet points."
  };
}
// // ─── Claude Analysis ───────────────────────────────────────────────────────────
// async function analyzeWithClaude(resumeText, jobDescription) {
//   const prompt = `You are an expert ATS (Applicant Tracking System) analyst. Analyze this resume against the job description and return ONLY valid JSON (no markdown, no backticks).

// RESUME:
// ${resumeText.slice(0, 3000)}

// JOB DESCRIPTION:
// ${jobDescription.slice(0, 2000)}

// Return this exact JSON structure:
// {
//   "overallScore": <integer 0-100>,
//   "keywordScore": <integer 0-100>,
//   "formattingScore": <integer 0-100>,
//   "readabilityScore": <integer 0-100>,
//   "skillsScore": <integer 0-100>,
//   "matchedKeywords": [<array of matched keyword strings, max 15>],
//   "missingKeywords": [<array of missing keyword strings, max 15>],
//   "suggestedKeywords": [<array of 5-8 suggested keyword strings>],
//   "matchedSkills": [<array of matched skill strings, max 10>],
//   "missingSkills": [<array of missing skill strings, max 10>],
//   "improvements": [
//     { "category": "Keywords", "priority": "high|medium|low", "suggestion": "<actionable suggestion>", "detail": "<detailed explanation>" },
//     { "category": "Formatting", "priority": "high|medium|low", "suggestion": "<actionable suggestion>", "detail": "<detailed explanation>" },
//     { "category": "Content", "priority": "high|medium|low", "suggestion": "<actionable suggestion>", "detail": "<detailed explanation>" },
//     { "category": "Skills", "priority": "high|medium|low", "suggestion": "<actionable suggestion>", "detail": "<detailed explanation>" },
//     { "category": "Achievements", "priority": "high|medium|low", "suggestion": "<actionable suggestion>", "detail": "<detailed explanation>" }
//   ],
//   "sectionFeedback": {
//     "experience": "<2-3 sentences of specific feedback on experience section>",
//     "skills": "<2-3 sentences of specific feedback on skills section>",
//     "education": "<2-3 sentences of specific feedback on education section>",
//     "summary": "<2-3 sentences of specific feedback on profile/summary section>"
//   },
//   "readabilityFeedback": "<2-3 sentences about readability, sentence length, clarity>",
//   "formattingFeedback": "<2-3 sentences about formatting, structure, sections>"
// }`;

//   const response = await fetch("https://api.anthropic.com/v1/messages", {
//     method: "POST",
//     headers: {"Content-Type": "application/json","x-api-key": "YOUR_API_KEY_HERE","anthropic-version": "2023-06-01"},
//     body: JSON.stringify({
//     model: "claude-sonnet-4-20250514",
//     max_tokens: 1500,
//     messages: [{ role: "user", content: prompt }]
//     })
//   });

//   if (!response.ok) throw new Error(`API error: ${response.status}`);
//   const data = await response.json();
//   const text = data.content.map(b => b.text || "").join("");
//   const clean = text.replace(/```json|```/g, "").trim();

// try {
//   return JSON.parse(clean);
// } catch (e) {
//   console.error("Invalid AI response:", clean);
//   throw new Error("Invalid response from AI");
// }
// }

// ─── Landing Page ──────────────────────────────────────────────────────────────
function LandingPage({ onStart }) {
  return (
    <div style={{ minHeight:"100vh", background:"linear-gradient(135deg,#f8faff 0%,#f1f0ff 50%,#f8faff 100%)", fontFamily:"'DM Sans',sans-serif" }}>
      {/* Nav */}
      <nav style={{ padding:"16px 40px", display:"flex", alignItems:"center", justifyContent:"space-between",
        background:"rgba(255,255,255,0.8)", backdropFilter:"blur(12px)", borderBottom:"1px solid #e8e8f0", position:"sticky", top:0, zIndex:100 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:32, height:32, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius:8,
            display:"flex", alignItems:"center", justifyContent:"center" }}>
            <span style={{ color:"#fff", fontSize:16 }}>✦</span>
          </div>
          <span style={{ fontSize:17, fontWeight:800, color:"#1e293b", letterSpacing:"-0.5px" }}>ATSCheck<span style={{color:"#6366f1"}}>AI</span></span>
        </div>
        <button onClick={onStart} style={{ padding:"9px 22px", background:"#6366f1", color:"#fff", border:"none",
          borderRadius:10, fontSize:14, fontWeight:600, cursor:"pointer" }}>
          Check Your Resume →
        </button>
      </nav>

      {/* Hero */}
      <div style={{ maxWidth:780, margin:"0 auto", textAlign:"center", padding:"80px 24px 60px" }}>
        <div style={{ display:"inline-flex", alignItems:"center", gap:8, padding:"6px 16px",
          background:"#eef2ff", borderRadius:99, marginBottom:24, border:"1px solid #c7d2fe" }}>
          <span style={{ fontSize:12, fontWeight:700, color:"#6366f1", letterSpacing:"0.06em" }}>AI-POWERED ATS ANALYSIS</span>
        </div>
        <h1 style={{ fontSize:"clamp(36px,5vw,60px)", fontWeight:900, color:"#0f172a",
          lineHeight:1.1, letterSpacing:"-1.5px", margin:"0 0 20px" }}>
          Beat the ATS.<br/>
          <span style={{ background:"linear-gradient(135deg,#6366f1,#8b5cf6)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
            Land More Interviews.
          </span>
        </h1>
        <p style={{ fontSize:18, color:"#64748b", lineHeight:1.7, maxWidth:540, margin:"0 auto 40px" }}>
          Upload your resume, paste the job description, and get an instant ATS compatibility score with AI-driven improvement suggestions.
        </p>
        <button onClick={onStart} style={{ padding:"14px 36px", background:"linear-gradient(135deg,#6366f1,#8b5cf6)",
          color:"#fff", border:"none", borderRadius:12, fontSize:16, fontWeight:700, cursor:"pointer",
          boxShadow:"0 8px 32px rgba(99,102,241,0.35)", letterSpacing:"-0.3px" }}>
          Analyze My Resume — Free
        </button>
        <p style={{ fontSize:13, color:"#94a3b8", marginTop:12 }}>No sign-up required · Results in seconds</p>
      </div>

      {/* Stats */}
      <div style={{ maxWidth:680, margin:"0 auto 60px", padding:"0 24px",
        display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:16 }}>
        {[["98%","ATS Pass Rate"],["2M+","Resumes Analyzed"],["4.9★","Average Rating"]].map(([v,l])=>(
          <div key={l} style={{ textAlign:"center", background:"#fff", borderRadius:16, padding:"24px 16px",
            border:"1px solid #e2e8f0", boxShadow:"0 1px 3px rgba(0,0,0,0.04)" }}>
            <div style={{ fontSize:28, fontWeight:900, color:"#6366f1", letterSpacing:"-1px" }}>{v}</div>
            <div style={{ fontSize:13, color:"#64748b", marginTop:4, fontWeight:500 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Features */}
      <div style={{ maxWidth:720, margin:"0 auto 80px", padding:"0 24px" }}>
        <h2 style={{ textAlign:"center", fontSize:28, fontWeight:800, color:"#1e293b", marginBottom:32, letterSpacing:"-0.8px" }}>
          Everything you need to get past ATS
        </h2>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:16 }}>
          {[
            ["🎯","Keyword Matching","Identify exact keywords from the JD and see what's missing"],
            ["📊","Score Breakdown","Get sub-scores for keywords, formatting, readability & skills"],
            ["💡","AI Suggestions","Receive specific, actionable improvements from Claude AI"],
            ["⚡","Instant Analysis","Results in seconds, no account required"],
          ].map(([icon,title,desc])=>(
            <div key={title} style={{ background:"#fff", borderRadius:16, padding:"20px", border:"1px solid #e2e8f0" }}>
              <div style={{ fontSize:24, marginBottom:10 }}>{icon}</div>
              <div style={{ fontSize:15, fontWeight:700, color:"#1e293b", marginBottom:6 }}>{title}</div>
              <div style={{ fontSize:13, color:"#64748b", lineHeight:1.6 }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* How it works */}
      <div style={{ maxWidth:640, margin:"0 auto 80px", padding:"0 24px" }}>
        <h2 style={{ textAlign:"center", fontSize:28, fontWeight:800, color:"#1e293b", marginBottom:32, letterSpacing:"-0.8px" }}>
          3 steps to a better resume
        </h2>
        <div style={{ display:"flex", flexDirection:"column", gap:0 }}>
          {[["01","Upload Resume","Drop in your PDF or DOCX resume"],
            ["02","Add Job Description","Paste the job posting you're targeting"],
            ["03","Get Your Score","Receive detailed AI analysis and fix suggestions"]].map(([n,t,d],i)=>(
            <div key={n} style={{ display:"flex", gap:20, paddingBottom:i<2?32:0 }}>
              <div style={{ display:"flex", flexDirection:"column", alignItems:"center", minWidth:40 }}>
                <div style={{ width:40, height:40, borderRadius:99, background:"linear-gradient(135deg,#6366f1,#8b5cf6)",
                  display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:13, fontWeight:800, flexShrink:0 }}>{n}</div>
                {i<2 && <div style={{ width:2, flex:1, background:"linear-gradient(#c7d2fe,#e0e7ff)", marginTop:4 }} />}
              </div>
              <div style={{ paddingTop:8 }}>
                <div style={{ fontSize:16, fontWeight:700, color:"#1e293b", marginBottom:4 }}>{t}</div>
                <div style={{ fontSize:14, color:"#64748b" }}>{d}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ textAlign:"center", paddingBottom:60 }}>
        <button onClick={onStart} style={{ padding:"14px 36px", background:"linear-gradient(135deg,#6366f1,#8b5cf6)",
          color:"#fff", border:"none", borderRadius:12, fontSize:16, fontWeight:700, cursor:"pointer",
          boxShadow:"0 8px 32px rgba(99,102,241,0.35)" }}>
          Get Started Now →
        </button>
      </div>
    </div>
  );
}

// ─── Upload & Analysis Page ────────────────────────────────────────────────────
function AnalyzerPage({ onBack }) {
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [expanded, setExpanded] = useState({});
  const fileInputRef = useRef();

  const loadingSteps = ["Reading your resume…", "Extracting keywords…", "Running ATS simulation…", "Generating AI insights…"];

  useEffect(() => {
    let interval;
    if (loading) {
      interval = setInterval(() => setLoadingStep(s => Math.min(s+1, 3)), 900);
    } else {
      setLoadingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleDrop = useCallback(async (e) => {
    e.preventDefault(); setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    setResumeFile(file);
    const text = await extractTextFromFile(file);
    setResumeText(text);
  }, []);

  const handleFileChange = useCallback(async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setResumeFile(file);
    const text = await extractTextFromFile(file);
    setResumeText(text);
  }, []);

  const handleAnalyze = async () => {
    const rText = resumeText.trim();
    const jText = jobDesc.trim();
    if (!rText) { setError("Please upload a resume or paste your resume text."); return; }
    if (!jText) { setError("Please paste a job description."); return; }
    setError(""); setLoading(true); setResult(null);
    try {
      const data = analyzeResume(rText, jText);
      setResult(data); setActiveTab("overview");
    } catch (err) {
      setError("Analysis failed: " + err.message);
    } finally { setLoading(false); }
  };

  const scoreColor = (v) => v>=80?"#22c55e":v>=60?"#6366f1":v>=40?"#f59e0b":"#ef4444";
  const priorityStyle = { high:{ bg:"#fee2e2",color:"#dc2626" }, medium:{ bg:"#fef3c7",color:"#d97706" }, low:{ bg:"#dcfce7",color:"#16a34a" } };

  return (
    <div style={{ minHeight:"100vh", background:"#f8faff", fontFamily:"'DM Sans',sans-serif" }}>
      {/* Top Bar */}
      <div style={{ padding:"14px 32px", background:"#fff", borderBottom:"1px solid #e2e8f0",
        display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:100 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:30, height:30, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius:7,
            display:"flex", alignItems:"center", justifyContent:"center" }}>
            <span style={{ color:"#fff", fontSize:14 }}>✦</span>
          </div>
          <span style={{ fontSize:16, fontWeight:800, color:"#1e293b" }}>ATSCheck<span style={{color:"#6366f1"}}>AI</span></span>
        </div>
        <button onClick={onBack} style={{ padding:"7px 16px", background:"transparent", border:"1px solid #e2e8f0",
          borderRadius:8, fontSize:13, color:"#64748b", cursor:"pointer", fontWeight:500 }}>
          ← Back
        </button>
      </div>

      <div style={{ maxWidth:1100, margin:"0 auto", padding:"28px 24px", display:"grid",
        gridTemplateColumns: result ? "1fr 1fr" : "560px 1fr", gap:24, alignItems:"start" }}>

        {/* LEFT COLUMN */}
        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          {/* Upload */}
          <Card>
            <SectionHeading icon="📄" title="Upload Resume" />
            <div
              onDragOver={e=>{e.preventDefault();setIsDragging(true)}}
              onDragLeave={()=>setIsDragging(false)}
              onDrop={handleDrop}
              onClick={()=>fileInputRef.current.click()}
              style={{ border:`2px dashed ${isDragging?"#6366f1":"#cbd5e1"}`, borderRadius:12,
                padding:"32px 20px", textAlign:"center", cursor:"pointer",
                background:isDragging?"#eef2ff":"#f8fafc", transition:"all 0.2s" }}>
              <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" style={{display:"none"}} onChange={handleFileChange} />
              {resumeFile ? (
                <div>
                  <div style={{ fontSize:32, marginBottom:8 }}>📋</div>
                  <div style={{ fontWeight:700, color:"#1e293b", fontSize:14 }}>{resumeFile.name}</div>
                  <div style={{ fontSize:12, color:"#64748b", marginTop:4 }}>{(resumeFile.size/1024).toFixed(1)} KB · Click to replace</div>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize:36, marginBottom:8 }}>☁️</div>
                  <div style={{ fontWeight:600, color:"#1e293b", fontSize:14 }}>Drag & drop your resume here</div>
                  <div style={{ fontSize:12, color:"#94a3b8", marginTop:6 }}>PDF, DOCX, or TXT supported</div>
                  <div style={{ marginTop:14, padding:"8px 20px", background:"#6366f1", color:"#fff",
                    borderRadius:8, fontSize:13, fontWeight:600, display:"inline-block" }}>Browse File</div>
                </div>
              )}
            </div>

            {/* Resume text area */}
            <div style={{ marginTop:14 }}>
              <label style={{ fontSize:13, fontWeight:600, color:"#374151", display:"block", marginBottom:6 }}>
                Or paste resume text directly
              </label>
              <textarea value={resumeText} onChange={e=>setResumeText(e.target.value)}
                placeholder="Paste your full resume text here…"
                style={{ width:"100%", height:120, padding:"10px 12px", border:"1px solid #e2e8f0",
                  borderRadius:10, fontSize:13, color:"#374151", resize:"vertical", fontFamily:"inherit",
                  outline:"none", boxSizing:"border-box", background:"#f8fafc" }} />
            </div>
          </Card>

          {/* Job Description */}
          <Card>
            <SectionHeading icon="📝" title="Job Description" />
            <textarea value={jobDesc} onChange={e=>setJobDesc(e.target.value)}
              placeholder="Paste the full job description here…"
              style={{ width:"100%", height:180, padding:"12px", border:"1px solid #e2e8f0",
                borderRadius:10, fontSize:13, color:"#374151", resize:"vertical", fontFamily:"inherit",
                outline:"none", boxSizing:"border-box", background:"#f8fafc" }} />
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:6 }}>
              <span style={{ fontSize:12, color:"#94a3b8" }}>{jobDesc.trim().split(/\s+/).filter(Boolean).length} words</span>
            </div>
          </Card>

          {error && (
            <div style={{ padding:"12px 16px", background:"#fee2e2", border:"1px solid #fca5a5",
              borderRadius:10, fontSize:13, color:"#dc2626" }}>{error}</div>
          )}

          <button onClick={handleAnalyze} disabled={loading}
            style={{ padding:"14px", background:loading?"#a5b4fc":"linear-gradient(135deg,#6366f1,#8b5cf6)",
              color:"#fff", border:"none", borderRadius:12, fontSize:15, fontWeight:700,
              cursor:loading?"not-allowed":"pointer", transition:"all 0.2s",
              boxShadow:"0 6px 20px rgba(99,102,241,0.3)", letterSpacing:"-0.3px" }}>
            {loading ? "⚡ Analyzing…" : "⚡ Analyze Resume"}
          </button>

          {/* Loading state */}
          {loading && (
            <Card style={{ textAlign:"center", padding:"28px" }}>
              <div style={{ fontSize:32, marginBottom:12 }}>🤖</div>
              <div style={{ fontSize:15, fontWeight:700, color:"#1e293b", marginBottom:16 }}>AI is analyzing your resume</div>
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {loadingSteps.map((step,i) => (
                  <div key={step} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 14px",
                    borderRadius:8, background:i<=loadingStep?"#eef2ff":"#f8fafc",
                    border:`1px solid ${i<=loadingStep?"#c7d2fe":"#e2e8f0"}`, transition:"all 0.4s" }}>
                    <div style={{ width:18, height:18, borderRadius:99, flexShrink:0,
                      background:i<loadingStep?"#6366f1":i===loadingStep?"#a5b4fc":"#e2e8f0",
                      display:"flex", alignItems:"center", justifyContent:"center", fontSize:10, color:"#fff" }}>
                      {i<loadingStep?"✓":i===loadingStep?"◉":""}
                    </div>
                    <span style={{ fontSize:13, color:i<=loadingStep?"#4338ca":"#94a3b8", fontWeight:i===loadingStep?600:400 }}>{step}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN */}
        {result ? (
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            {/* Score Card */}
            <Card style={{ textAlign:"center", background:"linear-gradient(135deg,#fafafa,#f0f0ff)", border:"1px solid #e0e7ff" }}>
              <div style={{ fontSize:13, fontWeight:700, color:"#6366f1", letterSpacing:"0.08em", marginBottom:16 }}>
                ATS COMPATIBILITY SCORE
              </div>
              <CircularProgress value={result.overallScore} size={150} stroke={12} color={scoreColor(result.overallScore)} />
              <p style={{ fontSize:14, color:"#64748b", margin:"16px 0 0", lineHeight:1.6 }}>
                {result.overallScore>=80 ? "Your resume is well-optimized for ATS systems." :
                 result.overallScore>=60 ? "Good start — a few tweaks will significantly boost your score." :
                 result.overallScore>=40 ? "Moderate ATS compatibility. Review suggestions below." :
                 "Your resume needs significant optimization to pass ATS filters."}
              </p>
            </Card>

            {/* Sub Scores */}
            <Card>
              <SectionHeading icon="📊" title="Score Breakdown" />
              <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                {[
                  ["Keyword Match", result.keywordScore, scoreColor(result.keywordScore)],
                  ["Formatting", result.formattingScore, scoreColor(result.formattingScore)],
                  ["Readability", result.readabilityScore, scoreColor(result.readabilityScore)],
                  ["Skills Match", result.skillsScore, scoreColor(result.skillsScore)],
                ].map(([label, val, color]) => (
                  <div key={label}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                      <span style={{ fontSize:13, fontWeight:600, color:"#374151" }}>{label}</span>
                      <span style={{ fontSize:13, fontWeight:700, color }}>{val}/100</span>
                    </div>
                    <MiniProgress value={val} color={color} />
                  </div>
                ))}
              </div>
            </Card>

            {/* Tabs */}
            <div style={{ display:"flex", gap:4, background:"#f1f5f9", borderRadius:10, padding:4 }}>
              {[["overview","Overview"],["keywords","Keywords"],["suggestions","Improvements"],["sections","Sections"]].map(([t,l])=>(
                <button key={t} onClick={()=>setActiveTab(t)}
                  style={{ flex:1, padding:"8px 4px", border:"none", borderRadius:7, fontSize:12, fontWeight:600,
                    cursor:"pointer", transition:"all 0.2s",
                    background:activeTab===t?"#fff":"transparent",
                    color:activeTab===t?"#6366f1":"#64748b",
                    boxShadow:activeTab===t?"0 1px 3px rgba(0,0,0,0.08)":"none" }}>
                  {l}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            {activeTab==="overview" && (
              <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                <Card>
                  <SectionHeading icon="✅" title="Matched Skills" />
                  <div style={{ display:"flex", flexWrap:"wrap" }}>
                    {(result.matchedSkills||[]).map(s=><Tag key={s} type="matched">{s}</Tag>)}
                    {(!result.matchedSkills||result.matchedSkills.length===0) && <span style={{fontSize:13,color:"#94a3b8"}}>None detected</span>}
                  </div>
                </Card>
                <Card>
                  <SectionHeading icon="❌" title="Missing Skills" />
                  <div style={{ display:"flex", flexWrap:"wrap" }}>
                    {(result.missingSkills||[]).map(s=><Tag key={s} type="missing">{s}</Tag>)}
                    {(!result.missingSkills||result.missingSkills.length===0) && <span style={{fontSize:13,color:"#94a3b8"}}>Great — no major gaps!</span>}
                  </div>
                </Card>
                <Card>
                  <SectionHeading icon="💬" title="Readability" />
                  <p style={{ fontSize:14, color:"#374151", lineHeight:1.7, margin:0 }}>{result.readabilityFeedback}</p>
                </Card>
                <Card>
                  <SectionHeading icon="🗂️" title="Formatting" />
                  <p style={{ fontSize:14, color:"#374151", lineHeight:1.7, margin:0 }}>{result.formattingFeedback}</p>
                </Card>
              </div>
            )}

            {activeTab==="keywords" && (
              <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                <Card>
                  <SectionHeading icon="✅" title={`Matched Keywords (${(result.matchedKeywords||[]).length})`} />
                  <div style={{ display:"flex", flexWrap:"wrap" }}>
                    {(result.matchedKeywords||[]).map(k=><Tag key={k} type="matched">{k}</Tag>)}
                  </div>
                </Card>
                <Card>
                  <SectionHeading icon="❌" title={`Missing Keywords (${(result.missingKeywords||[]).length})`} />
                  <div style={{ display:"flex", flexWrap:"wrap" }}>
                    {(result.missingKeywords||[]).map(k=><Tag key={k} type="missing">{k}</Tag>)}
                  </div>
                  {(result.missingKeywords||[]).length > 0 && (
                    <p style={{ fontSize:12, color:"#94a3b8", marginTop:10, marginBottom:0 }}>
                      Add these keywords naturally to your resume to improve your score.
                    </p>
                  )}
                </Card>
                <Card>
                  <SectionHeading icon="💡" title="Suggested Keywords" />
                  <div style={{ display:"flex", flexWrap:"wrap" }}>
                    {(result.suggestedKeywords||[]).map(k=><Tag key={k} type="neutral">{k}</Tag>)}
                  </div>
                </Card>
              </div>
            )}

            {activeTab==="suggestions" && (
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {(result.improvements||[]).map((imp, i) => {
                  const ps = priorityStyle[imp.priority]||priorityStyle.medium;
                  const isOpen = expanded[i];
                  return (
                    <div key={i} style={{ background:"#fff", border:"1px solid #e2e8f0", borderRadius:12, overflow:"hidden" }}>
                      <div onClick={()=>setExpanded(prev=>({...prev,[i]:!isOpen}))}
                        style={{ padding:"14px 16px", display:"flex", alignItems:"flex-start", gap:12, cursor:"pointer" }}>
                        <div style={{ flex:1 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                            <span style={{ fontSize:11, fontWeight:700, padding:"2px 8px", borderRadius:99,
                              background:ps.bg, color:ps.color }}>
                              {imp.priority.toUpperCase()}
                            </span>
                            <span style={{ fontSize:11, color:"#94a3b8", fontWeight:600 }}>{imp.category}</span>
                          </div>
                          <div style={{ fontSize:14, fontWeight:600, color:"#1e293b" }}>{imp.suggestion}</div>
                        </div>
                        <div style={{ fontSize:16, color:"#94a3b8", transform:isOpen?"rotate(180deg)":"none", transition:"0.2s" }}>▾</div>
                      </div>
                      {isOpen && (
                        <div style={{ padding:"0 16px 14px", borderTop:"1px solid #f1f5f9" }}>
                          <p style={{ fontSize:13, color:"#64748b", lineHeight:1.7, margin:"10px 0 0" }}>{imp.detail}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab==="sections" && (
              <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                {[
                  ["💼","Experience",result.sectionFeedback?.experience],
                  ["🛠️","Skills",result.sectionFeedback?.skills],
                  ["🎓","Education",result.sectionFeedback?.education],
                  ["👤","Summary / Profile",result.sectionFeedback?.summary],
                ].map(([icon,section,feedback])=>(
                  <Card key={section}>
                    <SectionHeading icon={icon} title={section + " Section"} />
                    <p style={{ fontSize:14, color:"#374151", lineHeight:1.7, margin:0 }}>
                      {feedback || "No specific feedback available for this section."}
                    </p>
                  </Card>
                ))}
              </div>
            )}

            {/* Reset */}
            <button onClick={()=>{setResult(null);setResumeFile(null);setResumeText("");setJobDesc("");}}
              style={{ padding:"11px", background:"transparent", border:"1px solid #e2e8f0",
                borderRadius:10, fontSize:13, color:"#64748b", cursor:"pointer", fontWeight:500 }}>
              ↺ Start New Analysis
            </button>
          </div>
        ) : (
          /* Placeholder right side */
          <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
            <Card style={{ textAlign:"center", padding:"40px 24px", background:"#fafafa" }}>
              <div style={{ fontSize:48, marginBottom:16 }}>📊</div>
              <div style={{ fontSize:18, fontWeight:700, color:"#1e293b", marginBottom:8 }}>Your ATS score will appear here</div>
              <p style={{ fontSize:14, color:"#94a3b8", lineHeight:1.7, maxWidth:320, margin:"0 auto" }}>
                Upload your resume and paste a job description, then click Analyze to get your detailed ATS compatibility report.
              </p>
            </Card>
            {[["🎯","Keyword Analysis","See which keywords match and which are missing"],
              ["💡","AI Suggestions","Get specific, actionable improvement tips"],
              ["📋","Section Feedback","Receive feedback on each resume section"]].map(([icon,title,desc])=>(
              <Card key={title} style={{ display:"flex", alignItems:"flex-start", gap:14, padding:"16px 20px" }}>
                <span style={{ fontSize:22 }}>{icon}</span>
                <div>
                  <div style={{ fontSize:14, fontWeight:700, color:"#1e293b", marginBottom:4 }}>{title}</div>
                  <div style={{ fontSize:13, color:"#64748b" }}>{desc}</div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── App Root ──────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("landing");

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800;900&display=swap";
    document.head.appendChild(link);
    const pdfScript = document.createElement("script");
    pdfScript.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    pdfScript.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"; };
    document.head.appendChild(pdfScript);
  }, []);

  return page === "landing"
    ? <LandingPage onStart={() => setPage("analyzer")} />
    : <AnalyzerPage onBack={() => setPage("landing")} />;
}
