import { useState, useEffect, useCallback, useMemo } from "react";

/* ═══════════════════════════════════════════════════════════════════════════
   PACTO — discipline, shared.
   
   ARQUITETURA:
   - db.js (abaixo) é a camada de persistência. Hoje usa window.storage.
     Quando o Supabase entrar, troca SÓ essa camada — o resto do app não muda.
   - Tema claro/escuro com tokens CSS.
   - Paleta expandida com 16 cores + 8 gradientes pré-definidos.
   - Marcação retroativa: até 3 dias, com selo visual de "preenchido depois".
═══════════════════════════════════════════════════════════════════════════ */

/* ─── DESIGN TOKENS ──────────────────────────────────────────────────────── */
const PALETTE = [
  { id: "amber",    solid: "#F59E0B", gradient: "linear-gradient(135deg, #FBBF24 0%, #F59E0B 50%, #D97706 100%)" },
  { id: "coral",    solid: "#F87171", gradient: "linear-gradient(135deg, #FCA5A5 0%, #F87171 50%, #DC2626 100%)" },
  { id: "rose",     solid: "#EC4899", gradient: "linear-gradient(135deg, #F9A8D4 0%, #EC4899 50%, #BE185D 100%)" },
  { id: "violet",   solid: "#8B5CF6", gradient: "linear-gradient(135deg, #C4B5FD 0%, #8B5CF6 50%, #6D28D9 100%)" },
  { id: "indigo",   solid: "#6366F1", gradient: "linear-gradient(135deg, #A5B4FC 0%, #6366F1 50%, #4338CA 100%)" },
  { id: "sky",      solid: "#0EA5E9", gradient: "linear-gradient(135deg, #7DD3FC 0%, #0EA5E9 50%, #0369A1 100%)" },
  { id: "teal",     solid: "#14B8A6", gradient: "linear-gradient(135deg, #5EEAD4 0%, #14B8A6 50%, #0F766E 100%)" },
  { id: "emerald",  solid: "#10B981", gradient: "linear-gradient(135deg, #6EE7B7 0%, #10B981 50%, #047857 100%)" },
  { id: "lime",     solid: "#84CC16", gradient: "linear-gradient(135deg, #BEF264 0%, #84CC16 50%, #4D7C0F 100%)" },
  { id: "yellow",   solid: "#EAB308", gradient: "linear-gradient(135deg, #FDE047 0%, #EAB308 50%, #A16207 100%)" },
  { id: "orange",   solid: "#F97316", gradient: "linear-gradient(135deg, #FDBA74 0%, #F97316 50%, #C2410C 100%)" },
  { id: "fuchsia",  solid: "#D946EF", gradient: "linear-gradient(135deg, #F0ABFC 0%, #D946EF 50%, #A21CAF 100%)" },
  { id: "purple",   solid: "#A855F7", gradient: "linear-gradient(135deg, #D8B4FE 0%, #A855F7 50%, #7E22CE 100%)" },
  { id: "blue",     solid: "#3B82F6", gradient: "linear-gradient(135deg, #93C5FD 0%, #3B82F6 50%, #1D4ED8 100%)" },
  { id: "cyan",     solid: "#06B6D4", gradient: "linear-gradient(135deg, #67E8F9 0%, #06B6D4 50%, #0E7490 100%)" },
  { id: "slate",    solid: "#64748B", gradient: "linear-gradient(135deg, #CBD5E1 0%, #64748B 50%, #334155 100%)" },
];

const THEMES = {
  dark: {
    bg: "#000000",
    bg2: "#0A0A0C",
    surface: "#111114",
    surface2: "#18181C",
    surface3: "#1F1F24",
    border: "rgba(255,255,255,0.08)",
    borderStrong: "rgba(255,255,255,0.14)",
    text: "#FFFFFF",
    textMuted: "#9CA3AF",
    textDim: "#52525B",
    textFaint: "#27272A",
    accent: "#F59E0B",
    danger: "#F87171",
    success: "#10B981",
  },
  light: {
    bg: "#FAFAF9",
    bg2: "#F4F4F2",
    surface: "#FFFFFF",
    surface2: "#F5F5F4",
    surface3: "#E7E5E4",
    border: "rgba(0,0,0,0.06)",
    borderStrong: "rgba(0,0,0,0.12)",
    text: "#0A0A0A",
    textMuted: "#52525B",
    textDim: "#A1A1AA",
    textFaint: "#E4E4E7",
    accent: "#D97706",
    danger: "#DC2626",
    success: "#059669",
  },
};

const PERIOD_TYPES = { FIXED: "fixed", CUSTOM: "custom", CONTINUOUS: "continuous" };
const FAIL_RULES = { NONE: "none", RESTART: "restart" };
const FIXED_OPTIONS = [21, 30, 60, 90];
const RETRO_WINDOW = 3; // dias para trás permitidos pra marcação retroativa

/* ─── HELPERS ─────────────────────────────────────────────────────────────── */
const today = () => new Date().toISOString().split("T")[0];
const addDays = (d, n) => { const dt = new Date(d); dt.setDate(dt.getDate() + n); return dt.toISOString().split("T")[0]; };
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const fmtDate = s => s ? s.split("-").reverse().join("/") : "";
const genCode = () => "TRACTO-" + Math.random().toString(36).slice(2, 6).toUpperCase();
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const getPalette = (id) => PALETTE.find(p => p.id === id) || PALETTE[0];

const monthShort = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const fmtNice = s => {
  if (!s) return "";
  const d = new Date(s);
  return `${d.getDate()} ${monthShort[d.getMonth()]}`;
};

function getDayIndex(tracker) {
  const t = today();
  const start = tracker.currentStart || tracker.startDate;
  if (!start) return null;
  const diff = daysBetween(start, t);
  if (diff < 0) return null;
  if (tracker.periodType !== PERIOD_TYPES.CONTINUOUS && diff >= tracker.totalDays) return null;
  return diff;
}

function canEditDate(dateStr) {
  // Permite hoje + RETRO_WINDOW dias retroativos. Não permite futuro.
  const t = today();
  const diff = daysBetween(dateStr, t);
  return diff >= 0 && diff <= RETRO_WINDOW;
}

/* ═══════════════════════════════════════════════════════════════════════════
   DB LAYER — Supabase pra grupos (sync entre dispositivos), localStorage pro resto
═══════════════════════════════════════════════════════════════════════════ */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;
const supabase = (SUPABASE_URL && SUPABASE_KEY)
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// Cache local de códigos de grupo dos quais o usuário participa
const MY_GROUPS_KEY = "my_group_codes";

const db = {
  // ── localStorage genérico ──
  async get(key) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
    catch { return null; }
  },
  async set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch { return false; }
  },
  
  // ── Trackers (locais por dispositivo) ──
  async getTrackers(userKey) {
    return (await this.get(`trackers:${userKey}`)) || [];
  },
  async setTrackers(userKey, trackers) {
    return this.set(`trackers:${userKey}`, trackers);
  },
  
  // ── Settings ──
  async getSettings(userKey) {
    return (await this.get(`settings:${userKey}`)) || { theme: "dark" };
  },
  async setSettings(userKey, settings) {
    return this.set(`settings:${userKey}`, settings);
  },
  
  // ── Grupos: Supabase se configurado, senão localStorage como fallback ──
  async getGroup(code) {
    if (!supabase) {
      return (await this.get(`group:${code}`)) || null;
    }
    try {
      const { data, error } = await supabase
        .from("groups")
        .select("data")
        .eq("code", code)
        .maybeSingle();
      if (error) { console.error("getGroup", error); return null; }
      return data?.data || null;
    } catch (e) {
      console.error("getGroup exception", e);
      return null;
    }
  },
  async setGroup(code, group) {
    if (!supabase) {
      return this.set(`group:${code}`, group);
    }
    try {
      const { error } = await supabase
        .from("groups")
        .upsert({
          code,
          data: group,
          updated_at: new Date().toISOString(),
        });
      if (error) { console.error("setGroup", error); return false; }
      return true;
    } catch (e) {
      console.error("setGroup exception", e);
      return false;
    }
  },
  async deleteGroup(code) {
    if (!supabase) {
      try { localStorage.removeItem(`group:${code}`); return true; } catch { return false; }
    }
    try {
      const { error } = await supabase.from("groups").delete().eq("code", code);
      if (error) { console.error("deleteGroup", error); return false; }
      return true;
    } catch (e) {
      console.error("deleteGroup exception", e);
      return false;
    }
  },
  
  // ── Lista de grupos do usuário (sempre local: o índice de "meus códigos") ──
  async getMyGroupCodes() {
    return (await this.get(MY_GROUPS_KEY)) || [];
  },
  async addMyGroupCode(code) {
    const codes = await this.getMyGroupCodes();
    if (!codes.includes(code)) {
      codes.push(code);
      await this.set(MY_GROUPS_KEY, codes);
    }
  },
  async removeMyGroupCode(code) {
    const codes = await this.getMyGroupCodes();
    await this.set(MY_GROUPS_KEY, codes.filter(c => c !== code));
  },
  
  // ── Modo de operação (pra UI mostrar status correto) ──
  isOnline() {
    return !!supabase;
  },
};

/* ═══════════════════════════════════════════════════════════════════════════
   THEME HOOK
═══════════════════════════════════════════════════════════════════════════ */
function useTheme(userKey) {
  const [mode, setMode] = useState("dark");
  
  useEffect(() => {
    if (!userKey) return;
    db.getSettings(userKey).then(s => setMode(s.theme || "dark"));
  }, [userKey]);
  
  const toggle = useCallback(() => {
    setMode(m => {
      const next = m === "dark" ? "light" : "dark";
      if (userKey) db.setSettings(userKey, { theme: next });
      return next;
    });
  }, [userKey]);
  
  const t = THEMES[mode];
  return { t, mode, toggle };
}

/* ═══════════════════════════════════════════════════════════════════════════
   ATOMIC COMPONENTS
═══════════════════════════════════════════════════════════════════════════ */

function Ring({ pct, size = 56, stroke = 6, gradient, t, label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const id = useMemo(() => `g${Math.random().toString(36).slice(2, 8)}`, []);
  const colors = gradient ? gradient.match(/#[0-9A-F]{6}/gi) : ["#F59E0B", "#D97706"];
  
  return (
    <svg width={size} height={size} style={{ display: "block" }}>
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={colors[0]} />
          <stop offset="100%" stopColor={colors[colors.length - 1]} />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={t.surface3} strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.4, 0, 0.2, 1)" }}
      />
      {label !== undefined && (
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central"
          fontSize={size * 0.28} fontWeight={800} fill={t.text}
          fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif">
          {label}
        </text>
      )}
    </svg>
  );
}

function Checkbox({ checked, onChange, gradient, retroactive, t, size = 24 }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onChange(); }}
      style={{
        width: size, height: size, minWidth: size,
        borderRadius: size * 0.32,
        border: checked ? "none" : `2px solid ${t.borderStrong}`,
        background: checked ? gradient : "transparent",
        cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "center",
        position: "relative",
        transition: "all 0.18s cubic-bezier(0.4, 0, 0.2, 1)",
        boxShadow: checked ? `0 4px 14px -4px ${gradient.match(/#[0-9A-F]{6}/gi)?.[1] || "#000"}` : "none",
        padding: 0,
      }}
    >
      {checked && (
        <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none">
          <path d="M5 13l4 4L19 7" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {retroactive && checked && (
        <span style={{
          position: "absolute", top: -3, right: -3, width: 8, height: 8,
          borderRadius: "50%", background: t.accent, border: `1.5px solid ${t.bg}`,
        }} />
      )}
    </button>
  );
}

function ColorPicker({ selected, onSelect }) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 10, marginBottom: 24,
    }}>
      {PALETTE.map(p => (
        <button
          key={p.id}
          onClick={() => onSelect(p.id)}
          aria-label={p.id}
          style={{
            aspectRatio: "1", borderRadius: 12,
            background: p.gradient,
            border: "none", cursor: "pointer",
            outline: selected === p.id ? `2px solid ${p.solid}` : "2px solid transparent",
            outlineOffset: 3,
            transform: selected === p.id ? "scale(1.08)" : "scale(1)",
            transition: "all 0.18s cubic-bezier(0.4, 0, 0.2, 1)",
            boxShadow: selected === p.id ? `0 8px 20px -8px ${p.solid}` : "none",
            padding: 0,
          }}
        />
      ))}
    </div>
  );
}

function Pills({ options, value, onChange, gradient, t }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 22 }}>
      {options.map(o => (
        <button key={o.v} onClick={() => onChange(o.v)}
          style={{
            padding: "9px 16px", borderRadius: 999, border: "none",
            background: value === o.v ? gradient : t.surface2,
            color: value === o.v ? "#fff" : t.textMuted,
            fontSize: 13, fontWeight: value === o.v ? 700 : 500,
            cursor: "pointer", transition: "all 0.18s",
            fontFamily: "inherit",
          }}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

const Label = ({ children, t }) => (
  <div style={{
    fontSize: 11, color: t.textMuted, fontWeight: 600,
    letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8,
  }}>{children}</div>
);

function ThemeToggle({ mode, toggle, t }) {
  return (
    <button onClick={toggle} aria-label="Alternar tema"
      style={{
        width: 38, height: 38, borderRadius: 12,
        background: t.surface2, border: `1px solid ${t.border}`,
        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
        transition: "all 0.18s",
      }}>
      {mode === "dark" ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="4" fill={t.text} />
          <g stroke={t.text} strokeWidth="2" strokeLinecap="round">
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
          </g>
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill={t.text} />
        </svg>
      )}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SPLASH
═══════════════════════════════════════════════════════════════════════════ */
function Splash({ onEnter, t }) {
  const [name, setName] = useState("");
  
  return (
    <div style={{
      minHeight: "100vh", background: t.bg, color: t.text,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', sans-serif",
      position: "relative", overflow: "hidden",
    }}>
      {/* Gradient background mesh */}
      <div style={{
        position: "absolute", top: "-20%", left: "-10%", width: 500, height: 500,
        background: "radial-gradient(circle, #F59E0B33 0%, transparent 60%)",
        filter: "blur(80px)", pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", bottom: "-20%", right: "-10%", width: 500, height: 500,
        background: "radial-gradient(circle, #EC489933 0%, transparent 60%)",
        filter: "blur(80px)", pointerEvents: "none",
      }} />
      
      <div style={{ width: "100%", maxWidth: 380, padding: 32, textAlign: "center", position: "relative", zIndex: 1 }}>
        <div style={{
          fontSize: 64, fontWeight: 900, letterSpacing: "-0.04em",
          background: "linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          marginBottom: 8, lineHeight: 1,
        }}>tracto</div>
        <div style={{
          fontSize: 13, color: t.textMuted, letterSpacing: "0.18em",
          textTransform: "uppercase", marginBottom: 32, fontWeight: 500,
        }}>discipline, shared</div>
        <p style={{
          fontSize: 15, color: t.textMuted, marginBottom: 36, lineHeight: 1.6, fontWeight: 400,
        }}>
          Construa hábitos. Acompanhe progresso. Desafie quem importa.
        </p>
        <input
          style={{
            width: "100%", background: t.surface, border: `1px solid ${t.border}`,
            borderRadius: 14, padding: "14px 18px", color: t.text, fontSize: 15,
            marginBottom: 14, outline: "none", boxSizing: "border-box",
            fontFamily: "inherit", transition: "border 0.18s",
          }}
          placeholder="Como você quer ser chamado?"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => e.key === "Enter" && name.trim() && onEnter(name.trim())}
        />
        <button
          onClick={() => name.trim() && onEnter(name.trim())}
          style={{
            width: "100%", padding: "15px 20px", borderRadius: 14, border: "none",
            background: name.trim() ? "linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)" : t.surface2,
            color: name.trim() ? "#fff" : t.textDim,
            fontSize: 15, fontWeight: 700, cursor: name.trim() ? "pointer" : "default",
            fontFamily: "inherit",
            boxShadow: name.trim() ? "0 8px 24px -8px #EC489966" : "none",
            transition: "all 0.18s",
          }}
        >Começar</button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SETUP MODAL
═══════════════════════════════════════════════════════════════════════════ */
function SetupModal({ onSave, onCancel, editing, t }) {
  const [name, setName] = useState(editing?.name || "");
  const [colorId, setColorId] = useState(editing?.colorId || PALETTE[0].id);
  const [period, setPeriod] = useState(editing?.periodType || PERIOD_TYPES.FIXED);
  const [fixedDays, setFixedDays] = useState(editing?.totalDays || 60);
  const [customDays, setCustomDays] = useState("");
  const [startDate, setStartDate] = useState(editing?.startDate || today());
  const [endDate, setEndDate] = useState(editing?.endDate || "");
  const [failRule, setFailRule] = useState(editing?.failRule || FAIL_RULES.NONE);
  const [habits, setHabits] = useState(editing?.habits || [{ id: genId(), name: "" }]);
  const [notes, setNotes] = useState(editing?.notes || "");
  
  const palette = getPalette(colorId);
  
  const addHabit = () => setHabits(h => [...h, { id: genId(), name: "" }]);
  const removeHabit = id => setHabits(h => h.filter(x => x.id !== id));
  const editHabit = (id, v) => setHabits(h => h.map(x => x.id === id ? { ...x, name: v } : x));
  
  const save = () => {
    if (!name.trim()) return alert("Dê um nome ao seu tracto.");
    const validH = habits.filter(h => h.name.trim());
    if (!validH.length) return alert("Adicione ao menos um hábito.");
    const days = customDays ? parseInt(customDays) : fixedDays;
    let totalDays = null, resolvedEnd = endDate;
    if (period === PERIOD_TYPES.FIXED) {
      totalDays = days;
      resolvedEnd = addDays(startDate, days - 1);
    } else if (period === PERIOD_TYPES.CUSTOM) {
      if (!endDate) return alert("Escolha a data de fim.");
      totalDays = daysBetween(startDate, endDate) + 1;
    }
    onSave({
      id: editing?.id || genId(),
      name, colorId,
      periodType: period, totalDays, startDate,
      endDate: resolvedEnd || null,
      currentStart: editing?.currentStart || startDate,
      failRule, habits: validH,
      notes: notes.trim(),
      checks: editing?.checks || {},
      retro: editing?.retro || {}, // { dateStr: true } — marca quais foram retroativas
      restarts: editing?.restarts || 0,
    });
  };
  
  return (
    <div style={{
      position: "fixed", inset: 0,
      background: t.bg === "#000000" ? "rgba(0,0,0,0.85)" : "rgba(0,0,0,0.4)",
      backdropFilter: "blur(8px)",
      display: "flex", alignItems: "flex-end", justifyContent: "center",
      zIndex: 1000, padding: 0,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
    }}>
      <div style={{
        background: t.bg2, borderRadius: "24px 24px 0 0",
        padding: "8px 24px 32px", width: "100%", maxWidth: 520,
        maxHeight: "94vh", overflowY: "auto",
        border: `1px solid ${t.border}`, borderBottom: "none",
        animation: "slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      }}>
        {/* Drag handle */}
        <div style={{
          width: 40, height: 4, background: t.surface3, borderRadius: 2,
          margin: "8px auto 20px",
        }} />
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <span style={{ fontWeight: 800, fontSize: 22, color: t.text, letterSpacing: "-0.02em" }}>
            {editing ? "Editar tracto" : "Novo tracto"}
          </span>
          <button onClick={onCancel} style={{
            background: t.surface2, border: "none", color: t.textMuted,
            borderRadius: 10, width: 34, height: 34, cursor: "pointer", fontSize: 16,
          }}>✕</button>
        </div>
        
        <Label t={t}>Nome</Label>
        <input
          style={inputStyle(t)}
          placeholder="Ex: Desafio dos 60 dias"
          value={name}
          onChange={e => setName(e.target.value)}
        />
        
        <Label t={t}>Cor</Label>
        <ColorPicker selected={colorId} onSelect={setColorId} />
        
        <Label t={t}>Período</Label>
        <Pills
          options={[
            { v: PERIOD_TYPES.FIXED, l: "Fixo" },
            { v: PERIOD_TYPES.CUSTOM, l: "Livre" },
            { v: PERIOD_TYPES.CONTINUOUS, l: "Contínuo" },
          ]}
          value={period}
          onChange={setPeriod}
          gradient={palette.gradient}
          t={t}
        />
        
        {period === PERIOD_TYPES.FIXED && (
          <>
            <Label t={t}>Dias</Label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 22 }}>
              {FIXED_OPTIONS.map(d => (
                <button key={d} onClick={() => { setFixedDays(d); setCustomDays(""); }}
                  style={{
                    padding: "9px 18px", borderRadius: 999, border: "none",
                    background: fixedDays === d && !customDays ? palette.gradient : t.surface2,
                    color: fixedDays === d && !customDays ? "#fff" : t.textMuted,
                    fontWeight: fixedDays === d && !customDays ? 700 : 500,
                    fontSize: 13, cursor: "pointer", fontFamily: "inherit",
                  }}>{d}d</button>
              ))}
              <input
                style={{ ...inputStyle(t), width: 90, marginBottom: 0, padding: "9px 14px" }}
                placeholder="Outro"
                type="number" min={1}
                value={customDays}
                onChange={e => setCustomDays(e.target.value)}
              />
            </div>
          </>
        )}
        
        <Label t={t}>Início</Label>
        <input
          style={inputStyle(t)}
          type="date"
          value={startDate}
          onChange={e => setStartDate(e.target.value)}
        />
        
        {period === PERIOD_TYPES.CUSTOM && (
          <>
            <Label t={t}>Fim</Label>
            <input
              style={inputStyle(t)}
              type="date"
              value={endDate}
              min={startDate}
              onChange={e => setEndDate(e.target.value)}
            />
          </>
        )}
        
        <Label t={t}>Se falhar</Label>
        <Pills
          options={[
            { v: FAIL_RULES.NONE, l: "Registra e segue" },
            { v: FAIL_RULES.RESTART, l: "Reinicia Dia 1" },
          ]}
          value={failRule}
          onChange={setFailRule}
          gradient={palette.gradient}
          t={t}
        />
        
        <Label t={t}>Hábitos</Label>
        {habits.map((h, i) => (
          <div key={h.id} style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input
              style={{ ...inputStyle(t), flex: 1, marginBottom: 0 }}
              placeholder={`Hábito ${i + 1}`}
              value={h.name}
              onChange={e => editHabit(h.id, e.target.value)}
            />
            {habits.length > 1 && (
              <button onClick={() => removeHabit(h.id)} style={{
                background: t.surface2, border: "none", color: t.textMuted,
                borderRadius: 10, width: 44, cursor: "pointer", fontSize: 14,
              }}>✕</button>
            )}
          </div>
        ))}
        <button onClick={addHabit} style={{
          background: t.surface2, border: `1px dashed ${t.borderStrong}`,
          color: t.textMuted, padding: "11px 16px", borderRadius: 12,
          width: "100%", cursor: "pointer", fontSize: 13, fontWeight: 500,
          marginBottom: 24, fontFamily: "inherit",
        }}>+ adicionar hábito</button>
        
        <Label t={t}>Observações <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 400, color: t.textDim }}>(opcional)</span></Label>
        <textarea
          style={{
            ...inputStyle(t),
            minHeight: 80, resize: "vertical",
            fontFamily: "inherit", lineHeight: 1.5,
          }}
          placeholder="Ex: motivação, regras pessoais, lembretes..."
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />
        
        <button onClick={save} style={{
          width: "100%", padding: "16px 20px", borderRadius: 14, border: "none",
          background: palette.gradient, color: "#fff",
          fontSize: 15, fontWeight: 700, cursor: "pointer",
          fontFamily: "inherit",
          boxShadow: `0 8px 24px -8px ${palette.solid}88`,
        }}>{editing ? "Salvar alterações" : "Criar tracto"}</button>
      </div>
    </div>
  );
}

const inputStyle = (t) => ({
  width: "100%",
  background: t.surface,
  border: `1px solid ${t.border}`,
  borderRadius: 12,
  padding: "13px 16px",
  color: t.text,
  fontSize: 15,
  marginBottom: 18,
  outline: "none",
  boxSizing: "border-box",
  fontFamily: "inherit",
  transition: "border 0.18s",
});

/* ═══════════════════════════════════════════════════════════════════════════
   GROUP MODAL
═══════════════════════════════════════════════════════════════════════════ */
function GroupModal({ userName, trackers, onClose, t }) {
  const [tab, setTab] = useState("create");
  const [groupName, setGroupName] = useState("");
  const [trackerId, setTrackerId] = useState(trackers[0]?.id || "");
  const [joinCode, setJoinCode] = useState("");
  const [joinNick, setJoinNick] = useState(userName);
  const [created, setCreated] = useState(null);
  const [joinResult, setJoinResult] = useState(null);
  const [err, setErr] = useState("");
  
  const createGroup = async () => {
    if (!groupName.trim()) return setErr("Dê um nome ao grupo.");
    if (!trackerId) return setErr("Selecione um tracto base.");
    const tracker = trackers.find(x => x.id === trackerId);
    if (!tracker) return;
    const c = genCode();
    const group = {
      id: genId(), code: c, name: groupName, createdBy: userName,
      tracker: { ...tracker },
      members: [{ id: genId(), name: userName, checks: tracker.checks || {}, retro: tracker.retro || {}, joinedAt: today() }],
      reactions: {}, comments: [], createdAt: today(),
    };
    await db.setGroup(c, group);
    await db.addMyGroupCode(c);
    setCreated(group);
    setErr("");
  };
  
  const joinGroup = async () => {
    if (!joinCode.trim()) return setErr("Digite o código.");
    const c = joinCode.trim().toUpperCase();
    const group = await db.getGroup(c);
    if (!group) return setErr("Grupo não encontrado.");
    if (group.members.find(m => m.name.toLowerCase() === joinNick.toLowerCase()))
      return setErr("Esse nome já está no grupo.");
    group.members.push({ id: genId(), name: joinNick, checks: {}, retro: {}, joinedAt: today() });
    await db.setGroup(c, group);
    await db.addMyGroupCode(c);
    setJoinResult(group);
    setErr("");
  };
  
  const shareLink = c => {
    const url = `${window.location.href.split("?")[0]}?group=${c}`;
    navigator.clipboard?.writeText(url).then(() => alert("Link copiado.")).catch(() => alert(url));
  };
  
  return (
    <div style={{
      position: "fixed", inset: 0,
      background: t.bg === "#000000" ? "rgba(0,0,0,0.85)" : "rgba(0,0,0,0.4)",
      backdropFilter: "blur(8px)",
      display: "flex", alignItems: "flex-end", justifyContent: "center",
      zIndex: 1000,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
    }}>
      <div style={{
        background: t.bg2, borderRadius: "24px 24px 0 0",
        padding: "8px 24px 32px", width: "100%", maxWidth: 520,
        maxHeight: "94vh", overflowY: "auto",
        border: `1px solid ${t.border}`, borderBottom: "none",
        animation: "slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
      }}>
        <div style={{ width: 40, height: 4, background: t.surface3, borderRadius: 2, margin: "8px auto 20px" }} />
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <span style={{ fontWeight: 800, fontSize: 22, color: t.text, letterSpacing: "-0.02em" }}>Grupos</span>
          <button onClick={onClose} style={{
            background: t.surface2, border: "none", color: t.textMuted,
            borderRadius: 10, width: 34, height: 34, cursor: "pointer", fontSize: 16,
          }}>✕</button>
        </div>
        
        {/* Status sync */}
        <div style={{
          background: db.isOnline() ? `${THEMES.dark.success}10` : t.surface,
          border: `1px solid ${db.isOnline() ? `${THEMES.dark.success}33` : t.border}`,
          borderRadius: 12, padding: "12px 14px", marginBottom: 20,
          display: "flex", gap: 10, alignItems: "flex-start",
        }}>
          <span style={{ fontSize: 16 }}>{db.isOnline() ? "✓" : "ℹ️"}</span>
          <div style={{ fontSize: 12, color: t.textMuted, lineHeight: 1.5 }}>
            {db.isOnline()
              ? "Grupos sincronizam em tempo real entre dispositivos."
              : "Grupos hoje são salvos só neste dispositivo. Configure Supabase para sincronizar entre dispositivos."}
          </div>
        </div>
        
        <div style={{ display: "flex", gap: 4, marginBottom: 24, background: t.surface, borderRadius: 12, padding: 4 }}>
          {[{ k: "create", l: "Criar" }, { k: "join", l: "Entrar com código" }].map(x => (
            <button key={x.k} onClick={() => setTab(x.k)} style={{
              flex: 1, background: tab === x.k ? t.surface3 : "transparent", border: "none",
              color: tab === x.k ? t.text : t.textMuted, fontWeight: tab === x.k ? 700 : 500,
              fontSize: 13, padding: "9px 0", cursor: "pointer", borderRadius: 8,
              fontFamily: "inherit", transition: "all 0.18s",
            }}>{x.l}</button>
          ))}
        </div>
        
        {tab === "create" && !created && (
          <>
            <Label t={t}>Nome do grupo</Label>
            <input style={inputStyle(t)} placeholder="Ex: Desafio com a galera"
              value={groupName} onChange={e => setGroupName(e.target.value)} />
            <Label t={t}>Tracto base</Label>
            <select style={{ ...inputStyle(t) }} value={trackerId} onChange={e => setTrackerId(e.target.value)}>
              {trackers.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            {err && <div style={{ color: t.danger, fontSize: 13, marginBottom: 12 }}>{err}</div>}
            <button onClick={createGroup} style={{
              ...primaryBtn(t), width: "100%",
            }}>Criar grupo</button>
          </>
        )}
        
        {created && (
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>🎉</div>
            <div style={{ fontWeight: 800, fontSize: 20, color: t.text, marginBottom: 4 }}>Grupo criado</div>
            <div style={{ color: t.textMuted, fontSize: 14, marginBottom: 16 }}>{created.name}</div>
            <div style={{
              background: t.surface, border: `1px solid ${t.borderStrong}`,
              borderRadius: 14, padding: "16px 24px", fontSize: 22, fontWeight: 800,
              letterSpacing: "0.2em", color: t.accent, display: "inline-block", marginBottom: 16,
            }}>{created.code}</div>
            <div style={{ color: t.textMuted, fontSize: 12, marginBottom: 18 }}>
              Compartilhe este código com seus amigos
            </div>
            <button onClick={() => shareLink(created.code)} style={{
              ...secondaryBtn(t), width: "100%",
            }}>📋 Copiar link de convite</button>
          </div>
        )}
        
        {tab === "join" && !joinResult && (
          <>
            <Label t={t}>Seu nome no grupo</Label>
            <input style={inputStyle(t)} value={joinNick} onChange={e => setJoinNick(e.target.value)} />
            <Label t={t}>Código</Label>
            <input style={{ ...inputStyle(t), letterSpacing: "0.2em", textTransform: "uppercase", fontWeight: 600 }}
              placeholder="TRACTO-XXXX" value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())} />
            {err && <div style={{ color: t.danger, fontSize: 13, marginBottom: 12 }}>{err}</div>}
            <button onClick={joinGroup} style={{ ...primaryBtn(t), width: "100%" }}>Entrar no grupo</button>
          </>
        )}
        
        {joinResult && (
          <div style={{ textAlign: "center", padding: "16px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>✅</div>
            <div style={{ fontWeight: 800, fontSize: 20, color: t.text, marginBottom: 4 }}>Você entrou</div>
            <div style={{ color: t.textMuted, fontSize: 14 }}>
              Bem-vindo a <strong style={{ color: t.text }}>{joinResult.name}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const primaryBtn = (t) => ({
  padding: "15px 20px", borderRadius: 14, border: "none",
  background: "linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)",
  color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer",
  fontFamily: "inherit", boxShadow: "0 8px 24px -8px #EC489966",
});

const secondaryBtn = (t) => ({
  padding: "13px 20px", borderRadius: 12, border: `1px solid ${t.border}`,
  background: t.surface, color: t.text, fontSize: 14, fontWeight: 600, cursor: "pointer",
  fontFamily: "inherit",
});

/* ═══════════════════════════════════════════════════════════════════════════
   GROUP VIEW
═══════════════════════════════════════════════════════════════════════════ */
function GroupView({ code, userName, onBack, t }) {
  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState("");
  
  const load = useCallback(async () => {
    const g = await db.getGroup(code);
    setGroup(g);
    setLoading(false);
    if (g) await db.addMyGroupCode(code);
  }, [code]);
  
  useEffect(() => {
    load();
    const iv = setInterval(load, 3000);
    return () => clearInterval(iv);
  }, [load]);
  
  const me = group?.members?.find(m => m.name.toLowerCase() === userName.toLowerCase());
  const palette = group ? getPalette(group.tracker.colorId) : PALETTE[0];
  const isAdmin = group?.createdBy?.toLowerCase() === userName.toLowerCase();
  
  const toggleCheck = async (habitId) => {
    if (!me || !group) return;
    const td = today();
    const updated = JSON.parse(JSON.stringify(group));
    const member = updated.members.find(m => m.id === me.id);
    if (!member.checks[td]) member.checks[td] = {};
    member.checks[td][habitId] = !member.checks[td][habitId];
    await db.setGroup(code, updated);
    setGroup(updated);
  };
  
  const sendComment = async () => {
    if (!comment.trim() || !group) return;
    const updated = JSON.parse(JSON.stringify(group));
    updated.comments = [...(updated.comments || []), {
      id: genId(), author: userName, text: comment.trim(), date: today(), ts: Date.now(),
    }];
    await db.setGroup(code, updated);
    setGroup(updated);
    setComment("");
  };
  
  const leaveGroup = async () => {
    if (!me || !group) return;
    if (isAdmin) {
      alert("Você é o admin deste grupo. Para sair, exclua o grupo ou peça pra outra pessoa criar um novo.");
      return;
    }
    if (!confirm(`Sair do grupo "${group.name}"?\n\nSeu histórico permanece visível pros outros membros, mas você não verá mais este grupo.`)) return;
    const updated = JSON.parse(JSON.stringify(group));
    updated.members = updated.members.filter(m => m.id !== me.id);
    await db.setGroup(code, updated);
    await db.removeMyGroupCode(code);
    onBack();
  };
  
  const deleteGroupAction = async () => {
    if (!isAdmin || !group) return;
    if (!confirm(`Excluir o grupo "${group.name}" permanentemente?\n\nEsta ação não pode ser desfeita. Todos os membros perderão acesso aos dados do grupo.`)) return;
    if (!confirm("Tem certeza absoluta? Última chance de cancelar.")) return;
    await db.deleteGroup(code);
    await db.removeMyGroupCode(code);
    onBack();
  };
  
  if (loading) return (
    <div style={{ ...centerStyle, background: t.bg, color: t.text }}>
      <div style={{ width: 28, height: 28, border: `3px solid ${t.surface3}`,
        borderTop: `3px solid ${t.accent}`, borderRadius: "50%",
        animation: "spin 0.8s linear infinite" }} />
    </div>
  );
  
  if (!group) return (
    <div style={{ ...centerStyle, background: t.bg, color: t.text, padding: 24, textAlign: "center" }}>
      <div style={{ fontSize: 36, marginBottom: 12 }}>🚪</div>
      <p style={{ color: t.text, marginBottom: 6, fontSize: 17, fontWeight: 700 }}>Grupo não disponível</p>
      <p style={{ color: t.textMuted, marginBottom: 24, fontSize: 14, maxWidth: 320 }}>
        O grupo pode ter sido excluído pelo admin ou o código está incorreto.
      </p>
      <button onClick={async () => { await db.removeMyGroupCode(code); onBack(); }} style={secondaryBtn(t)}>
        ← Voltar
      </button>
    </div>
  );
  
  const tracker = group.tracker;
  const dayIdx = getDayIndex(tracker);
  
  // Ranking (semente da feature de competição)
  const rankedMembers = [...group.members].map(m => {
    const total = Object.values(m.checks || {}).reduce((acc, day) =>
      acc + Object.values(day).filter(Boolean).length, 0);
    return { ...m, totalChecks: total };
  }).sort((a, b) => b.totalChecks - a.totalChecks);
  
  return (
    <div style={{
      minHeight: "100vh", background: t.bg, color: t.text,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
      paddingBottom: 80,
    }}>
      {/* Header */}
      <div style={{
        padding: "calc(env(safe-area-inset-top) + 12px) 20px 16px",
        display: "flex", justifyContent: "space-between",
        alignItems: "center", position: "sticky", top: 0,
        background: `${t.bg}EE`, backdropFilter: "blur(20px)", zIndex: 10,
        borderBottom: `1px solid ${t.border}`,
      }}>
        <button onClick={onBack} style={iconBtn(t)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke={t.text} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: "-0.01em" }}>{group.name}</div>
          <div style={{ fontSize: 11, color: t.textMuted }}>
            {group.members.length} {group.members.length > 1 ? "membros" : "membro"} · {group.code}
          </div>
        </div>
        <button onClick={() => {
          const url = `${window.location.href.split("?")[0]}?group=${code}`;
          navigator.clipboard?.writeText(url).then(() => alert("Link copiado."));
        }} style={iconBtn(t)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7M16 6l-4-4-4 4M12 2v13" stroke={t.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      
      <div style={{ padding: "20px 16px", maxWidth: 640, margin: "0 auto" }}>
        {/* Tracker info card */}
        <div style={{
          background: palette.gradient, borderRadius: 20, padding: "20px 22px",
          marginBottom: 20, color: "#fff",
          boxShadow: `0 12px 32px -12px ${palette.solid}66`,
        }}>
          <div style={{ fontSize: 13, opacity: 0.85, fontWeight: 500, marginBottom: 4, letterSpacing: "0.04em", textTransform: "uppercase" }}>
            Tracto coletivo
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 6 }}>
            {tracker.name}
          </div>
          {dayIdx !== null && (
            <div style={{ fontSize: 13, opacity: 0.9 }}>
              Dia {dayIdx + 1}{tracker.totalDays ? ` de ${tracker.totalDays}` : ""}
            </div>
          )}
        </div>
        
        {/* Leaderboard preview (semente da competição) */}
        <div style={{
          background: t.surface, borderRadius: 18, padding: 16,
          marginBottom: 16, border: `1px solid ${t.border}`,
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 12 }}>
            🏆 Ranking
          </div>
          {rankedMembers.map((m, i) => (
            <div key={m.id} style={{
              display: "flex", alignItems: "center", gap: 12, padding: "10px 0",
              borderBottom: i < rankedMembers.length - 1 ? `1px solid ${t.border}` : "none",
            }}>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                background: i === 0 ? "linear-gradient(135deg, #FBBF24, #F59E0B)" :
                            i === 1 ? "linear-gradient(135deg, #E5E7EB, #9CA3AF)" :
                            i === 2 ? "linear-gradient(135deg, #FCA5A5, #B45309)" : t.surface3,
                color: i < 3 ? "#fff" : t.textMuted,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 800,
              }}>{i + 1}</div>
              <div style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>
                {m.name}
                {m.name.toLowerCase() === userName.toLowerCase() && (
                  <span style={{ color: t.accent, fontSize: 11, marginLeft: 6, fontWeight: 500 }}>· você</span>
                )}
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: t.text }}>{m.totalChecks}</div>
            </div>
          ))}
        </div>
        
        {/* Members today */}
        {group.members.map(member => {
          const isMe = member.name.toLowerCase() === userName.toLowerCase();
          const td = today();
          const doneToday = tracker.habits.filter(h => member.checks[td]?.[h.id]).length;
          const pct = tracker.habits.length ? Math.round(doneToday / tracker.habits.length * 100) : 0;
          
          return (
            <div key={member.id} style={{
              background: t.surface, borderRadius: 18, padding: 18,
              marginBottom: 12, border: `1px solid ${t.border}`,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    {member.name}
                    {isMe && <span style={{ color: t.accent, fontSize: 12, marginLeft: 6, fontWeight: 500 }}>· você</span>}
                    {member.name.toLowerCase() === group.createdBy?.toLowerCase() && (
                      <span style={{
                        marginLeft: 6, fontSize: 10, fontWeight: 700,
                        padding: "2px 6px", borderRadius: 5,
                        background: `${t.accent}22`, color: t.accent,
                        letterSpacing: "0.04em", textTransform: "uppercase",
                      }}>admin</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: t.textMuted, marginTop: 1 }}>
                    Hoje: {doneToday}/{tracker.habits.length}
                  </div>
                </div>
                <Ring pct={pct} size={48} stroke={5} gradient={palette.gradient} t={t} />
              </div>
              
              <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                {tracker.habits.map(h => {
                  const checked = member.checks[td]?.[h.id] || false;
                  return (
                    <div key={h.id} onClick={() => isMe && toggleCheck(h.id)} style={{
                      display: "flex", alignItems: "center", gap: 12,
                      cursor: isMe ? "pointer" : "default",
                    }}>
                      <Checkbox
                        checked={checked}
                        onChange={() => isMe && toggleCheck(h.id)}
                        gradient={palette.gradient}
                        t={t}
                        size={22}
                      />
                      <span style={{
                        fontSize: 14, color: checked ? t.text : t.textMuted,
                        textDecoration: checked ? "line-through" : "none",
                        textDecorationColor: t.textDim,
                      }}>{h.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        
        {/* Comments */}
        <div style={{
          background: t.surface, borderRadius: 18, padding: 18,
          marginTop: 20, border: `1px solid ${t.border}`,
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 14 }}>
            Comentários
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
            {(group.comments || []).length === 0 && (
              <div style={{ color: t.textDim, fontSize: 13 }}>Seja o primeiro a comentar.</div>
            )}
            {(group.comments || []).sort((a, b) => a.ts - b.ts).map(c => (
              <div key={c.id} style={{ background: t.surface2, borderRadius: 12, padding: "10px 14px" }}>
                <div style={{ fontSize: 12, color: t.accent, fontWeight: 700, marginBottom: 3 }}>{c.author}</div>
                <div style={{ fontSize: 14, color: t.text }}>{c.text}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input style={{ ...inputStyle(t), flex: 1, marginBottom: 0 }} placeholder="Diga algo..."
              value={comment} onChange={e => setComment(e.target.value)}
              onKeyDown={e => e.key === "Enter" && sendComment()} />
            <button onClick={sendComment} style={{
              padding: "0 18px", borderRadius: 12, border: "none",
              background: palette.gradient, color: "#fff",
              fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            }}>→</button>
          </div>
        </div>
        
        {/* Zona de perigo — sair / excluir */}
        <div style={{
          marginTop: 32, padding: "20px 0 8px",
          borderTop: `1px solid ${t.border}`,
        }}>
          <div style={{
            fontSize: 11, fontWeight: 600, color: t.textDim,
            letterSpacing: "0.06em", textTransform: "uppercase",
            marginBottom: 12, textAlign: "center",
          }}>
            {isAdmin ? "Você é o admin deste grupo" : "Membro desde " + (me?.joinedAt ? fmtNice(me.joinedAt) : "")}
          </div>
          
          {isAdmin ? (
            <button onClick={deleteGroupAction} style={{
              width: "100%", padding: "13px 20px", borderRadius: 12,
              background: "transparent",
              color: t.danger,
              border: `1px solid ${t.danger}44`,
              fontSize: 14, fontWeight: 600, cursor: "pointer",
              fontFamily: "inherit", transition: "all 0.18s",
            }}>
              Excluir grupo permanentemente
            </button>
          ) : (
            <button onClick={leaveGroup} style={{
              width: "100%", padding: "13px 20px", borderRadius: 12,
              background: "transparent",
              color: t.danger,
              border: `1px solid ${t.danger}44`,
              fontSize: 14, fontWeight: 600, cursor: "pointer",
              fontFamily: "inherit", transition: "all 0.18s",
            }}>
              Sair do grupo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const iconBtn = (t) => ({
  background: t.surface, border: `1px solid ${t.border}`,
  borderRadius: 12, width: 38, height: 38,
  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
});

const centerStyle = {
  minHeight: "100vh", display: "flex", flexDirection: "column",
  alignItems: "center", justifyContent: "center", gap: 16,
};

/* ═══════════════════════════════════════════════════════════════════════════
   TRACKER DETAIL — com marcação retroativa
═══════════════════════════════════════════════════════════════════════════ */
function TrackerDetail({ tracker, onUpdate, onBack, onEdit, t }) {
  const td = today();
  const dayIdx = getDayIndex(tracker);
  const palette = getPalette(tracker.colorId);
  
  const toggle = (dateStr, habitId) => {
    if (!canEditDate(dateStr)) return;
    const checks = JSON.parse(JSON.stringify(tracker.checks || {}));
    const retro = { ...(tracker.retro || {}) };
    if (!checks[dateStr]) checks[dateStr] = {};
    checks[dateStr][habitId] = !checks[dateStr][habitId];
    if (dateStr !== td && checks[dateStr][habitId]) retro[dateStr] = true;
    onUpdate({ ...tracker, checks, retro });
  };
  
  const markFullDay = (dateStr) => {
    if (!canEditDate(dateStr)) return;
    const checks = JSON.parse(JSON.stringify(tracker.checks || {}));
    const retro = { ...(tracker.retro || {}) };
    checks[dateStr] = checks[dateStr] || {};
    const allChecked = tracker.habits.every(h => checks[dateStr][h.id]);
    tracker.habits.forEach(h => { checks[dateStr][h.id] = !allChecked; });
    if (dateStr !== td && !allChecked) retro[dateStr] = true;
    onUpdate({ ...tracker, checks, retro });
  };
  
  const restart = () => {
    if (!confirm("Reiniciar do Dia 1?")) return;
    const newStart = today();
    onUpdate({
      ...tracker, currentStart: newStart, checks: {}, retro: {},
      restarts: (tracker.restarts || 0) + 1,
      endDate: tracker.periodType === PERIOD_TYPES.FIXED
        ? addDays(newStart, tracker.totalDays - 1) : tracker.endDate,
    });
  };
  
  const start = tracker.currentStart || tracker.startDate;
  const total = tracker.periodType === PERIOD_TYPES.CONTINUOUS
    ? Math.max(dayIdx !== null ? dayIdx + 14 : 30, 30)
    : tracker.totalDays;
  
  const days = Array.from({ length: total }, (_, i) => {
    const d = addDays(start, i);
    return { dateStr: d, dayNum: i + 1, isToday: d === td, isPast: d < td, isFuture: d > td };
  });
  
  const todayDone = dayIdx !== null && tracker.habits.every(h => tracker.checks[td]?.[h.id]);
  const todayDoneCount = tracker.habits.filter(h => tracker.checks[td]?.[h.id]).length;
  const todayPct = tracker.habits.length ? Math.round(todayDoneCount / tracker.habits.length * 100) : 0;
  
  // Dias retroativos abertos (últimos RETRO_WINDOW dias com algo faltando)
  const openRetroDays = [];
  for (let i = 1; i <= RETRO_WINDOW && (dayIdx === null || dayIdx - i >= 0); i++) {
    const d = addDays(td, -i);
    const checks = tracker.checks[d] || {};
    const done = tracker.habits.filter(h => checks[h.id]).length;
    if (done < tracker.habits.length) openRetroDays.push({ dateStr: d, done });
  }
  
  return (
    <div style={{
      minHeight: "100vh", background: t.bg, color: t.text,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
      paddingBottom: 80,
    }}>
      {/* Header */}
      <div style={{
        padding: "calc(env(safe-area-inset-top) + 12px) 20px 16px",
        display: "flex", justifyContent: "space-between",
        alignItems: "center", position: "sticky", top: 0,
        background: `${t.bg}EE`, backdropFilter: "blur(20px)", zIndex: 10,
      }}>
        <button onClick={onBack} style={iconBtn(t)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke={t.text} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button onClick={onEdit} style={iconBtn(t)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M12 20h9M16.5 3.5a2.121 2.121 0 113 3L7 19l-4 1 1-4L16.5 3.5z" stroke={t.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      
      <div style={{ padding: "0 16px", maxWidth: 700, margin: "0 auto" }}>
        {/* Hero card */}
        <div style={{
          background: palette.gradient, borderRadius: 24, padding: "24px 24px 28px",
          color: "#fff", marginBottom: 20, position: "relative", overflow: "hidden",
          boxShadow: `0 16px 40px -16px ${palette.solid}88`,
        }}>
          <div style={{
            position: "absolute", top: -40, right: -40, width: 180, height: 180,
            borderRadius: "50%", background: "rgba(255,255,255,0.12)",
          }} />
          <div style={{
            position: "absolute", bottom: -30, left: -30, width: 120, height: 120,
            borderRadius: "50%", background: "rgba(255,255,255,0.08)",
          }} />
          <div style={{ position: "relative" }}>
            <div style={{ fontSize: 12, opacity: 0.85, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 6 }}>
              Tracto ativo
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 14, lineHeight: 1.1 }}>
              {tracker.name}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <Ring pct={todayPct} size={64} stroke={6}
                gradient="linear-gradient(135deg, #FFFFFF, #FFFFFF)" t={{ ...t, surface3: "rgba(255,255,255,0.25)" }}
                label={`${todayPct}`} />
              <div>
                <div style={{ fontSize: 13, opacity: 0.9 }}>
                  {dayIdx !== null ? `Dia ${dayIdx + 1}` : "Aguardando"}
                  {tracker.totalDays && ` de ${tracker.totalDays}`}
                </div>
                <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2 }}>
                  {tracker.periodType !== PERIOD_TYPES.CONTINUOUS && `${fmtNice(tracker.startDate)} → ${fmtNice(tracker.endDate)}`}
                  {tracker.failRule === FAIL_RULES.RESTART && tracker.restarts > 0 && ` · ${tracker.restarts} reinícios`}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Observações */}
        {tracker.notes && (
          <div style={{
            background: t.surface, borderRadius: 20, padding: "16px 20px",
            marginBottom: 16, border: `1px solid ${t.border}`,
            borderLeft: `3px solid ${palette.solid}`,
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8 }}>
              Observações
            </div>
            <div style={{ fontSize: 14, color: t.text, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>
              {tracker.notes}
            </div>
          </div>
        )}
        
        {/* Today */}
        {dayIdx !== null && (
          <div style={{
            background: t.surface, borderRadius: 20, padding: 20,
            marginBottom: 16, border: `1px solid ${t.border}`,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Hoje · {fmtNice(td)}
              </div>
              <button onClick={() => markFullDay(td)} style={{
                background: t.surface2, border: `1px solid ${t.border}`,
                color: t.textMuted, padding: "5px 11px", borderRadius: 999,
                fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
              }}>{todayDone ? "Desmarcar dia" : "Marcar tudo"}</button>
            </div>
            
            {tracker.habits.map(h => {
              const checked = tracker.checks[td]?.[h.id] || false;
              return (
                <div key={h.id} onClick={() => toggle(td, h.id)} style={{
                  display: "flex", alignItems: "center", gap: 14, padding: "10px 0",
                  cursor: "pointer", borderBottom: `1px solid ${t.border}`,
                }}>
                  <Checkbox checked={checked} onChange={() => toggle(td, h.id)}
                    gradient={palette.gradient} t={t} size={26} />
                  <span style={{
                    fontSize: 15, color: checked ? t.text : t.textMuted,
                    textDecoration: checked ? "line-through" : "none",
                    textDecorationColor: t.textDim, fontWeight: 500,
                  }}>{h.name}</span>
                </div>
              );
            })}
            
            {todayDone && (
              <div style={{
                marginTop: 14, padding: "10px 14px", background: `${palette.solid}15`,
                borderRadius: 10, fontSize: 13, color: palette.solid, fontWeight: 600,
                textAlign: "center",
              }}>✨ Dia completo</div>
            )}
            
            {tracker.failRule === FAIL_RULES.RESTART && !todayDone && dayIdx > 0 && (
              <button onClick={restart} style={{
                marginTop: 12, padding: "10px 16px", borderRadius: 10,
                background: `${t.danger}15`, color: t.danger,
                border: `1px solid ${t.danger}33`, fontSize: 13, fontWeight: 600,
                cursor: "pointer", width: "100%", fontFamily: "inherit",
              }}>⚠️ Falhei hoje — reiniciar</button>
            )}
          </div>
        )}
        
        {/* Marcação retroativa */}
        {openRetroDays.length > 0 && (
          <div style={{
            background: t.surface, borderRadius: 20, padding: 20,
            marginBottom: 16, border: `1px solid ${t.border}`,
          }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>
              Esqueceu de marcar?
            </div>
            <div style={{ fontSize: 12, color: t.textDim, marginBottom: 14 }}>
              Você pode marcar até {RETRO_WINDOW} dias para trás.
            </div>
            
            {openRetroDays.map(d => {
              const allDone = tracker.habits.every(h => tracker.checks[d.dateStr]?.[h.id]);
              return (
                <div key={d.dateStr} style={{
                  display: "flex", alignItems: "center", gap: 12,
                  padding: "10px 0", borderBottom: `1px solid ${t.border}`,
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: t.text }}>{fmtNice(d.dateStr)}</div>
                    <div style={{ fontSize: 12, color: t.textMuted, marginTop: 1 }}>
                      {d.done}/{tracker.habits.length} marcados
                    </div>
                  </div>
                  <button onClick={() => markFullDay(d.dateStr)} style={{
                    padding: "8px 14px", borderRadius: 999, border: "none",
                    background: allDone ? t.surface2 : palette.gradient,
                    color: allDone ? t.textMuted : "#fff",
                    fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                  }}>{allDone ? "Desmarcar" : "Marcar tudo"}</button>
                </div>
              );
            })}
          </div>
        )}
        
        {/* Histórico (grid) */}
        <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 12, marginTop: 8 }}>
          Histórico
        </div>
        <div style={{
          background: t.surface, borderRadius: 20, padding: 16,
          border: `1px solid ${t.border}`, overflowX: "auto",
        }}>
          <table style={{ borderCollapse: "separate", borderSpacing: 4 }}>
            <thead>
              <tr>
                <th style={{ minWidth: 100, padding: 0 }} />
                {days.map(d => (
                  <th key={d.dateStr} style={{
                    width: 28, minWidth: 28, fontSize: 10, fontWeight: 700,
                    color: d.isToday ? palette.solid : t.textDim,
                    textAlign: "center", padding: "2px 0",
                  }}>{d.dayNum}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tracker.habits.map(h => (
                <tr key={h.id}>
                  <td style={{
                    fontSize: 12, color: t.textMuted, paddingRight: 10,
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                    maxWidth: 100, fontWeight: 500,
                  }}>{h.name}</td>
                  {days.map(d => {
                    const checked = tracker.checks[d.dateStr]?.[h.id] || false;
                    const isRetro = checked && tracker.retro?.[d.dateStr];
                    const editable = canEditDate(d.dateStr);
                    return (
                      <td key={d.dateStr}
                        onClick={() => editable && toggle(d.dateStr, h.id)}
                        style={{
                          width: 28, height: 28, borderRadius: 7, position: "relative",
                          background: checked ? palette.gradient : (d.isToday ? `${palette.solid}15` : t.surface2),
                          cursor: editable ? "pointer" : "default",
                          opacity: d.isFuture ? 0.3 : (editable || checked ? 1 : 0.5),
                          border: d.isToday ? `1.5px solid ${palette.solid}` : `1px solid ${t.border}`,
                          textAlign: "center", verticalAlign: "middle", fontSize: 12,
                          color: checked ? "#fff" : "transparent", fontWeight: 800,
                          userSelect: "none", transition: "all 0.15s",
                        }}>
                        {checked ? "✓" : ""}
                        {isRetro && (
                          <span style={{
                            position: "absolute", top: 1, right: 1,
                            width: 6, height: 6, borderRadius: "50%",
                            background: t.bg, border: `1px solid ${palette.solid}`,
                          }} />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div style={{ fontSize: 11, color: t.textDim, marginTop: 10, display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: palette.solid }} />
            no dia
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: t.bg, border: `1px solid ${palette.solid}` }} />
            retroativo
          </span>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   HOME
═══════════════════════════════════════════════════════════════════════════ */
function Home({ userName, trackers, setTrackers, onOpenTracker, t, mode, toggleTheme }) {
  const [showSetup, setShowSetup] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [viewGroup, setViewGroup] = useState(null);
  const [myGroups, setMyGroups] = useState([]);
  
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("group");
    if (p) setViewGroup(p.toUpperCase());
  }, []);
  
  useEffect(() => {
    (async () => {
      const codes = await db.getMyGroupCodes();
      const groups = await Promise.all(codes.map(c => db.getGroup(c)));
      // Filtra grupos que existem e onde o usuário ainda é membro
      setMyGroups(groups
        .map((g, i) => g ? g : null)
        .filter(Boolean)
        .filter(g => g.members?.some(m => m.name.toLowerCase() === userName.toLowerCase()))
      );
    })();
  }, [userName, showGroup, viewGroup]);
  
  const saveTracker = tr => {
    setTrackers(prev => {
      const ex = prev.find(x => x.id === tr.id);
      return ex ? prev.map(x => x.id === tr.id ? tr : x) : [...prev, tr];
    });
    setShowSetup(false);
  };
  
  const deleteTracker = id => {
    if (confirm("Excluir este tracto?")) setTrackers(prev => prev.filter(tr => tr.id !== id));
  };
  
  if (viewGroup) return (
    <GroupView code={viewGroup} userName={userName} t={t}
      onBack={() => { setViewGroup(null); window.history.replaceState({}, "", window.location.pathname); }} />
  );
  
  return (
    <div style={{
      minHeight: "100vh", background: t.bg, color: t.text,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
      paddingBottom: 80,
    }}>
      {showSetup && <SetupModal onSave={saveTracker} onCancel={() => setShowSetup(false)} t={t} />}
      {showGroup && <GroupModal userName={userName} trackers={trackers} onClose={() => setShowGroup(false)} t={t} />}
      
      {/* Header */}
      <div style={{
        padding: "calc(env(safe-area-inset-top) + 20px) 20px 20px",
        display: "flex", justifyContent: "space-between", alignItems: "flex-start"
      }}>
        <div>
          <div style={{
            fontSize: 32, fontWeight: 900, letterSpacing: "-0.04em",
            background: "linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>tracto</div>
          <div style={{ fontSize: 13, color: t.textMuted, marginTop: 2, fontWeight: 500 }}>
            Olá, {userName}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <ThemeToggle mode={mode} toggle={toggleTheme} t={t} />
          <button onClick={() => setShowGroup(true)} style={iconBtn(t)} title="Grupos">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" stroke={t.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button onClick={() => setShowSetup(true)} style={{
            ...iconBtn(t),
            background: "linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)",
            border: "none",
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      
      <div style={{ padding: "0 16px", maxWidth: 700, margin: "0 auto" }}>
        {/* Quick join */}
        <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
          <input
            style={{
              ...inputStyle(t), flex: 1, marginBottom: 0, fontSize: 13,
              letterSpacing: "0.15em", textTransform: "uppercase", fontWeight: 600,
            }}
            placeholder="TRACTO-XXXX"
            value={joinCode}
            onChange={e => setJoinCode(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && joinCode.trim() && setViewGroup(joinCode.trim())}
          />
          {joinCode.trim() && (
            <button onClick={() => setViewGroup(joinCode.trim())} style={{
              padding: "0 18px", borderRadius: 12, border: "none",
              background: "linear-gradient(135deg, #F59E0B 0%, #EC4899 100%)",
              color: "#fff", fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
              boxShadow: "0 8px 24px -8px #EC489966",
            }}>→</button>
          )}
        </div>
        
        {/* My groups */}
        {myGroups.length > 0 && (
          <>
            <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
              Meus grupos
            </div>
            {myGroups.map(g => {
              const gp = getPalette(g.tracker.colorId);
              return (
                <div key={g.id} onClick={() => setViewGroup(g.code)} style={{
                  background: t.surface, borderRadius: 16, padding: "14px 16px",
                  marginBottom: 10, cursor: "pointer", border: `1px solid ${t.border}`,
                  display: "flex", alignItems: "center", gap: 14,
                  transition: "transform 0.15s",
                }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 12,
                    background: gp.gradient, flexShrink: 0,
                  }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{g.name}</div>
                    <div style={{ fontSize: 12, color: t.textMuted, marginTop: 1 }}>
                      {g.members.length} membros · {g.code}
                    </div>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M9 18l6-6-6-6" stroke={t.textDim} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              );
            })}
          </>
        )}
        
        {/* Trackers */}
        <div style={{
          fontSize: 11, fontWeight: 600, color: t.textMuted,
          letterSpacing: "0.08em", textTransform: "uppercase",
          marginBottom: 10, marginTop: myGroups.length > 0 ? 24 : 0,
        }}>
          Meus tractos
        </div>
        
        {trackers.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px" }}>
            <div style={{
              width: 72, height: 72, borderRadius: 20, margin: "0 auto 20px",
              background: t.surface, border: `1px solid ${t.border}`,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                <path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" stroke={t.textMuted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div style={{ color: t.text, fontSize: 17, fontWeight: 700, marginBottom: 4 }}>Nenhum tracto ainda</div>
            <div style={{ color: t.textMuted, fontSize: 14, marginBottom: 24 }}>Crie seu primeiro compromisso</div>
            <button onClick={() => setShowSetup(true)} style={primaryBtn(t)}>+ Criar tracto</button>
          </div>
        ) : (
          trackers.map(tr => {
            const dIdx = getDayIndex(tr);
            const td = today();
            const doneToday = tr.habits.filter(h => tr.checks[td]?.[h.id]).length;
            const todayPct = tr.habits.length ? Math.round(doneToday / tr.habits.length * 100) : 0;
            const trackerPalette = getPalette(tr.colorId);
            const periodPct = tr.periodType !== PERIOD_TYPES.CONTINUOUS && tr.totalDays
              ? Math.round(((dIdx || 0) + 1) / tr.totalDays * 100) : null;
            
            return (
              <div key={tr.id} onClick={() => onOpenTracker(tr)} style={{
                background: t.surface, borderRadius: 20, padding: 18,
                marginBottom: 14, cursor: "pointer", border: `1px solid ${t.border}`,
                position: "relative", overflow: "hidden",
              }}>
                {/* color bar */}
                <div style={{
                  position: "absolute", top: 0, left: 0, right: 0, height: 3,
                  background: trackerPalette.gradient,
                }} />
                
                <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
                  <Ring pct={todayPct} size={56} stroke={6} gradient={trackerPalette.gradient} t={t} />
                  
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em", marginBottom: 2 }}>{tr.name}</div>
                        <div style={{ fontSize: 12, color: t.textMuted }}>
                          {dIdx !== null ? `Dia ${dIdx + 1}${tr.totalDays ? ` de ${tr.totalDays}` : ""}` : "Aguardando"}
                          <span style={{ color: t.textDim, margin: "0 6px" }}>·</span>
                          {doneToday}/{tr.habits.length} hoje
                        </div>
                      </div>
                      <button onClick={e => { e.stopPropagation(); deleteTracker(tr.id); }} style={{
                        background: "transparent", border: "none", color: t.textDim,
                        cursor: "pointer", fontSize: 14, padding: 4,
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                          <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                    
                    {periodPct !== null && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{
                          background: t.surface2, borderRadius: 6, height: 4, overflow: "hidden",
                        }}>
                          <div style={{
                            height: "100%", background: trackerPalette.gradient,
                            width: `${periodPct}%`, transition: "width 0.4s",
                          }} />
                        </div>
                        <div style={{ fontSize: 10, color: t.textDim, marginTop: 4, textAlign: "right" }}>
                          {periodPct}% do período
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   ROOT
═══════════════════════════════════════════════════════════════════════════ */
export default function App() {
  const [userName, setUserName] = useState("");
  const [trackers, setTrackersState] = useState([]);
  const [openTracker, setOpenTracker] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [bootstrapped, setBootstrapped] = useState(false);
  
  const { t, mode, toggle: toggleTheme } = useTheme(userName);
  
  // Bootstrap user
  useEffect(() => {
    (async () => {
      const u = await db.get("user");
      if (u) {
        setUserName(u);
        const trs = await db.getTrackers(u);
        setTrackersState(trs);
      }
      setBootstrapped(true);
    })();
  }, []);
  
  // Persist trackers
  const setTrackers = useCallback((updater) => {
    setTrackersState(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (userName) db.setTrackers(userName, next);
      return next;
    });
  }, [userName]);
  
  // Keep openTracker in sync
  useEffect(() => {
    if (openTracker) {
      const fresh = trackers.find(tr => tr.id === openTracker.id);
      if (fresh && fresh !== openTracker) setOpenTracker(fresh);
    }
  }, [trackers]);
  
  const onEnter = async (n) => {
    setUserName(n);
    await db.set("user", n);
    const trs = await db.getTrackers(n);
    setTrackersState(trs);
  };
  
  const updateTracker = updated => {
    setTrackers(prev => prev.map(tr => tr.id === updated.id ? updated : tr));
    setOpenTracker(updated);
  };
  
  if (!bootstrapped) return (
    <div style={{ ...centerStyle, background: t.bg, color: t.text }}>
      <div style={{
        width: 28, height: 28,
        border: `3px solid ${t.surface3}`, borderTop: `3px solid ${t.accent}`,
        borderRadius: "50%", animation: "spin 0.8s linear infinite",
      }} />
    </div>
  );
  
  if (!userName) return <Splash onEnter={onEnter} t={t} />;
  
  if (openTracker) {
    return (
      <>
        {showEdit && (
          <SetupModal editing={openTracker} t={t}
            onSave={tr => { updateTracker(tr); setShowEdit(false); }}
            onCancel={() => setShowEdit(false)} />
        )}
        <TrackerDetail tracker={openTracker} t={t}
          onUpdate={updateTracker}
          onBack={() => setOpenTracker(null)}
          onEdit={() => setShowEdit(true)} />
      </>
    );
  }
  
  return (
    <Home userName={userName} trackers={trackers} setTrackers={setTrackers}
      onOpenTracker={tr => { setOpenTracker(tr); setShowEdit(false); }}
      t={t} mode={mode} toggleTheme={toggleTheme} />
  );
}

/* Inject keyframes */
if (typeof document !== "undefined" && !document.getElementById("pacto-keyframes")) {
  const st = document.createElement("style");
  st.id = "pacto-keyframes";
  st.textContent = `
    @keyframes spin { to { transform: rotate(360deg) } }
    @keyframes slideUp { from { transform: translateY(100%) } to { transform: translateY(0) } }
    * { -webkit-tap-highlight-color: transparent; }
    body { margin: 0 }
  `;
  document.head.appendChild(st);
}
