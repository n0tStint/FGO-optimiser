import React, { useState, useEffect, useMemo, useRef } from 'react';

// Storage shim — uses localStorage in browser, window.storage in Claude artifacts
const storage = (typeof window !== 'undefined' && window.storage) ? window.storage : {
  get: async (k) => {
    const v = localStorage.getItem(k);
    return v != null ? { value: v } : null;
  },
  set: async (k, v) => { localStorage.setItem(k, v); return { value: v }; },
};


// ─── Constants ──────────────────────────────────────────────────────────────

const GRADE_POINTS = {
  'A+': 5.00, 'A': 5.00, 'A-': 4.50,
  'B+': 4.00, 'B': 3.50, 'B-': 3.00,
  'C+': 2.50, 'C': 2.00,
  'D+': 1.50, 'D': 1.00, 'F': 0.00,
};
const GRADES_ORDER = ['A+','A','A-','B+','B','B-','C+','C','D+','D','F'];
const CAPPED_TYPES = ['Core', 'ICC', 'MPE'];

// ─── Light editorial palette ────────────────────────────────────────────────

const C = {
  bg: '#fbf9f4',
  surface: '#ffffff',
  surface2: '#f5f1e8',
  border: 'rgba(120,88,40,0.22)',
  borderSoft: 'rgba(120,88,40,0.10)',
  text: '#1f1a14',
  textMute: '#6a5d4a',
  textDim: '#9a8e7a',
  accent: '#a67340',
  accentDim: '#8a5e30',
  accentBg: 'rgba(166,115,64,0.06)',
  accentBgStrong: 'rgba(166,115,64,0.12)',
  good: '#4a7a4a',
  warn: '#c47a4a',
  bad:  '#a85050',
};

const TYPE_META = {
  Core: { color: '#8a5e30', bg: 'rgba(138,94,48,0.10)' },
  ICC:  { color: '#7c4f6e', bg: 'rgba(124,79,110,0.10)' },
  MPE:  { color: '#3f6f80', bg: 'rgba(63,111,128,0.10)' },
  BDE:  { color: '#4a7a4a', bg: 'rgba(74,122,74,0.10)' },
};

const SEMESTERS = ['Y1S1','Y1S2','Y2S1','Y2S2','Y3S1','Y3S2','Y4S1','Y4S2','Y5S1','Y5S2'];

// ─── Programme presets ──────────────────────────────────────────────────────

const PROGRAMME_PRESETS = {
  'single-y1': {
    label: 'Single major / 2nd major (4yr, admitted Y1)',
    totalQuota: 24, coreCap: 12,
  },
  'double-y1': {
    label: 'Double Degree (5yr, admitted Y1)',
    totalQuota: 24, coreCap: 12,
    note: 'NTU policy treats DDPs the same as 4/5-yr Y1 admits; verify with your School',
  },
  'direct-y2': {
    label: 'Direct entry (admitted Y2)',
    totalQuota: 18, coreCap: 9,
    note: 'Estimate — confirm with your School',
  },
  'direct-y3': {
    label: 'Direct entry (admitted Y3 / advanced standing)',
    totalQuota: 12, coreCap: 6,
    note: 'Estimate — confirm with your School',
  },
  'custom': {
    label: 'Custom (set manually below)',
  },
};

const NTU_TRANSCRIPT_URL = 'https://wis.ntu.edu.sg/webexe/owa/request_transcript_und.LoginN?pType=SH';
const NTU_HANDBOOK_URL = 'https://www.ntu.edu.sg/admissions/matriculation/academic-handbook';

// ─── Sample data: Joycelyn's audit + Y4 plan ────────────────────────────────

const SAMPLE_MODULES = [
  // Y1S1
  ['MT1001','Mathematics I',3,'B','Core','Y1S1','completed',true],
  ['MT0001','Shipping & the Environment',4,'B+','Core','Y1S1','completed',true],
  ['CC0002','Navigating the Digital World',2,'B+','ICC','Y1S1','completed',true],
  ['CC0001','Inquiry & Communication',2,'B+','ICC','Y1S1','completed',true],
  ['MT1003','Trade Practice & Incoterms',3,'B+','Core','Y1S1','completed',true],
  ['BU5101','Accounting',3,'B+','Core','Y1S1','completed',true],
  ['BU5601','Fundamentals of Management',3,'B+','Core','Y1S1','completed',true],
  // Y1S2
  ['CV1014','Computational Thinking',3,'B+','Core','Y1S2','completed',true],
  ['AB1301','Business Law',3,'B+','Core','Y1S2','completed',true],
  ['HE5091','Principles of Economics',3,'A+','Core','Y1S2','completed',true],
  ['CC0003','Ethics & Civics',2,'A','ICC','Y1S2','completed',true],
  ['CC0005','Healthy Living',3,'B+','ICC','Y1S2','completed',true],
  ['MT1004','Meteorology & Oceanography',3,'B','Core','Y1S2','completed',true],
  // Y2S1
  ['MH2814','Probability & Statistics',3,'C+','Core','Y2S1','completed',true],
  ['MT4002','Project Management',3,'B+','Core','Y2S1','completed',true],
  ['MT2003','Maritime Technology',3,'B','Core','Y2S1','completed',true],
  ['MT2002','Shipping Economics',3,'B','Core','Y2S1','completed',true],
  ['ML0004','Career & Enterprise',2,'A','ICC','Y2S1','completed',true],
  ['CV0003','Data Science & AI',3,'A','ICC','Y2S1','completed',true],
  ['CC0006','Sustainability',3,'B-','ICC','Y2S1','completed',true],
  // Y2S2
  ['CC0007','Science & Tech for Humanity',3,'A-','ICC','Y2S2','completed',true],
  ['HW0208','Academic Communication',2,'B+','ICC','Y2S2','completed',true],
  ['MH1403','Algorithms & Computing',3,'P','BDE','Y2S2','completed',true,true],
  ['MT0003','Professionals & Society',2,'A-','Core','Y2S2','completed',true],
  ['MT2004','Mathematics II',3,'A-','Core','Y2S2','completed',true],
  ['MT3006','Ship Chartering',3,'B+','Core','Y2S2','completed',true],
  ['MT2005','Port Economics',3,'B+','Core','Y2S2','completed',true],
  // Y3 internship
  ['MT3920','Professional Internship',10,'A','ICC','Y3S2','completed',false,false,'Internship — FGO excluded'],
  // Y4S1 planned
  ['MT3001','Maritime Law',3,'B+','Core','Y4S1','planned',true],
  ['MT3002','Marine Insurance',3,'A-','Core','Y4S1','planned',true],
  ['MT3003','Org. of Ship Owning Entity',3,'A-','Core','Y4S1','planned',true],
  ['SC4024','Data Visualization',3,'A-','BDE','Y4S1','planned',true],
  ['IE4483','AI & Data Mining',3,'B','BDE','Y4S1','planned',true],
  ['SC2207','Introduction to Database',3,'B+','BDE','Y4S1','planned',true],
  // Y4S2 planned
  ['MT4008','Capstone Project',5,'A','Core','Y4S2','planned',false,false,'FYP — excluded'],
  ['EN4107','Major Prescribed Elective',3,'B+','MPE','Y4S2','planned',true],
  ['SC3020','Database System Principles',3,'B+','BDE','Y4S2','planned',true],
  ['SC4021','Information Retrieval',3,'B','BDE','Y4S2','planned',true],
  ['CB4246','Optimisation Using AI',3,'B','BDE','Y4S2','planned',true],
];

function makeSampleData() {
  return SAMPLE_MODULES.map((m, i) => ({
    id: `m${i}`,
    code: m[0],
    name: m[1],
    au: m[2],
    grade: m[3],
    type: m[4],
    sem: m[5],
    status: m[6],
    eligible: m[7] === undefined ? true : !!m[7],
    locked: !!m[8],
    note: m[9] || '',
    fgo: m[3] === 'P',
  }));
}

// ─── PDF parsing for NTU degree audits ──────────────────────────────────────

const PDFJS_VERSION = '3.11.174';
const PDFJS_CDN = `https://unpkg.com/pdfjs-dist@${PDFJS_VERSION}/build/pdf.min.js`;
const PDFJS_WORKER = `https://unpkg.com/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.js`;

function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('pdfjs-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.pdfjsLib));
      existing.addEventListener('error', reject);
      return;
    }
    const s = document.createElement('script');
    s.id = 'pdfjs-script';
    s.src = PDFJS_CDN;
    s.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        resolve(window.pdfjsLib);
      } else {
        reject(new Error('PDF.js failed to expose pdfjsLib'));
      }
    };
    s.onerror = () => reject(new Error('Could not load PDF.js from CDN'));
    document.head.appendChild(s);
  });
}

async function extractPdfText(arrayBuffer) {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  let full = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    full += content.items.map(it => it.str).join(' ') + ' ';
  }
  return full;
}

// Parses NTU PDF — auto-detects degree audit vs examination transcript format
function parseNtuPdf(rawText) {
  const text = rawText.replace(/\s+/g, ' ');
  // Transcript indicators
  if (/EXAMINATION RESULTS/i.test(text) && /\d{4}-\d{4}\s+SEMESTER\s+\d/.test(text)) {
    return parseTranscript(text);
  }
  // Degree audit indicators
  if (/Academic Year\s+\d{4}\s*,?\s*Semester/i.test(text)) {
    return parseDegreeAudit(text);
  }
  // Fallback: try audit first, then transcript
  const audit = parseDegreeAudit(text);
  return audit.length > 0 ? audit : parseTranscript(text);
}

// Parses NTU degree audit text into module objects.
// Designed to be tolerant of how PDF.js flattens the columns.
function parseDegreeAudit(rawText) {
  const text = rawText.replace(/\s+/g, ' ');
  const modules = [];

  const semHeaderRegex = /Academic Year\s+(\d{4})\s*,?\s*Semester\s+(\d)\s+Study Year\s+(\d)/g;
  const semMatches = [...text.matchAll(semHeaderRegex)];

  for (let s = 0; s < semMatches.length; s++) {
    const m = semMatches[s];
    const sem = m[2];
    const studyYear = m[3];
    const semCode = `Y${studyYear}S${sem}`;

    const startIdx = m.index + m[0].length;
    const endIdx = s + 1 < semMatches.length ? semMatches[s + 1].index : text.length;
    let body = text.slice(startIdx, endIdx);

    const cutMarkers = ['Total AU Earned', 'Semester GPA', 'Exam Status', 'Courses Registered'];
    let cutAt = body.length;
    for (const marker of cutMarkers) {
      const idx = body.indexOf(marker);
      if (idx >= 0 && idx < cutAt) cutAt = idx;
    }
    body = body.slice(0, cutAt);

    const codeRegex = /\b([A-Z]{2,3}\d{4})\b/g;
    const codeMatches = [...body.matchAll(codeRegex)];

    for (let i = 0; i < codeMatches.length; i++) {
      const startCI = codeMatches[i].index;
      const endCI = i + 1 < codeMatches.length ? codeMatches[i + 1].index : body.length;
      const segment = body.slice(startCI, endCI).trim();
      const tokens = segment.split(/\s+/).filter(Boolean);
      if (tokens.length < 4) continue;

      let fgoOptIn = false;
      if (tokens[tokens.length - 1] === 'Yes') { fgoOptIn = true; tokens.pop(); }

      let group = null;
      if (tokens[tokens.length - 1] === 'ICC') { group = 'ICC'; tokens.pop(); }

      if (tokens.length < 4) continue;
      const typeRaw = tokens.pop();
      const gradeRaw = tokens.pop();
      const auRaw = tokens.pop();

      const au = parseInt(auRaw, 10);
      if (isNaN(au) || au < 1 || au > 20) continue;

      const code = tokens.shift();
      const title = tokens.join(' ').replace(/\s*&\s*/g, ' & ').trim();
      if (!title) continue;

      let finalType = 'BDE';
      if (group === 'ICC') finalType = 'ICC';
      else if (typeRaw === 'C') finalType = 'Core';
      else if (typeRaw === 'P' || typeRaw === 'PE') finalType = 'MPE';
      else if (typeRaw === 'BDE') finalType = 'BDE';
      else finalType = 'Core';

      const validGrade = ['A+','A','A-','B+','B','B-','C+','C','D+','D','F','P','NR','EX','IP'].includes(gradeRaw);
      const grade = validGrade ? gradeRaw : '—';

      const isFGOd = fgoOptIn || grade === 'P';

      modules.push({
        code,
        name: titleCase(title),
        au,
        grade,
        type: finalType,
        sem: semCode,
        status: 'completed',
        eligible: true,
        locked: isFGOd,
        fgo: isFGOd,
        note: '',
      });
    }
  }
  return modules;
}

// Parses NTU Examination Results / unofficial transcript format
function parseTranscript(rawText) {
  const text = rawText.replace(/\s+/g, ' ');
  const modules = [];

  // "2023-2024 SEMESTER 1" or "2023-2024 SEMESTER 1 (ON GLOBAL EDUCATION AND MOBILITY PROGRAMME)"
  const semRegex = /(\d{4})-(\d{4})\s+SEMESTER\s+(\d)/g;
  const semMatches = [...text.matchAll(semRegex)];

  // Infer Year 1 from earliest academic year
  const startYears = semMatches.map(m => parseInt(m[1], 10));
  const startYear = startYears.length > 0 ? Math.min(...startYears) : 2023;

  for (let s = 0; s < semMatches.length; s++) {
    const m = semMatches[s];
    const acadYear = parseInt(m[1], 10);
    const sem = m[3];
    const studyYear = acadYear - startYear + 1;
    const semCode = `Y${studyYear}S${sem}`;

    const startIdx = m.index + m[0].length;
    const endIdx = s + 1 < semMatches.length ? semMatches[s + 1].index : text.length;
    let body = text.slice(startIdx, endIdx);

    const cutMarkers = ['No. of Academic Units Earned', 'Cumulative Grade Point', 'TOTAL ACADEMIC UNITS', 'END OF RESULTS', 'GRADING SYSTEM'];
    let cutAt = body.length;
    for (const marker of cutMarkers) {
      const idx = body.indexOf(marker);
      if (idx >= 0 && idx < cutAt) cutAt = idx;
    }
    body = body.slice(0, cutAt);

    const codeRegex = /\b([A-Z]{2,3}\d{4})\b/g;
    const codeMatches = [...body.matchAll(codeRegex)];

    for (let i = 0; i < codeMatches.length; i++) {
      const startCI = codeMatches[i].index;
      const endCI = i + 1 < codeMatches.length ? codeMatches[i + 1].index : body.length;
      const segment = body.slice(startCI, endCI).trim();
      const tokens = segment.split(/\s+/).filter(Boolean);
      if (tokens.length < 3) continue;

      // Last token might be Grade Point (numeric like "4.00", "5.00", "0.00") — pop if so
      const lastTok = tokens[tokens.length - 1];
      const isGradePoint = /^\d+\.\d{2}$/.test(lastTok) && parseFloat(lastTok) <= 5.5;
      if (isGradePoint) tokens.pop();

      if (tokens.length < 3) continue;
      const gradeRaw = tokens.pop();
      const auRaw = tokens.pop();

      const au = parseFloat(auRaw);
      if (isNaN(au) || au < 1 || au > 20) continue;

      const code = tokens.shift();
      const title = tokens.join(' ').replace(/\s*&\s*/g, ' & ').trim();
      if (!title) continue;

      // Type inference by code prefix (transcript doesn't tell us)
      const prefix = code.match(/^[A-Z]+/)[0];
      let finalType = 'Core';
      if (['CC', 'HW', 'ML'].includes(prefix)) finalType = 'ICC';
      else if (['SC', 'IE', 'CB'].includes(prefix)) finalType = 'BDE';

      const validGrade = ['A+','A','A-','B+','B','B-','C+','C','D+','D','F','PASS','TC','S','U','NR','EX','IP'].includes(gradeRaw);
      const grade = validGrade ? gradeRaw : '—';

      // PASS = either FGO'd or P/F course; mark as locked by default (user can edit)
      const isFGOd = grade === 'PASS' || grade === 'P';
      // TC (transfer credit) doesn't count toward CGPA either
      const isTC = grade === 'TC';

      modules.push({
        code,
        name: titleCase(title),
        au,
        grade: grade === 'PASS' ? 'P' : grade,
        type: finalType,
        sem: semCode,
        status: 'completed',
        eligible: !isTC, // TC modules aren't eligible for FGO
        locked: isFGOd,
        fgo: isFGOd,
        note: isTC ? 'Transfer credit (exchange) — excluded from CGPA & FGO' : '',
      });
    }
  }
  return modules;
}

// NTU PDFs render in all caps — convert to a nicer Title Case for display
function titleCase(s) {
  const lowers = new Set(['&','of','for','in','to','the','and','a','an','on','at','with']);
  return s.toLowerCase().split(' ').map((w, i) => {
    if (i > 0 && lowers.has(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}

// ─── CGPA helpers ───────────────────────────────────────────────────────────

const gp = (g) => GRADE_POINTS[g] ?? null;

function computeStats(mods) {
  const NON_GRADED = new Set(['P', 'PASS', 'TC', 'S', '—', '-', 'NR', 'EX', 'IP']);
  let num = 0, den = 0;
  for (const m of mods) {
    if (m.fgo) continue;
    if (NON_GRADED.has(m.grade) || m.grade == null) continue;
    if (gp(m.grade) == null) continue;
    num += m.au * gp(m.grade);
    den += m.au;
  }
  return { num, den, cgpa: den > 0 ? num / den : 0 };
}

function quotaUsage(mods) {
  let total = 0, capped = 0;
  for (const m of mods) {
    if (!m.fgo) continue;
    total += m.au;
    if (CAPPED_TYPES.includes(m.type)) capped += m.au;
  }
  return { total, capped };
}

// ─── Optimizer ──────────────────────────────────────────────────────────────

function optimize(mods, totalQuota, coreCap) {
  let working = mods.map(m => ({ ...m, fgo: m.locked ? true : false }));
  let { cgpa } = computeStats(working);
  let improved = true;

  while (improved) {
    improved = false;
    let bestIdx = -1;
    let bestGain = 1e-9;

    for (let i = 0; i < working.length; i++) {
      const m = working[i];
      if (m.fgo || !m.eligible || m.locked) continue;
      if (m.grade === 'P' || m.grade === '—' || gp(m.grade) == null) continue;

      const u = quotaUsage(working);
      if (u.total + m.au > totalQuota) continue;
      if (CAPPED_TYPES.includes(m.type) && u.capped + m.au > coreCap) continue;

      const trial = working.slice();
      trial[i] = { ...m, fgo: true };
      const tCGPA = computeStats(trial).cgpa;
      const gain = tCGPA - cgpa;
      if (gain > bestGain) { bestGain = gain; bestIdx = i; }
    }

    if (bestIdx >= 0) {
      working[bestIdx] = { ...working[bestIdx], fgo: true };
      cgpa = computeStats(working).cgpa;
      improved = true;
    }
  }
  return working;
}

// ─── App ────────────────────────────────────────────────────────────────────

function App() {
  const [modules, setModules] = useState(() => makeSampleData());
  const [totalQuota, setTotalQuota] = useState(24);
  const [coreCap, setCoreCap] = useState(12);
  const [programme, setProgramme] = useState('single-y1');
  const [editing, setEditing] = useState(null); // null | 'new' | module id
  const [collapsed, setCollapsed] = useState({ Y3S1: true, Y3S2: true });
  const [showSettings, setShowSettings] = useState(false);
  const [targetCGPA, setTargetCGPA] = useState(4.50);
  const [loaded, setLoaded] = useState(false);
  const [shareNotice, setShareNotice] = useState('');
  const [pdfStatus, setPdfStatus] = useState(''); // loading message during PDF import
  const [pdfPreview, setPdfPreview] = useState(null); // {modules: [...]}
  const [showHelp, setShowHelp] = useState(false);
  const [showBulkAdd, setShowBulkAdd] = useState(false);
  const pdfInputRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await storage.get('fgo:state:v2');
        if (r && r.value) {
          const p = JSON.parse(r.value);
          if (p.modules) setModules(p.modules);
          if (p.totalQuota) setTotalQuota(p.totalQuota);
          if (p.coreCap) setCoreCap(p.coreCap);
          if (p.targetCGPA) setTargetCGPA(p.targetCGPA);
          if (p.programme) setProgramme(p.programme);
        }
      } catch (e) {}
      setLoaded(true);
    })();
  }, []);

  // Load shared plan from URL hash (overrides saved state if present)
  useEffect(() => {
    if (!loaded) return;
    const hash = window.location.hash;
    if (hash.startsWith('#plan=')) {
      try {
        const encoded = hash.slice(6);
        const json = decodeURIComponent(escape(atob(encoded)));
        const data = JSON.parse(json);
        if (data.modules) setModules(data.modules);
        if (typeof data.totalQuota === 'number') setTotalQuota(data.totalQuota);
        if (typeof data.coreCap === 'number') setCoreCap(data.coreCap);
        if (typeof data.targetCGPA === 'number') setTargetCGPA(data.targetCGPA);
        setShareNotice('Loaded plan from shared link');
        setTimeout(() => setShareNotice(''), 4000);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        return; // Skip help auto-show for shared link visits
      } catch (e) {
        console.error('Could not load shared plan:', e);
      }
    }
    // Auto-show help on first visit
    (async () => {
      try {
        const seen = await storage.get('fgo:seenHelp:v3');
        if (!seen || !seen.value) setShowHelp(true);
      } catch {
        setShowHelp(true);
      }
    })();
  }, [loaded]);

  const closeHelp = () => {
    setShowHelp(false);
    storage.set('fgo:seenHelp:v3', 'true').catch(() => {});
  };

  useEffect(() => {
    if (!loaded) return;
    const payload = JSON.stringify({ modules, totalQuota, coreCap, targetCGPA, programme });
    storage.set('fgo:state:v2', payload).catch(() => {});
  }, [modules, totalQuota, coreCap, targetCGPA, programme, loaded]);

  useEffect(() => {
    if (document.getElementById('fgo-fonts')) return;
    const l = document.createElement('link');
    l.id = 'fgo-fonts';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500;9..144,700&family=JetBrains+Mono:wght@400;500;600&display=swap';
    document.head.appendChild(l);
  }, []);

  const baseStats = useMemo(() => {
    const completed = modules.filter(m => m.status === 'completed');
    return computeStats(completed.map(m => ({ ...m, fgo: m.locked })));
  }, [modules]);

  const projectedStats = useMemo(() => computeStats(modules), [modules]);
  const usage = useMemo(() => quotaUsage(modules), [modules]);
  const remainingQuota = totalQuota - usage.total;

  const toggleFGO = (id) => {
    setModules(ms => ms.map(m => {
      if (m.id !== id) return m;
      if (m.locked || !m.eligible) return m;
      if (!m.fgo) {
        const u = quotaUsage(ms);
        if (u.total + m.au > totalQuota) return m;
        if (CAPPED_TYPES.includes(m.type) && u.capped + m.au > coreCap) return m;
      }
      return { ...m, fgo: !m.fgo };
    }));
  };

  const updateGrade = (id, grade) => {
    setModules(ms => ms.map(m => m.id === id ? { ...m, grade } : m));
  };

  const deleteModule = (id) => {
    setModules(ms => ms.filter(m => m.id !== id));
    setEditing(null);
  };

  const saveModule = (m) => {
    if (m.id && modules.some(x => x.id === m.id)) {
      setModules(ms => ms.map(x => x.id === m.id ? { ...x, ...m } : x));
    } else {
      const id = 'm' + Date.now();
      setModules(ms => [...ms, { id, fgo: false, ...m }]);
    }
    setEditing(null);
  };

  const bulkSave = (newModules) => {
    const stamped = newModules.map((m, i) => ({
      id: 'm' + Date.now() + '_' + i,
      fgo: false,
      locked: false,
      note: '',
      ...m,
    }));
    setModules(ms => [...ms, ...stamped]);
    setShowBulkAdd(false);
  };

  const applyProgramme = (key) => {
    setProgramme(key);
    const preset = PROGRAMME_PRESETS[key];
    if (preset && typeof preset.totalQuota === 'number') {
      setTotalQuota(preset.totalQuota);
      setCoreCap(preset.coreCap);
    }
  };

  const runOptimize = () => setModules(optimize(modules, totalQuota, coreCap));
  const clearFGO = () => setModules(ms => ms.map(m => m.locked ? m : { ...m, fgo: false }));

  const resetToSample = () => {
    if (window.confirm('Reset all data to the sample (Joycelyn) profile? Your current entries will be lost.')) {
      setModules(makeSampleData());
      setTotalQuota(24);
      setCoreCap(12);
    }
  };

  const clearAll = () => {
    if (window.confirm('Clear all modules? You will start with an empty list.')) {
      setModules([]);
    }
  };

  const exportPDF = () => {
    // Expand all semester groups so they appear in the printout
    setCollapsed({});
    setTimeout(() => window.print(), 150);
  };

  const shareLink = async () => {
    try {
      const data = { modules, totalQuota, coreCap, targetCGPA };
      const json = JSON.stringify(data);
      const encoded = btoa(unescape(encodeURIComponent(json)));
      const url = `${window.location.origin}${window.location.pathname}#plan=${encoded}`;
      try {
        await navigator.clipboard.writeText(url);
        setShareNotice('Share link copied to clipboard');
      } catch {
        window.prompt('Copy this link to share your plan:', url);
        setShareNotice('Share link ready to copy');
      }
      setTimeout(() => setShareNotice(''), 3500);
    } catch (e) {
      alert('Could not build share link: ' + e.message);
    }
  };

  const importPDF = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      setPdfStatus('Loading PDF reader…');
      const buf = await file.arrayBuffer();
      setPdfStatus('Reading PDF pages…');
      const text = await extractPdfText(buf);
      setPdfStatus('Parsing modules…');
      const parsed = parseNtuPdf(text);
      setPdfStatus('');

      if (parsed.length === 0) {
        alert('No modules found in this PDF. Make sure you uploaded an NTU degree audit or examination transcript.\n\nYou can request your unofficial transcript via the self-help system linked at the bottom of the page.');
        return;
      }

      // Tag each parsed module with a temp id for the preview
      const withIds = parsed.map((m, i) => ({ ...m, id: `pdf${Date.now()}_${i}`, _selected: true }));
      setPdfPreview({ modules: withIds });
    } catch (err) {
      setPdfStatus('');
      alert('Could not read PDF: ' + (err.message || err));
    }
  };

  const applyPdfImport = (selectedModules, mode) => {
    // mode: 'replace' (replace all completed) | 'merge' (replace by code, append new)
    const clean = selectedModules.map(({ _selected, ...m }) => m);

    setModules(existing => {
      if (mode === 'replace') {
        const planned = existing.filter(m => m.status !== 'completed');
        return [...clean, ...planned];
      }
      // merge
      const byCode = new Map(existing.map(m => [m.code, m]));
      for (const m of clean) {
        byCode.set(m.code, { ...byCode.get(m.code), ...m });
      }
      return [...byCode.values()];
    });
    setPdfPreview(null);
  };

  const grouped = useMemo(() => {
    const groups = {};
    SEMESTERS.forEach(s => groups[s] = []);
    modules.forEach(m => {
      if (!groups[m.sem]) groups[m.sem] = [];
      groups[m.sem].push(m);
    });
    return groups;
  }, [modules]);

  const editingModule = editing && editing !== 'new'
    ? modules.find(m => m.id === editing)
    : null;

  const cardStyle = {
    background: C.surface,
    border: `1px solid ${C.border}`,
    borderRadius: 14,
  };

  const baseToProj = projectedStats.cgpa - baseStats.cgpa;
  const targetGap = targetCGPA - projectedStats.cgpa;

  return (
    <div style={{ background: C.bg, color: C.text, minHeight: '100vh', fontFamily: '"Fraunces", Georgia, serif' }}>
      <style>{`
        * { box-sizing: border-box; }
        .mono { font-family: "JetBrains Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
        .display { font-family: "Fraunces", Georgia, serif; font-optical-sizing: auto; }
        .btn { background: ${C.surface}; border: 1px solid ${C.border}; color: ${C.text}; padding: 9px 16px; border-radius: 8px; cursor: pointer; font-family: inherit; font-size: 14px; transition: all .15s ease; }
        .btn:hover { background: ${C.accentBg}; border-color: ${C.accent}; }
        .btn-primary { background: ${C.accent}; color: #fff; border-color: ${C.accent}; font-weight: 600; }
        .btn-primary:hover { background: ${C.accentDim}; border-color: ${C.accentDim}; }
        .btn-ghost { background: transparent; border-color: ${C.borderSoft}; color: ${C.textMute}; }
        .btn-ghost:hover { color: ${C.text}; border-color: ${C.accent}; background: ${C.accentBg}; }
        .btn-danger { background: transparent; border-color: ${C.bad}40; color: ${C.bad}; }
        .btn-danger:hover { background: ${C.bad}10; border-color: ${C.bad}; }
        .btn-tiny { padding: 4px 10px; font-size: 12px; }
        select, input { background: ${C.surface}; color: ${C.text}; border: 1px solid ${C.borderSoft}; padding: 6px 10px; border-radius: 6px; font-family: "JetBrains Mono", monospace; font-size: 13px; }
        select:focus, input:focus { outline: none; border-color: ${C.accent}; }
        .checkbox { appearance: none; width: 22px; height: 22px; border: 1.5px solid ${C.border}; border-radius: 6px; cursor: pointer; position: relative; background: ${C.surface}; transition: all .15s; flex-shrink: 0; }
        .checkbox:checked { background: ${C.accent}; border-color: ${C.accent}; }
        .checkbox:checked:after { content: '✓'; position: absolute; left: 4px; top: -2px; color: #fff; font-weight: 700; font-size: 14px; font-family: -apple-system, sans-serif; }
        .checkbox:disabled { opacity: 0.3; cursor: not-allowed; }
        .row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-bottom: 1px solid ${C.borderSoft}; }
        .row:last-child { border-bottom: none; }
        .row:hover { background: ${C.accentBg}; }
        .row:hover .row-edit { opacity: 1; }
        .row.fgo-active { background: ${C.accentBgStrong}; }
        .row.locked { opacity: 0.6; }
        .row-edit { opacity: 0.35; transition: opacity .15s; padding: 3px 10px; background: transparent; border: 1px solid ${C.borderSoft}; border-radius: 5px; color: ${C.textMute}; cursor: pointer; font-size: 11px; font-family: inherit; }
        .row-edit:hover { background: ${C.surface}; color: ${C.text}; border-color: ${C.accent}; opacity: 1; }
        .row-delete { color: ${C.bad}; padding: 3px 8px; font-size: 14px; line-height: 1; font-weight: 600; }
        .row-delete:hover { background: ${C.bad}12; color: ${C.bad}; border-color: ${C.bad}; opacity: 1; }
        @media (hover: none) { .row-edit { opacity: 0.7; } }
        .badge { font-family: "JetBrains Mono", monospace; font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.05em; }
        .grade-pill { font-family: "JetBrains Mono", monospace; font-weight: 600; font-size: 13px; min-width: 38px; text-align: center; padding: 4px 8px; border-radius: 6px; }
        .sem-header { display: flex; align-items: center; gap: 12px; padding: 14px 16px 10px; color: ${C.textMute}; font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; font-weight: 500; cursor: pointer; user-select: none; background: ${C.surface2}; border-top: 1px solid ${C.borderSoft}; }
        .sem-header:hover { color: ${C.text}; }
        .progress { height: 6px; background: ${C.surface2}; border-radius: 3px; overflow: hidden; position: relative; }
        .progress-fill { height: 100%; background: ${C.accent}; transition: width .3s ease; }
        @keyframes fgoToast { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }

        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          body, html { background: #fff !important; }
          .no-print { display: none !important; }
          .row-edit, .checkbox + * select, select, input[type="number"] { display: none !important; }
          .row select { display: none !important; }
          header { background: #fff !important; border-bottom: 2px solid #1f1a14 !important; padding: 0 0 12px !important; margin-bottom: 12px; }
          h1 { font-size: 24pt !important; }
          .row { padding: 6px 8px !important; }
          .row:hover { background: transparent !important; }
          .badge { border: 1px solid #aaa !important; color: #555 !important; background: #fff !important; }
          .grade-pill { border: 1px solid #aaa !important; }
          .progress { background: #eee !important; }
          .progress-fill { background: #555 !important; }
          .sem-header { background: #f5f1e8 !important; page-break-after: avoid; }
          .row { page-break-inside: avoid; }
          a { color: #1f1a14 !important; text-decoration: none !important; }
          /* Hide modal overlays */
          [role="dialog"], .fgo-modal { display: none !important; }
        }
      `}</style>

      <header style={{
        borderBottom: `1px solid ${C.border}`,
        padding: '18px 24px',
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 16,
        flexWrap: 'wrap',
        background: C.surface,
      }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: '0.25em', color: C.textDim, textTransform: 'uppercase', marginBottom: 2 }}>
            Nanyang Technological University · AY2025–26
          </div>
          <h1 className="display" style={{
            margin: 0,
            fontSize: 32,
            fontWeight: 400,
            letterSpacing: '-0.02em',
            fontStyle: 'italic',
          }}>
            <span style={{ color: C.accent }}>FGO</span> Optimiser
            <span className="mono" style={{
              fontSize: 11, fontStyle: 'normal', fontWeight: 600, color: C.accent,
              marginLeft: 10, padding: '3px 8px', background: C.accentBg,
              borderRadius: 4, letterSpacing: '0.05em', verticalAlign: 'middle',
            }}>v3.0</span>
          </h1>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost" onClick={() => setShowHelp(true)}>How it works</button>
          <button className="btn btn-ghost" onClick={() => pdfInputRef.current?.click()}>Import PDF</button>
          <button className="btn btn-ghost" onClick={shareLink}>Share link</button>
          <button className="btn btn-ghost" onClick={exportPDF}>Export PDF</button>
          <input ref={pdfInputRef} type="file" accept=".pdf,application/pdf" onChange={importPDF} style={{ display: 'none' }} />
          <button className="btn btn-ghost" onClick={() => setShowSettings(s => !s)}>Settings</button>
          <button className="btn btn-ghost" onClick={resetToSample}>Reset</button>
        </div>
      </header>

      {showSettings && (
        <div style={{ ...cardStyle, margin: '16px 24px', padding: 20 }} className="no-print">
          <div style={{ fontSize: 11, letterSpacing: '0.2em', color: C.textDim, textTransform: 'uppercase', marginBottom: 14 }}>
            Programme & Quota
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
            <span style={{ fontSize: 12, color: C.textMute }}>Programme preset</span>
            <select value={programme} onChange={e => applyProgramme(e.target.value)} style={{ minWidth: 320 }}>
              {Object.entries(PROGRAMME_PRESETS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            {PROGRAMME_PRESETS[programme]?.note && (
              <span style={{ fontSize: 11, color: C.warn, fontStyle: 'italic', marginTop: 4 }}>
                {PROGRAMME_PRESETS[programme].note}
              </span>
            )}
          </label>

          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12, color: C.textMute }}>Total FGO quota (AU)</span>
              <input type="number" className="mono" value={totalQuota} onChange={e => { setTotalQuota(+e.target.value || 0); setProgramme('custom'); }} style={{ width: 100 }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 12, color: C.textMute }}>Core / ICC / MPE cap (AU)</span>
              <input type="number" className="mono" value={coreCap} onChange={e => { setCoreCap(+e.target.value || 0); setProgramme('custom'); }} style={{ width: 100 }} />
            </label>
          </div>

          <div style={{ fontSize: 12, color: C.textDim, marginTop: 14, lineHeight: 1.6 }}>
            Presets reflect NTU's AY2025–26 Expanded FGO. Verify your specific programme's quota in the <a href={NTU_HANDBOOK_URL} target="_blank" rel="noopener" style={{ color: C.accent }}>Academic Handbook</a>.
          </div>

          <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${C.borderSoft}`, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-ghost" onClick={clearAll}>Clear all modules</button>
            <button className="btn btn-ghost" onClick={clearFGO}>Clear FGO selections</button>
          </div>
        </div>
      )}

      <div style={{ padding: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        <div style={{ ...cardStyle, padding: '22px 24px' }}>
          <div style={{ fontSize: 11, letterSpacing: '0.2em', color: C.textDim, textTransform: 'uppercase', marginBottom: 8 }}>
            Baseline CGPA
          </div>
          <div className="mono display" style={{ fontSize: 48, fontWeight: 300, letterSpacing: '-0.02em', lineHeight: 1 }}>
            {baseStats.cgpa.toFixed(3)}
          </div>
          <div style={{ fontSize: 12, color: C.textMute, marginTop: 8 }}>
            <span className="mono">{baseStats.num.toFixed(1)}</span> GP / <span className="mono">{baseStats.den}</span> AU from completed modules
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '22px 24px', borderColor: C.accent, background: `linear-gradient(135deg, ${C.surface} 0%, ${C.accentBg} 100%)` }}>
          <div style={{ fontSize: 11, letterSpacing: '0.2em', color: C.accent, textTransform: 'uppercase', marginBottom: 8 }}>
            Projected CGPA (with FGO)
          </div>
          <div className="mono display" style={{ fontSize: 48, fontWeight: 300, letterSpacing: '-0.02em', lineHeight: 1, color: C.accent }}>
            {projectedStats.cgpa.toFixed(3)}
          </div>
          <div style={{ fontSize: 12, color: C.textMute, marginTop: 8, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <span><span className="mono">{projectedStats.num.toFixed(1)}</span> GP / <span className="mono">{projectedStats.den}</span> AU</span>
            <span style={{ color: baseToProj > 0 ? C.good : baseToProj < 0 ? C.bad : C.textMute, fontWeight: 500 }}>
              {baseToProj > 0 ? '+' : ''}{baseToProj.toFixed(3)} from baseline
            </span>
          </div>
        </div>

        <div style={{ ...cardStyle, padding: '22px 24px' }}>
          <div style={{ fontSize: 11, letterSpacing: '0.2em', color: C.textDim, textTransform: 'uppercase', marginBottom: 12 }}>
            FGO Quota
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
            <span className="mono display" style={{ fontSize: 32, fontWeight: 400 }}>{usage.total}</span>
            <span style={{ color: C.textMute, fontSize: 14 }}>/ {totalQuota} AU used</span>
          </div>
          <div className="progress" style={{ marginTop: 10, marginBottom: 14 }}>
            <div className="progress-fill" style={{ width: `${Math.min(100, (usage.total/Math.max(totalQuota,1))*100)}%` }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
            <div>
              <div style={{ color: C.textMute, marginBottom: 2 }}>Core / ICC / MPE</div>
              <div className="mono"><span style={{ color: usage.capped >= coreCap ? C.warn : C.text }}>{usage.capped}</span> / {coreCap} AU</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: C.textMute, marginBottom: 2 }}>Remaining</div>
              <div className="mono" style={{ color: remainingQuota > 0 ? C.good : C.textMute }}>{remainingQuota} AU</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Target CGPA tracker ───────────────────────────────────────── */}
      <div style={{ padding: '0 24px 20px' }}>
        <div style={{ ...cardStyle, padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 11, letterSpacing: '0.2em', color: C.textDim, textTransform: 'uppercase' }}>Target CGPA</span>
            <input
              type="number"
              step="0.01"
              min="2"
              max="5"
              value={targetCGPA}
              onChange={e => setTargetCGPA(parseFloat(e.target.value) || 0)}
              className="mono"
              style={{ width: 100, fontSize: 18, padding: '6px 10px' }}
            />
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 12, color: C.textMute, marginBottom: 6 }}>
              {targetGap <= 0
                ? <span style={{ color: C.good, fontWeight: 500 }}>✓ Target met with current plan — ahead by {Math.abs(targetGap).toFixed(3)}</span>
                : <span>Need <span className="mono" style={{ color: C.accent, fontWeight: 600 }}>+{targetGap.toFixed(3)}</span> more to hit target</span>
              }
            </div>
            <div className="progress">
              <div className="progress-fill" style={{
                width: `${Math.min(100, (projectedStats.cgpa/Math.max(targetCGPA,0.01))*100)}%`,
                background: targetGap <= 0 ? C.good : C.accent,
              }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: C.textDim, marginTop: 4 }}>
              <span className="mono">{projectedStats.cgpa.toFixed(3)}</span>
              <span className="mono">{targetCGPA.toFixed(2)}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {[4.00, 4.50].map(t => (
              <button key={t} className="btn btn-ghost btn-tiny" onClick={() => setTargetCGPA(t)}>{t.toFixed(2)}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: '0 24px 20px', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }} className="no-print">
        <button className="btn btn-primary" onClick={runOptimize}>✦ Auto-optimise</button>
        <button className="btn" onClick={clearFGO}>Clear selections</button>
        <button className="btn" onClick={() => setEditing('new')}>+ Add module</button>
        <button className="btn" onClick={() => setShowBulkAdd(true)}>+ Add semester</button>
        <div style={{ flex: 1 }} />
        <a href={NTU_TRANSCRIPT_URL} target="_blank" rel="noopener" style={{
          fontSize: 12, color: C.accent, textDecoration: 'none', fontStyle: 'italic',
          borderBottom: `1px dashed ${C.accent}`, paddingBottom: 1,
        }}>
          Request your unofficial transcript (self-help) →
        </a>
      </div>

      <div style={{ padding: '0 24px 32px' }}>
        <div style={{ ...cardStyle, overflow: 'hidden' }}>
          {SEMESTERS.map(sem => {
            const list = grouped[sem];
            if (!list || list.length === 0) return null;
            const semStats = computeStats(list);
            const isPast = list.some(m => m.status === 'completed');
            const isCollapsed = collapsed[sem];

            return (
              <div key={sem}>
                <div className="sem-header" onClick={() => setCollapsed(c => ({ ...c, [sem]: !c[sem] }))}>
                  <span style={{ color: C.accent, fontFamily: '"JetBrains Mono", monospace' }}>{sem}</span>
                  <span>{isPast ? 'Completed' : 'Planned'}</span>
                  <span style={{ flex: 1 }} />
                  {semStats.den > 0 && (
                    <span className="mono" style={{ fontSize: 11, color: C.textMute, textTransform: 'none', letterSpacing: 0 }}>
                      {semStats.cgpa.toFixed(2)} · {semStats.den} AU
                    </span>
                  )}
                  <span style={{ color: C.textDim, fontSize: 14 }}>{isCollapsed ? '▸' : '▾'}</span>
                </div>

                {!isCollapsed && list.map(m => (
                  <ModuleRow
                    key={m.id}
                    m={m}
                    onToggle={() => toggleFGO(m.id)}
                    onGrade={(g) => updateGrade(m.id, g)}
                    onEdit={() => setEditing(m.id)}
                    onDelete={() => {
                      if (window.confirm(`Delete ${m.code} — ${m.name}?`)) {
                        deleteModule(m.id);
                      }
                    }}
                  />
                ))}
              </div>
            );
          })}
          {modules.length === 0 && (
            <div style={{ padding: 60, textAlign: 'center', color: C.textDim, fontStyle: 'italic' }}>
              No modules yet. Click "+ Add module" to start, or "Reset" to load the sample.
            </div>
          )}
        </div>
      </div>

      <Insights modules={modules} totalQuota={totalQuota} coreCap={coreCap} />

      <footer style={{ padding: '32px 24px', borderTop: `1px solid ${C.borderSoft}`, color: C.textDim, fontSize: 12, lineHeight: 1.7, background: C.surface }}>
        <div style={{ marginBottom: 8 }}>
          Built on NTU's <em>Expanded FGO</em> policy (AY2025–26 Sem 2 onwards). Retroactive FGO declarations are permitted in any window before graduation, with quota deducted per attempt. Final Year Projects, Professional Internships, and sanctioned courses are typically excluded — but you can override eligibility per-module in the editor if your programme's rules differ.
        </div>
        <div>This tool is unofficial — always verify your quota and eligibility with your School and the latest Academic Handbook.</div>
      </footer>

      {editing && (
        <EditModal
          initial={editingModule}
          isNew={editing === 'new'}
          onCancel={() => setEditing(null)}
          onSave={saveModule}
          onDelete={editingModule ? () => deleteModule(editingModule.id) : null}
        />
      )}

      {pdfStatus && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(31,26,20,0.45)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 150,
          backdropFilter: 'blur(4px)',
        }}>
          <div style={{
            background: C.surface, padding: '28px 36px', borderRadius: 12,
            border: `1px solid ${C.border}`, textAlign: 'center', minWidth: 280,
          }}>
            <div style={{ fontSize: 22, color: C.accent, marginBottom: 10 }}>✦</div>
            <div className="display" style={{ fontSize: 18, fontStyle: 'italic', color: C.text }}>{pdfStatus}</div>
          </div>
        </div>
      )}

      {pdfPreview && (
        <PdfPreviewModal
          preview={pdfPreview}
          setPreview={setPdfPreview}
          onApply={applyPdfImport}
          existingCodes={new Set(modules.map(m => m.code))}
        />
      )}

      {showHelp && <HelpModal onClose={closeHelp} transcriptUrl={NTU_TRANSCRIPT_URL} />}

      {showBulkAdd && (
        <BulkAddModal
          onCancel={() => setShowBulkAdd(false)}
          onSave={bulkSave}
        />
      )}

      {shareNotice && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          background: C.text, color: C.bg, padding: '12px 22px', borderRadius: 10,
          fontSize: 13, fontWeight: 500, boxShadow: '0 8px 28px rgba(31,26,20,0.25)',
          zIndex: 200, animation: 'fgoToast 0.3s ease-out',
        }}>
          ✓ {shareNotice}
        </div>
      )}
    </div>
  );
}

// ─── Module Row ─────────────────────────────────────────────────────────────

function ModuleRow({ m, onToggle, onGrade, onEdit, onDelete }) {
  const tm = TYPE_META[m.type] || TYPE_META.BDE;
  const isPlanned = m.status === 'planned';
  const isLetter = m.grade && GRADE_POINTS[m.grade] !== undefined;
  const gpVal = isLetter ? GRADE_POINTS[m.grade] : null;

  const gradeColor = gpVal == null
    ? C.textDim
    : gpVal >= 4.5 ? C.good
    : gpVal >= 4.0 ? C.text
    : gpVal >= 3.5 ? C.textMute
    : gpVal >= 3.0 ? C.warn
    : C.bad;

  return (
    <div className={`row ${m.fgo ? 'fgo-active' : ''} ${m.locked ? 'locked' : ''}`}>
      <input
        type="checkbox"
        className="checkbox"
        checked={!!m.fgo}
        disabled={!m.eligible || m.locked || m.grade === '—'}
        onChange={onToggle}
        title={m.locked ? 'Already FGO\'d (irrevocable)' : !m.eligible ? (m.note || 'Not eligible for FGO') : 'Toggle FGO'}
      />

      <div style={{ minWidth: 90, flexShrink: 0 }}>
        <div className="mono" style={{ fontSize: 13, color: C.text, fontWeight: 500 }}>{m.code}</div>
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, color: m.fgo ? C.textMute : C.text, textDecoration: m.fgo ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {m.name}
        </div>
        {m.note && (
          <div style={{ fontSize: 11, color: C.textDim, marginTop: 2, fontStyle: 'italic' }}>{m.note}</div>
        )}
      </div>

      <button className="row-edit" onClick={onEdit}>Edit</button>
      <button className="row-edit row-delete" onClick={onDelete} title="Delete this module" aria-label="Delete module">×</button>

      <span className="badge" style={{ color: tm.color, background: tm.bg, border: `1px solid ${tm.color}30` }}>
        {m.type}
      </span>

      <span className="mono" style={{ color: C.textMute, fontSize: 12, minWidth: 36, textAlign: 'right' }}>
        {m.au} AU
      </span>

      {isPlanned && isLetter ? (
        <select value={m.grade} onChange={e => onGrade(e.target.value)} style={{ minWidth: 64 }}>
          {GRADES_ORDER.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      ) : (
        <span className="grade-pill mono" style={{
          color: gradeColor,
          background: m.grade === 'P' ? 'rgba(74,122,74,0.10)' : `${gradeColor}15`,
          border: `1px solid ${gradeColor}30`,
        }}>
          {m.grade}
        </span>
      )}

      <span className="mono" style={{ color: C.textDim, fontSize: 11, minWidth: 38, textAlign: 'right' }}>
        {gpVal != null ? gpVal.toFixed(2) : '—'}
      </span>
    </div>
  );
}

// ─── Scenarios ──────────────────────────────────────────────────────────────

function Insights({ modules, totalQuota, coreCap }) {
  const thresholds = [
    { label: 'Honours (Highest Distinction)', value: 4.50, color: '#a67340' },
    { label: 'Honours (Distinction)', value: 4.00, color: '#8a5e30' },
    { label: 'Honours (Merit)', value: 3.50, color: '#6a5d4a' },
    { label: 'Honours', value: 3.00, color: '#9a8e7a' },
  ];

  const adjustY4 = (delta) => {
    const adjusted = modules.map(m => {
      if (m.sem !== 'Y4S1' && m.sem !== 'Y4S2') return m;
      if (m.grade === '—' || !GRADE_POINTS[m.grade]) return m;
      const idx = GRADES_ORDER.indexOf(m.grade);
      const newIdx = Math.max(0, Math.min(GRADES_ORDER.length - 1, idx + delta));
      return { ...m, grade: GRADES_ORDER[newIdx] };
    });
    return computeStats(optimize(adjusted, totalQuota, coreCap)).cgpa;
  };

  const stretch = adjustY4(-2);
  const realistic = adjustY4(0);
  const conservative = adjustY4(2);

  const scenarios = [
    { label: 'Conservative', sub: 'Y4 grades 2 levels lower', cgpa: conservative },
    { label: 'Planned', sub: 'Y4 at your entered grades', cgpa: realistic },
    { label: 'Stretch', sub: 'Y4 grades 2 levels higher', cgpa: stretch },
  ];

  return (
    <div style={{ padding: '0 24px 24px' }}>
      <div style={{ fontSize: 11, letterSpacing: '0.25em', color: C.textDim, textTransform: 'uppercase', marginBottom: 12, fontWeight: 500 }}>
        Scenarios (auto-optimised)
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {scenarios.map(s => {
          const band = thresholds.find(t => s.cgpa >= t.value);
          return (
            <div key={s.label} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}>
              <div style={{ fontSize: 11, letterSpacing: '0.18em', color: C.textMute, textTransform: 'uppercase', marginBottom: 8 }}>
                {s.label}
              </div>
              <div className="mono display" style={{ fontSize: 32, fontWeight: 300, color: C.text, lineHeight: 1 }}>
                {s.cgpa.toFixed(3)}
              </div>
              <div style={{ fontSize: 12, color: C.textDim, marginTop: 6, fontStyle: 'italic' }}>{s.sub}</div>
              {band && (
                <div style={{ marginTop: 12, fontSize: 11, color: band.color, letterSpacing: '0.05em', fontWeight: 500 }}>
                  → {band.label}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 18, padding: '14px 18px', background: C.surface, border: `1px solid ${C.borderSoft}`, borderRadius: 10, fontSize: 12, color: C.textMute, lineHeight: 1.7 }}>
        <span style={{ color: C.accent, fontWeight: 600 }}>How scenarios work:</span> each re-runs the optimiser after shifting all Year 4 grades by 2 levels (e.g. B+ → A- in stretch). The CGPA shown is after optimal FGO allocation within your quota.
      </div>
    </div>
  );
}

// ─── Edit Modal ─────────────────────────────────────────────────────────────

function EditModal({ initial, isNew, onCancel, onSave, onDelete }) {
  const [form, setForm] = useState(initial || {
    code: '', name: '', au: 3, grade: 'B+', type: 'Core', sem: 'Y4S1', status: 'planned',
    eligible: true, locked: false, note: '',
  });
  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(31,26,20,0.45)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 100,
      backdropFilter: 'blur(4px)',
    }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14,
        padding: 24, maxWidth: 520, width: '100%', maxHeight: '90vh', overflowY: 'auto',
        boxShadow: '0 20px 50px rgba(31,26,20,0.18)',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
          <h3 className="display" style={{ margin: 0, fontWeight: 400, fontSize: 24, fontStyle: 'italic' }}>
            {isNew ? 'Add module' : 'Edit module'}
          </h3>
          {!isNew && form.code && (
            <span className="mono" style={{ fontSize: 11, color: C.textDim }}>{form.code}</span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Course code">
            <input value={form.code} onChange={e => upd('code', e.target.value)} placeholder="e.g. MT4006" style={{ width: '100%' }} />
          </Field>
          <Field label="AU">
            <input type="number" value={form.au} onChange={e => upd('au', +e.target.value || 0)} style={{ width: '100%' }} />
          </Field>
          <Field label="Course name" full>
            <input value={form.name} onChange={e => upd('name', e.target.value)} placeholder="e.g. Advanced Topic" style={{ width: '100%' }} />
          </Field>
          <Field label="Type">
            <select value={form.type} onChange={e => upd('type', e.target.value)} style={{ width: '100%' }}>
              {Object.keys(TYPE_META).map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Semester">
            <select value={form.sem} onChange={e => upd('sem', e.target.value)} style={{ width: '100%' }}>
              {SEMESTERS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={form.status} onChange={e => upd('status', e.target.value)} style={{ width: '100%' }}>
              <option value="completed">Completed</option>
              <option value="planned">Planned</option>
            </select>
          </Field>
          <Field label="Grade">
            <select value={form.grade} onChange={e => upd('grade', e.target.value)} style={{ width: '100%' }}>
              {GRADES_ORDER.map(g => <option key={g} value={g}>{g}</option>)}
              <option value="P">P (already FGO'd)</option>
              <option value="PASS">PASS (P/F course, e.g. internship)</option>
              <option value="TC">TC (transfer credit)</option>
              <option value="S">S (Satisfactory, pre-AY24/25)</option>
              <option value="—">— (no grade)</option>
            </select>
          </Field>
          <Field label="Note (optional)" full>
            <input value={form.note || ''} onChange={e => upd('note', e.target.value)} placeholder="e.g. Internship — excluded" style={{ width: '100%' }} />
          </Field>
        </div>

        <div style={{
          marginTop: 18, padding: '14px 16px',
          background: C.surface2, borderRadius: 10,
          display: 'flex', flexDirection: 'column', gap: 12,
        }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="checkbox"
              checked={!!form.eligible}
              onChange={e => upd('eligible', e.target.checked)}
            />
            <div>
              <div style={{ fontSize: 14 }}>Eligible for FGO</div>
              <div style={{ fontSize: 11, color: C.textMute, marginTop: 2 }}>Uncheck for FYP, internships, or anything excluded by your programme</div>
            </div>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="checkbox"
              checked={!!form.locked}
              onChange={e => upd('locked', e.target.checked)}
            />
            <div>
              <div style={{ fontSize: 14 }}>Already FGO'd (irrevocable)</div>
              <div style={{ fontSize: 11, color: C.textMute, marginTop: 2 }}>FGO declarations from past windows that you can't undo</div>
            </div>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center', marginTop: 22 }}>
          {!isNew && onDelete ? (
            <button className="btn btn-danger" onClick={() => {
              if (window.confirm(`Delete ${form.code}?`)) onDelete();
            }}>Delete</button>
          ) : <span />}
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" onClick={onCancel}>Cancel</button>
            <button className="btn btn-primary" onClick={() => {
              if (!form.code || !form.name) {
                alert('Code and name are required.');
                return;
              }
              onSave({ ...form, au: +form.au || 0 });
            }}>{isNew ? 'Add' : 'Save'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, full }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 5, gridColumn: full ? 'span 2' : 'auto' }}>
      <span style={{ fontSize: 11, color: C.textMute, letterSpacing: '0.1em', textTransform: 'uppercase' }}>{label}</span>
      {children}
    </label>
  );
}

// ─── PDF Preview Modal ──────────────────────────────────────────────────────

function PdfPreviewModal({ preview, setPreview, onApply, existingCodes }) {
  const [list, setList] = useState(preview.modules);

  const toggle = (i) => {
    setList(ms => ms.map((m, idx) => idx === i ? { ...m, _selected: !m._selected } : m));
  };
  const selectAll = (v) => setList(ms => ms.map(m => ({ ...m, _selected: v })));

  const selected = list.filter(m => m._selected);
  const conflicts = list.filter(m => existingCodes.has(m.code));

  const semGroups = {};
  list.forEach((m, i) => {
    if (!semGroups[m.sem]) semGroups[m.sem] = [];
    semGroups[m.sem].push({ ...m, _idx: i });
  });

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(31,26,20,0.45)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 100,
      backdropFilter: 'blur(4px)',
    }} onClick={() => setPreview(null)}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14,
        padding: 24, maxWidth: 720, width: '100%', maxHeight: '90vh',
        display: 'flex', flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(31,26,20,0.18)',
      }}>
        <div style={{ marginBottom: 16 }}>
          <h3 className="display" style={{ margin: '0 0 4px', fontWeight: 400, fontSize: 24, fontStyle: 'italic' }}>
            Review parsed modules
          </h3>
          <div style={{ fontSize: 13, color: C.textMute }}>
            Found <strong style={{ color: C.text }}>{list.length}</strong> module{list.length !== 1 ? 's' : ''} across {Object.keys(semGroups).length} semester{Object.keys(semGroups).length !== 1 ? 's' : ''}.
            {conflicts.length > 0 && (
              <span style={{ color: C.warn, marginLeft: 8 }}>
                {conflicts.length} match{conflicts.length !== 1 ? '' : 'es'} an existing course code.
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button className="btn btn-ghost btn-tiny" onClick={() => selectAll(true)}>Select all</button>
          <button className="btn btn-ghost btn-tiny" onClick={() => selectAll(false)}>Select none</button>
          <div style={{ flex: 1 }} />
          <div style={{ fontSize: 12, color: C.textDim, alignSelf: 'center' }}>
            {selected.length} selected
          </div>
        </div>

        <div style={{
          flex: 1, overflowY: 'auto',
          border: `1px solid ${C.borderSoft}`, borderRadius: 10, background: C.bg,
        }}>
          {Object.entries(semGroups).sort(([a],[b]) => a.localeCompare(b)).map(([sem, mods]) => (
            <div key={sem}>
              <div style={{
                background: C.surface2, padding: '8px 14px', fontSize: 11,
                letterSpacing: '0.18em', textTransform: 'uppercase', color: C.textMute,
                fontWeight: 500, borderBottom: `1px solid ${C.borderSoft}`,
              }}>
                <span style={{ color: C.accent, fontFamily: '"JetBrains Mono", monospace' }}>{sem}</span>
                <span style={{ marginLeft: 10 }}>{mods.length} module{mods.length !== 1 ? 's' : ''}</span>
              </div>
              {mods.map(m => {
                const conflict = existingCodes.has(m.code);
                return (
                  <label key={m._idx} style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px',
                    borderBottom: `1px solid ${C.borderSoft}`, cursor: 'pointer',
                    background: conflict ? 'rgba(196,122,74,0.06)' : 'transparent',
                  }}>
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={!!m._selected}
                      onChange={() => toggle(m._idx)}
                    />
                    <span className="mono" style={{ fontSize: 12, color: C.text, fontWeight: 500, minWidth: 75 }}>{m.code}</span>
                    <span style={{ fontSize: 13, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
                    {conflict && (
                      <span style={{ fontSize: 10, color: C.warn, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>conflict</span>
                    )}
                    <span className="badge" style={{
                      color: (TYPE_META[m.type] || TYPE_META.BDE).color,
                      background: (TYPE_META[m.type] || TYPE_META.BDE).bg,
                    }}>{m.type}</span>
                    <span className="mono" style={{ fontSize: 11, color: C.textMute, minWidth: 36, textAlign: 'right' }}>{m.au} AU</span>
                    <span className="grade-pill mono" style={{
                      color: m.grade === 'P' ? C.good : C.text,
                      background: m.grade === 'P' ? 'rgba(74,122,74,0.10)' : C.accentBg,
                      border: `1px solid ${C.borderSoft}`,
                    }}>{m.grade}</span>
                  </label>
                );
              })}
            </div>
          ))}
        </div>

        <div style={{ fontSize: 11, color: C.textDim, marginTop: 12, lineHeight: 1.6 }}>
          <strong style={{ color: C.textMute }}>Replace</strong> wipes existing completed modules and inserts these (keeps your planned Y4). <strong style={{ color: C.textMute }}>Merge</strong> overwrites by course code where they match; keeps the rest.
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn" onClick={() => setPreview(null)}>Cancel</button>
          <button className="btn" disabled={selected.length === 0} onClick={() => onApply(selected, 'merge')}>
            Merge ({selected.length})
          </button>
          <button className="btn btn-primary" disabled={selected.length === 0} onClick={() => onApply(selected, 'replace')}>
            Replace completed ({selected.length})
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Help / Onboarding Modal ────────────────────────────────────────────────

function HelpModal({ onClose, transcriptUrl }) {
  const steps = [
    {
      title: 'Get your records from NTU',
      body: <>Request your unofficial transcript via the self-help system — no waiting. <a href={transcriptUrl} target="_blank" rel="noopener" style={{ color: C.accent }}>Open the transcript request page →</a></>,
    },
    {
      title: 'Import the PDF',
      body: 'Click Import PDF in the top bar → select the file. The tool reads your modules, grades, and AU directly from the PDF, no copy-paste needed. Works on both the degree audit and the examination transcript.',
    },
    {
      title: 'Set your programme',
      body: 'Open Settings → pick your programme preset (single major, double degree, direct entry). Your FGO quota and Core/ICC/MPE cap fill in automatically based on NTU\'s AY2025-26 Expanded FGO rules.',
    },
    {
      title: 'Add Year 4 planned modules',
      body: 'Click "+ Add module" for any course not on your transcript yet. Set an expected grade; the optimiser uses that to decide which modules to FGO. Edit any row\'s grade inline.',
    },
    {
      title: 'Auto-optimise',
      body: 'Click ✦ Auto-optimise. The tool greedily picks which modules to FGO retroactively to maximise your CGPA, respecting your total quota and the Core/ICC/MPE sub-cap. Override manually by clicking the checkbox on any row.',
    },
    {
      title: 'Share or save',
      body: 'Use Share link to copy a URL containing your full plan — send it to friends or your advisor. Or use Export PDF to print a clean summary.',
    },
  ];

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(31,26,20,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 110,
      backdropFilter: 'blur(6px)',
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14,
        padding: '28px 30px', maxWidth: 580, width: '100%', maxHeight: '92vh', overflowY: 'auto',
        boxShadow: '0 24px 60px rgba(31,26,20,0.25)',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
          <h3 className="display" style={{ margin: 0, fontWeight: 400, fontSize: 26, fontStyle: 'italic' }}>
            How it works
          </h3>
          <button onClick={onClose} style={{
            background: 'transparent', border: 'none', color: C.textMute,
            fontSize: 22, cursor: 'pointer', padding: 4, lineHeight: 1,
          }} aria-label="Close">×</button>
        </div>
        <div style={{ fontSize: 13, color: C.textMute, marginBottom: 22, lineHeight: 1.6 }}>
          A short walkthrough — close anytime, reopen via the <strong>How it works</strong> button.
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {steps.map((s, i) => (
            <div key={i} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <div style={{
                flexShrink: 0, width: 30, height: 30, borderRadius: '50%',
                background: C.accent, color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: '"Fraunces", serif', fontWeight: 500, fontSize: 14,
                marginTop: 2,
              }}>{i + 1}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="display" style={{ fontSize: 17, fontWeight: 500, marginBottom: 4, letterSpacing: '-0.01em' }}>
                  {s.title}
                </div>
                <div style={{ fontSize: 13.5, color: C.textMute, lineHeight: 1.65 }}>
                  {s.body}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{
          marginTop: 26, padding: '16px 18px',
          background: C.accentBg, borderRadius: 10,
          fontSize: 12.5, color: C.text, lineHeight: 1.65,
        }}>
          <div className="display" style={{ fontSize: 14, fontWeight: 500, marginBottom: 6, color: C.accent }}>
            About FGO
          </div>
          The Flexible Grading Option converts eligible course grades to <em>Pass</em>, excluding them from your CGPA. Under the AY2025–26 <strong>Expanded FGO</strong>, you can declare retroactively on past modules in any window before graduation. Excluded by default: Final Year Projects, Professional Internships, sanctioned courses.
        </div>

        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" onClick={onClose}>Get started</button>
        </div>
      </div>
    </div>
  );
}

// ─── Bulk Add Modal ─────────────────────────────────────────────────────────

function BulkAddModal({ onCancel, onSave }) {
  const [sem, setSem] = useState('Y4S1');
  const [status, setStatus] = useState('planned');
  const [rows, setRows] = useState(() => Array(5).fill(null).map(() => makeRow()));

  function makeRow() {
    return { code: '', name: '', au: 3, type: 'Core', grade: 'B+', eligible: true };
  }

  const updateRow = (i, key, val) => {
    setRows(rs => rs.map((r, idx) => idx === i ? { ...r, [key]: val } : r));
  };
  const addRow = () => setRows(rs => [...rs, makeRow()]);
  const removeRow = (i) => setRows(rs => rs.filter((_, idx) => idx !== i));

  const validRows = rows.filter(r => r.code.trim() && r.name.trim());
  const totalAu = validRows.reduce((s, r) => s + (+r.au || 0), 0);

  const save = () => {
    if (validRows.length === 0) {
      alert('Add at least one module with both a code and a name.');
      return;
    }
    const cleaned = validRows.map(r => ({
      code: r.code.trim().toUpperCase(),
      name: r.name.trim(),
      au: +r.au || 0,
      type: r.type,
      grade: r.grade,
      eligible: r.eligible,
      sem,
      status,
    }));
    onSave(cleaned);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(31,26,20,0.45)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 100,
      backdropFilter: 'blur(4px)',
    }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} style={{
        background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14,
        padding: '24px 26px', maxWidth: 780, width: '100%', maxHeight: '92vh',
        display: 'flex', flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(31,26,20,0.18)',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
          <h3 className="display" style={{ margin: 0, fontWeight: 400, fontSize: 24, fontStyle: 'italic' }}>
            Add semester
          </h3>
          <button onClick={onCancel} style={{
            background: 'transparent', border: 'none', color: C.textMute,
            fontSize: 22, cursor: 'pointer', padding: 4, lineHeight: 1,
          }} aria-label="Close">×</button>
        </div>
        <div style={{ fontSize: 13, color: C.textMute, marginBottom: 18, lineHeight: 1.6 }}>
          Pick a semester, then add as many modules as you like. Empty rows are ignored on save.
        </div>

        {/* Semester + Status */}
        <div style={{
          display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16,
          padding: '14px 16px', background: C.surface2, borderRadius: 10,
        }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 10, color: C.textMute, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Semester</span>
            <select value={sem} onChange={e => setSem(e.target.value)} style={{ minWidth: 90 }}>
              {SEMESTERS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 10, color: C.textMute, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Status</span>
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option value="planned">Planned</option>
              <option value="completed">Completed</option>
            </select>
          </label>
        </div>

        {/* Rows */}
        <div style={{
          flex: 1, overflowY: 'auto',
          border: `1px solid ${C.borderSoft}`, borderRadius: 10,
        }}>
          {/* Column headers (visible on wider screens only) */}
          <div style={{
            display: 'flex', gap: 8, padding: '8px 12px',
            background: C.surface2, borderBottom: `1px solid ${C.borderSoft}`,
            fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.textMute,
          }}>
            <span style={{ minWidth: 100 }}>Code</span>
            <span style={{ flex: 1, minWidth: 140 }}>Course name</span>
            <span style={{ minWidth: 50, textAlign: 'center' }}>AU</span>
            <span style={{ minWidth: 80 }}>Type</span>
            <span style={{ minWidth: 70 }}>Grade</span>
            <span style={{ minWidth: 24 }}></span>
          </div>

          {rows.map((r, i) => (
            <div key={i} style={{
              display: 'flex', gap: 8, padding: '8px 12px', alignItems: 'center',
              borderBottom: `1px solid ${C.borderSoft}`, flexWrap: 'wrap',
            }}>
              <input
                value={r.code}
                onChange={e => updateRow(i, 'code', e.target.value)}
                placeholder="MT3001"
                style={{ minWidth: 100, width: 100 }}
              />
              <input
                value={r.name}
                onChange={e => updateRow(i, 'name', e.target.value)}
                placeholder="Course name"
                style={{ flex: 1, minWidth: 140 }}
              />
              <input
                type="number"
                value={r.au}
                onChange={e => updateRow(i, 'au', +e.target.value || 0)}
                style={{ width: 50, textAlign: 'center' }}
              />
              <select value={r.type} onChange={e => updateRow(i, 'type', e.target.value)} style={{ minWidth: 80 }}>
                {Object.keys(TYPE_META).map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={r.grade} onChange={e => updateRow(i, 'grade', e.target.value)} style={{ minWidth: 70 }}>
                {GRADES_ORDER.map(g => <option key={g} value={g}>{g}</option>)}
                <option value="PASS">PASS</option>
                <option value="TC">TC</option>
                <option value="—">—</option>
              </select>
              <button
                onClick={() => removeRow(i)}
                disabled={rows.length === 1}
                style={{
                  background: 'transparent', border: 'none', color: C.textDim,
                  cursor: rows.length === 1 ? 'not-allowed' : 'pointer',
                  fontSize: 18, padding: 4, lineHeight: 1, width: 24,
                  opacity: rows.length === 1 ? 0.3 : 1,
                }}
                title="Remove row"
              >×</button>
            </div>
          ))}

          <div style={{ padding: 10, textAlign: 'center' }}>
            <button className="btn btn-ghost btn-tiny" onClick={addRow}>+ Add another row</button>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginTop: 16, gap: 12, flexWrap: 'wrap',
        }}>
          <div style={{ fontSize: 12, color: C.textMute }}>
            <span className="mono" style={{ color: validRows.length > 0 ? C.accent : C.textDim, fontWeight: 600 }}>
              {validRows.length}
            </span>{' '}
            module{validRows.length !== 1 ? 's' : ''} ready,{' '}
            <span className="mono">{totalAu}</span> AU total
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" onClick={onCancel}>Cancel</button>
            <button className="btn btn-primary" disabled={validRows.length === 0} onClick={save}>
              Add {validRows.length || ''} to {sem}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
