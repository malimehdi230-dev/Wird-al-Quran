import type { CSSProperties, ReactNode } from "react";
import type { MilestoneCardData, MilestoneTier } from "@/lib/milestones";

export const MILESTONE_CANVAS_W = 540;
export const MILESTONE_CANVAS_H = 960;

const SERIF = "'Instrument Serif', Georgia, serif";
const SANS = "'Plus Jakarta Sans', system-ui, sans-serif";
const ARABIC = "'Amiri', Georgia, serif";

function Frame({
  bg,
  color,
  readerName,
  demo,
  children,
}: {
  bg: string;
  color: string;
  readerName: string;
  demo: boolean;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        width: MILESTONE_CANVAS_W,
        height: MILESTONE_CANVAS_H,
        background: bg,
        color,
        position: "relative",
        overflow: "hidden",
        boxSizing: "border-box",
        fontFamily: SANS,
      }}
    >
      {children}
      {(readerName || demo) && (
        <div dir="auto" style={{
          position: "absolute", bottom: 34, left: 64, right: 64,
          textAlign: "center", fontFamily: SANS, fontWeight: 600, fontSize: 18,
          lineHeight: "22px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        }}>
          {[demo ? "Demo preview" : "", readerName].filter(Boolean).join(" · ")}
        </div>
      )}
    </div>
  );
}

const kicker = (color: string, extra?: CSSProperties): CSSProperties => ({
  fontSize: 11,
  letterSpacing: "0.26em",
  textTransform: "uppercase",
  color,
  ...extra,
});

/* ───────────── TIER 1 · DAILY WIRD · Quiet Paper & Pine ───────────── */
function DailyCard({ d }: { d: MilestoneCardData }) {
  const pine = "#0E3F32";
  const tick = (transform: string) => (
    <g transform={transform}>
      <path d="M0 22 V0 H22" fill="none" stroke={pine} strokeWidth="1.25" />
      <path d="M8 8 L13 3 L18 8 L13 13 Z" fill="none" stroke={pine} strokeWidth="0.9" transform="translate(0,0)" />
    </g>
  );
  return (
    <Frame bg="#F9F7F2" color="#181A18" readerName={d.readerName} demo={d.demo}>
      <svg width={540} height={960} style={{ position: "absolute", inset: 0 }}>
        <rect x="26" y="26" width="488" height="908" fill="none" stroke={pine} strokeWidth="1" />
        {tick("translate(38,38)")}
        {tick("translate(502,38) scale(-1,1)")}
        {tick("translate(38,922) scale(1,-1)")}
        {tick("translate(502,922) scale(-1,-1)")}
      </svg>

      <div
        style={{
          position: "absolute",
          inset: "84px 64px 80px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <span style={kicker("rgba(24,26,24,0.6)")}>{d.hijriDate}</span>
        <div style={{ width: 40, height: 1, background: pine, marginTop: 18, opacity: 0.5 }} />

        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", alignItems: "center" }}>
          {/* Emerald check seal */}
          <svg width="112" height="112" viewBox="0 0 112 112">
            <circle cx="56" cy="56" r="52" fill="none" stroke={pine} strokeWidth="1" />
            <circle cx="56" cy="56" r="46" fill="none" stroke={pine} strokeWidth="0.75" strokeDasharray="2 4" />
            <circle cx="56" cy="56" r="38" fill={pine} />
            {d.dailyCompleted && (
              <path d="M40 57 L51 68 L73 45" fill="none" stroke="#F9F7F2" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>

          <span style={kicker("#B5853E", { marginTop: 34 })}>Tier I · Daily Wird</span>
          <h2
            style={{
              fontFamily: SERIF,
              fontWeight: 400,
              fontSize: 62,
              lineHeight: 1.05,
              margin: "16px 0 0",
              color: pine,
            }}
          >
            {d.dailyCompleted ? `Day ${d.dayNumber} · Daily Wird` : "Today's Wird"}
          </h2>
          <p style={{ margin: "18px 0 0", fontSize: 15, color: "rgba(24,26,24,0.64)" }}>
            {d.dailyProgress}
          </p>
        </div>

        <p
          style={{
            marginTop: "auto",
            fontFamily: SERIF,
            fontSize: 22,
            lineHeight: 1.4,
            color: "rgba(24,26,24,0.78)",
            maxWidth: 360,
          }}
        >
          “The most beloved deeds to Allah are the most consistent, even if small.”
        </p>
        <div style={{ width: 40, height: 1, background: pine, margin: "26px 0", opacity: 0.5 }} />
        <span style={kicker(pine, { letterSpacing: "0.2em" })}>
          Small &amp; consistent · Wird al-Quran
        </span>
      </div>
    </Frame>
  );
}

/* ───────────── TIER 2 · WEEKLY STREAK · Emerald & Brass ───────────── */
function WeeklyCard({ d }: { d: MilestoneCardData }) {
  const brass = "#C6923A";
  const ivory = "#F9F7F2";
  const metrics = [
    { v: String(d.weekCompleted), l: "Goal days" },
    { v: d.weekUnits === null ? "—" : String(d.weekUnits), l: `${d.unitsLabel} logged` },
    { v: d.weekKeptPercent === null ? "—" : `${d.weekKeptPercent}%`, l: "Goals kept" },
  ];
  return (
    <Frame bg="#0E3F32" color={ivory} readerName={d.readerName} demo={d.demo}>
      <svg width={540} height={960} style={{ position: "absolute", inset: 0, opacity: 0.05 }}>
        <defs>
          <pattern id="t2-lattice" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M0 0 L48 48 M48 0 L0 48 M24 0 L48 24 L24 48 L0 24 Z" fill="none" stroke={ivory} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="540" height="960" fill="url(#t2-lattice)" />
      </svg>

      <div
        style={{
          position: "absolute",
          inset: "64px 48px 60px",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid rgba(249,247,242,0.16)", paddingBottom: 18 }}>
          <span style={kicker("rgba(249,247,242,0.72)")}>Last 7 days</span>
          <span style={kicker("#D6AE68", { letterSpacing: "0.14em" })}>{d.hijriDate}</span>
        </div>

        <span style={kicker("#D6AE68", { marginTop: 70 })}>Tier II · Weekly Streak</span>
        <h2 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 76, lineHeight: 0.98, margin: "18px 0 0" }}>
          {d.weekCompleted >= 7 ? (
            <>
              Seven days,
              <br />
              <span style={{ fontStyle: "italic", color: "#D6AE68" }}>unbroken.</span>
            </>
          ) : (
            <>
              Your weekly
              <br />
              <span style={{ fontStyle: "italic", color: "#D6AE68" }}>rhythm.</span>
            </>
          )}
        </h2>

        {/* 7-day rhythm bar */}
        <div style={{ marginTop: 64 }}>
          <div style={{ display: "flex", gap: 10 }}>
            {d.weekDays.map((day, i) => (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: "100%",
                    height: 92,
                    borderRadius: 999,
                    background: day.lit
                      ? "linear-gradient(180deg, #E2BC72 0%, #C6923A 100%)"
                      : "rgba(249,247,242,0.08)",
                    border: day.lit ? "1px solid rgba(255,230,170,0.45)" : day.paused ? "1px dashed rgba(255,230,170,0.55)" : "1px solid rgba(249,247,242,0.14)",
                    boxShadow: day.lit ? "0 0 22px rgba(198,146,58,0.28)" : "none",
                  }}
                />
                <span style={{ fontSize: 11, letterSpacing: "0.14em", color: "rgba(249,247,242,0.6)" }}>
                  {day.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Wrapped metrics */}
          <div data-testid="weekly-card-metrics" style={{ marginTop: 56, display: "flex", borderTop: `1px solid ${brass}`, borderBottom: `1px solid ${brass}` }}>
          {metrics.map((m, i) => (
            <div
              key={m.l}
              style={{
                flex: 1,
                padding: "24px 0",
                textAlign: "center",
                borderLeft: i === 0 ? "none" : `1px solid ${brass}`,
              }}
            >
              <div style={{ fontFamily: SERIF, fontSize: 52, lineHeight: 1 }}>{m.v}</div>
              <div style={kicker("rgba(249,247,242,0.64)", { marginTop: 10, letterSpacing: "0.2em" })}>{m.l}</div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontFamily: SERIF, fontSize: 24 }}>Wird al-Quran</span>
          <span style={kicker("rgba(249,247,242,0.6)", { fontSize: 10, letterSpacing: "0.16em" })}>
            Current goal · {d.commitmentLabel}
          </span>
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── TIER 3 · MONTHLY ISTIQAMAH · Obsidian & Gold ───────────── */
function MonthlyCard({ d }: { d: MilestoneCardData }) {
  const gold = "#D4AF37";
  const completedDays = d.monthDots.filter(Boolean).length;
  const cx = 270;
  const cy = 420;
  const r = 180;
  const dots = d.monthDots.map((lit, i) => {
    const a = Math.PI + (i / 29) * Math.PI; // left → right across the top
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), lit };
  });
  return (
    <Frame bg="#0B100E" color="#EFE6CF" readerName={d.readerName} demo={d.demo}>
      <svg width={540} height={960} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="t3-glow">
            <stop offset="0%" stopColor="#FFE7A3" stopOpacity="0.9" />
            <stop offset="45%" stopColor={gold} stopOpacity="0.35" />
            <stop offset="100%" stopColor={gold} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="t3-halo" cx="50%" cy="44%" r="50%">
            <stop offset="0%" stopColor={gold} stopOpacity="0.10" />
            <stop offset="100%" stopColor={gold} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="540" height="960" fill="url(#t3-halo)" />
        <rect x="20" y="20" width="500" height="920" fill="none" stroke={gold} strokeWidth="1" />
        <rect x="30" y="30" width="480" height="900" fill="none" stroke={gold} strokeWidth="0.6" opacity="0.7" />
        {/* faint arc guide */}
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={gold} strokeWidth="0.5" opacity="0.25" />
        {dots.map((p, i) => (
          <g key={i}>
            {p.lit && <circle cx={p.x} cy={p.y} r="13" fill="url(#t3-glow)" />}
            <circle
              cx={p.x}
              cy={p.y}
              r={p.lit ? 4 : 3}
              fill={p.lit ? "#F6DC8E" : "none"}
              stroke={p.lit ? "none" : gold}
              strokeWidth="0.75"
              opacity={p.lit ? 1 : 0.45}
            />
          </g>
        ))}
        {/* crescent at the arc's heart */}
        <path
          d={`M ${cx + 6} ${cy - 70} a 34 34 0 1 0 0 68 a 40 40 0 0 1 0 -68 Z`}
          fill={gold}
          opacity="0.9"
        />
      </svg>

      <div style={{ position: "absolute", top: 78, left: 0, right: 0, textAlign: "center" }}>
        <span style={kicker("rgba(239,230,207,0.62)")}>Tier III · Monthly Istiqamah</span>
      </div>

      <div
        style={{
          position: "absolute",
          top: 470,
          left: 56,
          right: 56,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <h2
          style={{
            fontFamily: SERIF,
            fontWeight: 400,
            fontSize: 64,
            lineHeight: 1.02,
            margin: 0,
            color: gold,
            textShadow: "0 1px 0 rgba(0,0,0,0.7), 0 -1px 0 rgba(255,236,170,0.22)",
          }}
        >
          {completedDays === 30 ? (
            <>
              30 Days of
              <br />
              Istiqamah
            </>
          ) : (
            <>
              Istiqamah
              <br />
              <span style={{ fontSize: 43 }}>
                {completedDays} of 30 days
              </span>
            </>
          )}
        </h2>
        <p style={{ margin: "22px 0 0", fontSize: 15, lineHeight: 1.6, color: "rgba(239,230,207,0.7)", maxWidth: 360 }}>
          Daily reading goals met in the last 30 days.
        </p>

        {/* Hijri month stamp */}
        <div
          style={{
            marginTop: 40,
            border: `1px solid ${gold}`,
            outline: `1px solid rgba(212,175,55,0.35)`,
            outlineOffset: 4,
            padding: "10px 22px",
            fontSize: 12,
            letterSpacing: "0.22em",
            textTransform: "uppercase",
            color: gold,
          }}
        >
          {d.hijriMonthStamp}
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 66, left: 0, right: 0, textAlign: "center" }}>
        <div style={{ fontFamily: SERIF, fontSize: 24, color: "#EFE6CF" }}>Wird al-Quran</div>
        <div style={kicker("rgba(239,230,207,0.5)", { fontSize: 10, marginTop: 6, letterSpacing: "0.2em" })}>
          Steadfast · Istiqamah
        </div>
      </div>
    </Frame>
  );
}

/* ───────────── TIER 4 · JUZ COMPLETE · Royal Teal Medallion ───────────── */
function JuzCard({ d }: { d: MilestoneCardData }) {
  const c = 270;
  const sq = 118;
  const completed = d.completedParas.includes(d.juzNumber);
  return (
    <Frame bg="#072720" color="#F3EBD7" readerName={d.readerName} demo={d.demo}>
      <svg width={540} height={960} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="t4-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F1D58A" />
            <stop offset="50%" stopColor="#C9A04A" />
            <stop offset="100%" stopColor="#8E6A26" />
          </linearGradient>
          <radialGradient id="t4-glow" cx="50%" cy="40%" r="45%">
            <stop offset="0%" stopColor="#1C5A4A" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#072720" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="540" height="960" fill="url(#t4-glow)" />
        <rect x="24" y="24" width="492" height="912" fill="none" stroke="url(#t4-gold)" strokeWidth="0.8" opacity="0.6" />

        {/* Rub el Hizb medallion */}
        <g transform={`translate(${c}, 380)`}>
          <circle r="172" fill="none" stroke="url(#t4-gold)" strokeWidth="0.75" opacity="0.5" />
          {Array.from({ length: 48 }, (_, i) => {
            const a = (i / 48) * Math.PI * 2;
            return <circle key={i} cx={Math.cos(a) * 160} cy={Math.sin(a) * 160} r="1.6" fill="#D9B866" opacity="0.7" />;
          })}
          <rect x={-sq} y={-sq} width={sq * 2} height={sq * 2} fill="#0A3229" stroke="url(#t4-gold)" strokeWidth="2.5" />
          <rect
            x={-sq}
            y={-sq}
            width={sq * 2}
            height={sq * 2}
            fill="#0A3229"
            stroke="url(#t4-gold)"
            strokeWidth="2.5"
            transform="rotate(45)"
          />
          <rect x={-sq + 10} y={-sq + 10} width={(sq - 10) * 2} height={(sq - 10) * 2} fill="none" stroke="url(#t4-gold)" strokeWidth="0.8" opacity="0.7" />
          <rect
            x={-sq + 10}
            y={-sq + 10}
            width={(sq - 10) * 2}
            height={(sq - 10) * 2}
            fill="none"
            stroke="url(#t4-gold)"
            strokeWidth="0.8"
            opacity="0.7"
            transform="rotate(45)"
          />
          <circle r="92" fill="#072720" stroke="url(#t4-gold)" strokeWidth="1.5" />
          <circle r="84" fill="none" stroke="url(#t4-gold)" strokeWidth="0.6" opacity="0.6" />
        </g>
      </svg>

      <div style={{ position: "absolute", top: 70, left: 0, right: 0, textAlign: "center" }}>
        <span style={kicker("rgba(243,235,215,0.62)")}>
          {completed
            ? "Tier IV · Para Complete"
            : "Tier IV · Para Progress"}
        </span>
      </div>

      {/* Juz numeral inside the medallion */}
      <div
        style={{
          position: "absolute",
          top: 380 - 70,
          left: 0,
          right: 0,
          height: 140,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={kicker("#D9B866", { fontSize: 10, letterSpacing: "0.3em" })}>Juz</span>
        <span style={{ fontFamily: SERIF, fontSize: 84, lineHeight: 1, color: "#F1D58A" }}>{d.juzNumber}</span>
      </div>

      <div style={{ position: "absolute", top: 590, left: 48, right: 48, textAlign: "center" }}>
        <h2 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 54, lineHeight: 1.05, margin: 0 }}>
          {completed
            ? `Para ${d.juzNumber} complete`
            : `Para ${d.juzNumber} in progress`}
        </h2>
        <p style={{ margin: "12px 0 0", fontFamily: SERIF, fontStyle: "italic", fontSize: 26, color: "#D9B866" }}>
          {d.juzName}
        </p>
      </div>

      {/* 30-segment Khatam bar */}
      <div style={{ position: "absolute", left: 52, right: 52, bottom: 128 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
          <span style={kicker("rgba(243,235,215,0.6)", { fontSize: 10 })}>Khatam Journey</span>
          <span style={kicker("#D9B866", { fontSize: 10, letterSpacing: "0.16em" })}>
            {d.completedParas.length} / 30 Paras
          </span>
        </div>
        <div style={{ display: "flex", gap: 3 }}>
          {Array.from({ length: 30 }, (_, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: 10,
                borderRadius: 2,
                background:
                  d.completedParas.includes(i + 1)
                    ? "linear-gradient(180deg, #F1D58A, #B88A34)"
                    : "rgba(243,235,215,0.10)",
              }}
            />
          ))}
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 58, left: 0, right: 0, textAlign: "center" }}>
        <span style={{ fontFamily: SERIF, fontSize: 22 }}>Wird al-Quran</span>
        <span style={kicker("rgba(243,235,215,0.5)", { fontSize: 10, marginLeft: 12, letterSpacing: "0.18em" })}>
          {d.hijriDate}
        </span>
      </div>
    </Frame>
  );
}

/* ───────────── TIER 5 · KHATAM AL-QURAN · Tazhib Edition ───────────── */
function CornerFiligree({ transform }: { transform: string }) {
  return (
    <g transform={transform} fill="none" stroke="url(#t5-gold)" strokeWidth="1.1">
      <path d="M10 10 C44 10 58 24 58 58 C24 58 10 44 10 10 Z" />
      <path d="M18 18 C38 20 48 30 50 50" strokeWidth="0.7" />
      <path d="M10 76 C26 76 34 64 30 52" />
      <path d="M76 10 C76 26 64 34 52 30" />
      <path d="M10 104 C18 98 18 88 10 84" strokeWidth="0.8" />
      <path d="M104 10 C98 18 88 18 84 10" strokeWidth="0.8" />
      <circle cx="66" cy="66" r="3.2" fill="url(#t5-gold)" stroke="none" />
      <path d="M0 120 V0 H120" strokeWidth="0.8" />
    </g>
  );
}

function KhatamCard({ d }: { d: MilestoneCardData }) {
  const ring = 190;
  const segR = 82;
  const completed = d.completedParas.length;
  return (
    <Frame bg="linear-gradient(180deg, #071A15 0%, #040B09 100%)" color="#F3EAD2" readerName={d.readerName} demo={d.demo}>
      {/* soft radial gold light */}
      <div
        style={{
          position: "absolute",
          left: 70,
          right: 70,
          top: 150,
          height: 320,
          background: "radial-gradient(ellipse at center, rgba(229,193,88,0.22) 0%, rgba(229,193,88,0.06) 45%, rgba(229,193,88,0) 70%)",
        }}
      />
      <svg width={540} height={960} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="t5-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E5C158" />
            <stop offset="45%" stopColor="#F4DC92" />
            <stop offset="100%" stopColor="#9C7228" />
          </linearGradient>
        </defs>
        {/* outer frame */}
        <rect x="22" y="22" width="496" height="916" fill="none" stroke="url(#t5-gold)" strokeWidth="1.2" />
        <rect x="30" y="30" width="480" height="900" fill="none" stroke="url(#t5-gold)" strokeWidth="0.5" opacity="0.6" />
        <CornerFiligree transform="translate(30,30)" />
        <CornerFiligree transform="translate(510,30) scale(-1,1)" />
        <CornerFiligree transform="translate(30,930) scale(1,-1)" />
        <CornerFiligree transform="translate(510,930) scale(-1,-1)" />

        {/* architectural arch */}
        <path
          d="M72 892 V330 C72 226 168 160 270 104 C372 160 468 226 468 330 V892 Z"
          fill="none"
          stroke="url(#t5-gold)"
          strokeWidth="1.6"
        />
        <path
          d="M84 892 V334 C84 236 176 172 270 118 C364 172 456 236 456 334 V892"
          fill="none"
          stroke="url(#t5-gold)"
          strokeWidth="0.6"
          opacity="0.7"
        />
        {/* finial */}
        <path d="M270 70 L280 86 L270 102 L260 86 Z" fill="url(#t5-gold)" />
        <circle cx="270" cy="62" r="3" fill="url(#t5-gold)" />
        {/* arch spandrel dots */}
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={110 + i * 40} cy="892" r="1.8" fill="url(#t5-gold)" opacity="0.8" />
        ))}
        <line x1="72" y1="880" x2="468" y2="880" stroke="url(#t5-gold)" strokeWidth="0.6" opacity="0.6" />

        {/* Each illuminated segment represents a completed Para. */}
        <g transform={`translate(270, ${540})`}>
          {Array.from({ length: 30 }, (_, i) => {
            const gap = 0.035;
            const a0 = (i / 30) * Math.PI * 2 - Math.PI / 2 + gap;
            const a1 = ((i + 1) / 30) * Math.PI * 2 - Math.PI / 2 - gap;
            const x0 = Math.cos(a0) * segR;
            const y0 = Math.sin(a0) * segR;
            const x1 = Math.cos(a1) * segR;
            const y1 = Math.sin(a1) * segR;
            return (
              <path
                key={i}
                d={`M ${x0} ${y0} A ${segR} ${segR} 0 0 1 ${x1} ${y1}`}
                fill="none"
                stroke={
                  d.completedParas.includes(i + 1)
                    ? "url(#t5-gold)"
                    : "rgba(243,234,210,0.12)"
                }
                strokeWidth="7"
              />
            );
          })}
          <circle r={segR + 12} fill="none" stroke="url(#t5-gold)" strokeWidth="0.6" opacity="0.6" />
          <circle r={segR - 12} fill="none" stroke="url(#t5-gold)" strokeWidth="0.6" opacity="0.6" />
        </g>
      </svg>

      <div style={{ position: "absolute", top: 156, left: 96, right: 96, textAlign: "center" }}>
        <span style={kicker("#E5C158", { fontSize: 10, letterSpacing: "0.32em" })}>
          Tier V · Tazhib Edition
        </span>
        <p
          dir="rtl"
          lang="ar"
          translate="no"
          style={{
            fontFamily: ARABIC,
            fontSize: 46,
            lineHeight: 1.7,
            margin: "20px 0 0",
            color: "#F1D27A",
            textShadow: "0 0 24px rgba(229,193,88,0.35)",
          }}
        >
          خَتْمُ القُرْآنِ الكَرِيم
        </p>
        <h2 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 40, lineHeight: 1.08, margin: "8px 0 0", color: "#F3EAD2" }}>
          {completed === 30
            ? "Khatam al-Quran Complete"
            : "Khatam al-Quran"}
        </h2>
      </div>

      <div
        style={{
          position: "absolute",
          top: 540 - ring / 2,
          left: 270 - ring / 2,
          width: ring,
          height: ring,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={{ fontFamily: SERIF, fontSize: 50, lineHeight: 1, color: "#F4DC92" }}>
          {completed}/30
        </span>
        <span style={kicker("rgba(243,234,210,0.6)", { fontSize: 9, marginTop: 4, letterSpacing: "0.24em" })}>Paras</span>
      </div>

      <div style={{ position: "absolute", top: 672, left: 104, right: 104, textAlign: "center" }}>
        <p style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 24, lineHeight: 1.35, margin: 0, color: "#F3EAD2" }}>
          “O Allah, make the Quran the spring of my heart.”
        </p>
        <div style={{ width: 36, height: 1, background: "#C9A04A", margin: "22px auto" }} />
        <span style={kicker("#E5C158", { fontSize: 10, letterSpacing: "0.2em" })}>
          {completed === 30 ? "Completed" : "In progress"} · {d.hijriDate}
        </span>
        <div style={{ fontFamily: SERIF, fontSize: 22, marginTop: 30, color: "#F3EAD2" }}>Wird al-Quran</div>
      </div>
    </Frame>
  );
}

export function MilestoneCardCanvas({
  tier,
  data,
}: {
  tier: MilestoneTier;
  data: MilestoneCardData;
}) {
  if (tier === "daily") return <DailyCard d={data} />;
  if (tier === "weekly") return <WeeklyCard d={data} />;
  if (tier === "monthly") return <MonthlyCard d={data} />;
  if (tier === "juz") return <JuzCard d={data} />;
  return <KhatamCard d={data} />;
}

/** Scaled, static preview of a milestone card (for galleries / thumbnails). */
export function MilestoneCardThumb({
  tier,
  data,
  width,
}: {
  tier: MilestoneTier;
  data: MilestoneCardData;
  width: number;
}) {
  const scale = width / MILESTONE_CANVAS_W;
  return (
    <div style={{ width, height: MILESTONE_CANVAS_H * scale, overflow: "hidden" }}>
      <div
        style={{
          width: MILESTONE_CANVAS_W,
          height: MILESTONE_CANVAS_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <MilestoneCardCanvas tier={tier} data={data} />
      </div>
    </div>
  );
}
