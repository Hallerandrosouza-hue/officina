// Datas sempre no fuso de Brasília (o Brasil não tem horário de verão desde 2019).
export const TZ = "America/Sao_Paulo";
const OFFSET = "-03:00";

const fmtYmd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const fmtHm = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const fmtData = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const fmtDataCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" });
const fmtSemana = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "short" });
const fmtMesAno = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "long", year: "numeric" });

/** 'YYYY-MM-DD' no fuso de Brasília */
export function ymd(d: Date = new Date()) {
  return fmtYmd.format(d);
}
/** 'HH:mm' no fuso de Brasília */
export function hm(d: Date) {
  return fmtHm.format(d);
}
export function formatData(d?: Date | null) {
  return d ? fmtData.format(d) : "—";
}
export function formatDataCurta(d: Date) {
  return fmtDataCurta.format(d);
}
export function formatDataHora(d?: Date | null) {
  return d ? `${fmtData.format(d)} ${fmtHm.format(d)}` : "—";
}
export function diaSemanaCurto(d: Date) {
  return fmtSemana.format(d).replace(".", "");
}
export function mesAno(d: Date) {
  return fmtMesAno.format(d);
}

/** Cria uma Date a partir de data/hora de Brasília */
export function deBR(ymdStr: string, hmStr = "00:00") {
  return new Date(`${ymdStr}T${hmStr}:00${OFFSET}`);
}
export function ymdValido(s?: string | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(deBR(s).getTime());
}
export function inicioDia(ymdStr: string) {
  return deBR(ymdStr);
}
/** Início do dia seguinte (limite exclusivo) */
export function fimDia(ymdStr: string) {
  return deBR(somarDias(ymdStr, 1));
}
export function somarDias(ymdStr: string, n: number) {
  const d = deBR(ymdStr, "12:00");
  d.setUTCDate(d.getUTCDate() + n);
  return ymd(d);
}
export function somarMeses(ymdStr: string, n: number) {
  const [a, m, dia] = ymdStr.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + n, 1, 15));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0, 15)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  return ymd(alvo);
}
/** 0 = domingo */
export function diaDaSemana(ymdStr: string) {
  return deBR(ymdStr, "12:00").getUTCDay();
}
export function inicioSemana(ymdStr: string) {
  const dow = diaDaSemana(ymdStr);
  return somarDias(ymdStr, dow === 0 ? -6 : 1 - dow); // segunda-feira
}
export function inicioMes(ymdStr: string) {
  return ymdStr.slice(0, 7) + "-01";
}
export function paraInputDataHora(d: Date) {
  return `${ymd(d)}T${hm(d)}`;
}
export function deInputDataHora(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return null;
  const d = deBR(s.slice(0, 10), s.slice(11, 16));
  return isNaN(d.getTime()) ? null : d;
}
export function minutosParaHm(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
export function hmParaMinutos(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + (m || 0);
}
