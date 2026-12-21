import { useMemo } from "react";
import { STATUSES } from "../api.js";
import { jobInsights, wasSubmitted, hasResponse, validDate, localDateValue, shortDay } from "../job-insights.js";
import { modeLabel } from "./ApplicationsTab.jsx";
import { familyCopy } from "../family.js";

function weekStart(value) {
  const date = new Date(value); date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return localDateValue(date);
}
export default function StatsTab({ jobs, settings }) {
  const stats = useMemo(() => jobInsights(jobs), [jobs]);
  const weeks = useMemo(() => {
    const result = new Map();
    for (let i = 7; i >= 0; i--) { const date = new Date(); date.setDate(date.getDate() - i * 7); result.set(weekStart(date), 0); }
    for (const job of jobs) if (validDate(job.appliedAt)) { const key = weekStart(job.appliedAt); if (result.has(key)) result.set(key, result.get(key) + 1); }
    return [...result];
  }, [jobs]);
  const sources = [...new Set(jobs.map((j) => j.source || familyCopy("Sin fuente", "No source")))].map((source) => {
    const group = jobs.filter((j) => (j.source || familyCopy("Sin fuente", "No source")) === source);
    return { source, total: group.length, sent: group.filter(wasSubmitted).length, replies: group.filter((j) => wasSubmitted(j) && hasResponse(j)).length };
  }).sort((a, b) => b.total - a.total);
  const maxWeek = Math.max(...weeks.map(([, n]) => n), settings.weeklyGoal || 0, 1), sent = stats.submitted.length;
  const share = (n, of) => (of ? Math.round((n / of) * 100) + " %" : "");
  const bar = (n, of) => <span className="medida"><span className="h-prog h-neutro" style={{ "--v": of ? n / of : 0 }} />{n}</span>;
  const steps = [[familyCopy("Enviadas", "Sent"), sent], [familyCopy("Con respuesta", "Answered"), stats.responses.length], [familyCopy("Entrevista", "Interview"), stats.interviews.length], [familyCopy("Oferta", "Offer"), stats.offers.length]];
  const H = 130, W = 560, step = W / weeks.length;
  return <div className="flex-col lleno">
    <div className="h-herr"><h1 className="h-crece">{familyCopy("Resultados", "Results")}</h1></div>
    <div className="h-rueda cuerpo">
      <div className="resumen bloque">{steps.map(([label, n], k) => <div key={label}><b>{n}</b><span>{label}{k > 0 && sent > 0 ? `, ${share(n, sent)}` : ""}</span></div>)}</div>
      {stats.missingDates.length > 0 && <p className="bloque tenue">{familyCopy(`${stats.missingDates.length} enviadas no tienen fecha, y no salen en las semanas.`, `${stats.missingDates.length} sent ones have no date, and are not in the weeks.`)}</p>}
      <section className="bloque"><h2>{familyCopy("Enviadas por semana", "Sent per week")}</h2>
        <figure className="grafico"><svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label={weeks.map(([d, n]) => `${shortDay(d)}: ${n}`).join(", ")}>
          {settings.weeklyGoal > 0 && <><line className="raya meta" x1="0" x2={W} y1={H - (settings.weeklyGoal / maxWeek) * (H - 14)} y2={H - (settings.weeklyGoal / maxWeek) * (H - 14)} /><text x={W} textAnchor="end" y={H - (settings.weeklyGoal / maxWeek) * (H - 14) - 4}>{familyCopy("objetivo", "goal")} {settings.weeklyGoal}</text></>}
          <line className="raya" x1="0" x2={W} y1={H} y2={H} />
          {weeks.map(([d, n], k) => { const h = (n / maxWeek) * (H - 14); return <g key={d}><rect className={"barra" + (k === weeks.length - 1 ? " on" : "")} x={k * step + step * 0.2} width={step * 0.6} y={H - h} height={h}><title>{`${shortDay(d)}: ${n}`}</title></rect>{n > 0 && <text textAnchor="middle" x={k * step + step / 2} y={H - h - 4}>{n}</text>}<text textAnchor="middle" x={k * step + step / 2} y={H + 13}>{new Date(d + "T12:00:00").toLocaleDateString([], { day: "numeric", month: "numeric" })}</text></g>; })}
        </svg></figure></section>
      <div className="dos-tablas">
        <table className="h-tabla"><thead><tr><th>{familyCopy("Estado", "Status")}</th><th className="h-num">{familyCopy("Candidaturas", "Applications")}</th></tr></thead><tbody>{STATUSES.map((st) => <tr key={st.id}><td>{st.label}</td><td>{bar(jobs.filter((j) => j.status === st.id).length, jobs.length)}</td></tr>)}</tbody></table>
        <div><table className="h-tabla"><thead><tr><th>{familyCopy("Modalidad", "Work mode")}</th><th className="h-num">{familyCopy("Candidaturas", "Applications")}</th></tr></thead><tbody>{["remote", "hybrid", "onsite", "unknown"].map((mode) => <tr key={mode}><td>{modeLabel(mode)}</td><td>{bar(jobs.filter((j) => (j.workMode || "unknown") === mode).length, jobs.length)}</td></tr>)}</tbody></table>
        <table className="h-tabla"><thead><tr><th>{familyCopy("De dónde", "Source")}</th><th className="h-num">{familyCopy("Ofertas", "Offers")}</th><th className="h-num">{familyCopy("Enviadas", "Sent")}</th><th className="h-num">{familyCopy("Respuestas", "Answers")}</th></tr></thead><tbody>{sources.map((x) => <tr key={x.source}><td>{x.source}</td><td className="h-num">{x.total}</td><td className="h-num">{x.sent}</td><td className="h-num">{x.replies}</td></tr>)}</tbody></table></div>
      </div>
    </div>
  </div>;
}
