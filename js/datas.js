// Regras de datas. Toda data é um texto "2026-12-27"; as contas usam UTC para não sofrer com fuso e horário de verão.
import { DIAS, MESES, MESES_LONGOS, SEMANA_COMECA_NO_DOMINGO } from "./configuracoes.js";

const dois = (n) => String(n).padStart(2, "0");
export const montar = (a, m, d) => new Date(Date.UTC(a, m - 1, d)).toISOString().slice(0, 10);
export const partes = (iso) => iso.split("-").map(Number);
const ms = (iso) => { const [a, m, d] = partes(iso); return Date.UTC(a, m - 1, d); };
export const somar = (iso, dias) => new Date(ms(iso) + dias * 864e5).toISOString().slice(0, 10);
export const diferenca = (a, b) => Math.round((ms(a) - ms(b)) / 864e5);
export const diaDaSemana = (iso) => (new Date(ms(iso)).getUTCDay() + 6) % 7; // 0 = segunda
export const hojeLocal = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const agoraLocal = (d = new Date()) => `${hojeLocal(d)}T${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
export const dataValida = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(ms(v)) && montar(...partes(v)) === v;

export function inicioDoPeriodo(lista, dia) {
  if (lista === "dia") return dia;
  if (lista === "semana") return somar(dia, -(SEMANA_COMECA_NO_DOMINGO ? (diaDaSemana(dia) + 1) % 7 : diaDaSemana(dia)));
  return dia.slice(0, 8) + "01";
}
export function fimDoPeriodo(lista, periodo) {
  if (lista === "semana") return somar(periodo, 6);
  if (lista === "mes") { const [a, m] = partes(periodo); return montar(a, m + 1, 0); }
  return periodo;
}
export function intervalo(visao, salto, hoje) {
  const [a, m] = partes(hoje);
  if (visao === "ano") return [montar(a + salto, 1, 1), montar(a + salto, 12, 31)];
  if (visao === "semana") { const i = somar(inicioDoPeriodo("semana", hoje), 7 * salto); return [i, somar(i, 6)]; }
  return [montar(a, m + salto, 1), montar(a, m + salto + 1, 0)];
}
// Último dia para cumprir: o prazo final, se houver; senão, o fim do dia, da semana ou do mês.
export const limite = (plano) => plano.prazo || fimDoPeriodo(plano.lista, plano.periodo);

export const curta = (iso) => { const [, m, d] = partes(iso); return `${d} ${MESES[m - 1]}`; };
export const nomeDoDia = (iso) => DIAS[diaDaSemana(iso)];
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export function nomeDoPeriodo(visao, ini, fim) {
  const [a, m] = partes(ini);
  return visao === "semana" ? `${curta(ini)} a ${curta(fim)}` : visao === "ano" ? String(a) : `${MESES_LONGOS[m - 1]} de ${a}`;
}
export function legenda(lista, hoje) {
  const ini = inicioDoPeriodo(lista, hoje), [a, m] = partes(hoje);
  return lista === "dia" ? `${nomeDoDia(hoje)}, ${curta(hoje)}` : lista === "semana" ? `${curta(ini)} a ${curta(somar(ini, 6))}` : `${MESES[m - 1]} ${a}`;
}
export function diaFalado(iso, hoje) {
  const n = diferenca(iso, hoje);
  return n >= -1 && n <= 1 ? ["ontem", "hoje", "amanhã"][n + 1] : `${nomeDoDia(iso).slice(0, 3)}, ${curta(iso)}`;
}
export function falta(iso, hoje) {
  const n = diferenca(iso, hoje);
  return n < 0 ? `venceu há ${plural(-n, "dia", "dias")}` : n === 0 ? "vence hoje" : n === 1 ? "vence amanhã" : `faltam ${n} dias`;
}
export function origem(plano) {
  const [a, m] = partes(plano.periodo);
  return { dia: `de ${curta(plano.periodo)}`, semana: `da semana de ${curta(plano.periodo)}`, mes: `de ${MESES[m - 1]} ${a}` }[plano.lista];
}
