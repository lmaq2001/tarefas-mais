// Contas do painel, dos relatórios e do alerta. São as mesmas regras da versão de computador.
import { AVISAR_ANTES, PESO_CONCLUSAO, PESO_NA_ORDEM, PESO_PRAZO, PRIORIDADES } from "./configuracoes.js";
import { diferenca, intervalo, limite, partes } from "./datas.js";

export const prioridade = (t) => (PRIORIDADES.some(([p]) => p === t.prioridade) ? t.prioridade : "media");
// Em qual lista e período a tarefa estava no fim daquele dia.
export const planoEm = (t, dia) => (t.historico || []).find((p) => p.ate > dia) || t;
// Cumprida dentro do combinado, sem ter estourado um prazo antes.
export const noPrazo = (t) => t.concluida_em <= limite(t) && (t.historico || []).every((p) => limite(p) >= p.ate);

/* Executadas: concluídas dentro do período, de qualquer lista (a tarefa da semana conta também no mês).
   Abertas: chegaram ao fim do período (ou a hoje) sem conclusão, mesmo que resolvidas depois.
   Seguem: em um período encerrado, as que ainda tinham prazo; não contam como falha.
   A semana não cobra as metas do mês, a não ser que o prazo delas caia nela. */
export function resumir(tarefas, visao, salto, hoje) {
  const [ini, fim] = intervalo(visao, salto, hoje), corte = fim < hoje ? fim : hoje;
  const feitas = tarefas.filter((t) => t.concluida_em && ini <= t.concluida_em && t.concluida_em <= fim);
  const abertas = [], seguem = [];
  for (const t of tarefas) {
    if (t.criada_em.slice(0, 10) > corte || (t.concluida_em && t.concluida_em <= corte) || (t.cancelada_em && t.cancelada_em <= corte)) continue;
    const plano = planoEm(t, corte);
    if (plano.periodo > fim) continue; // agendada para depois
    if (visao === "semana" && plano.lista === "mes" && !(plano.prazo && plano.prazo <= fim)) continue;
    (salto < 0 && limite(plano) > corte ? seguem : abertas).push(t);
  }
  const porPrioridade = {};
  for (const [p] of PRIORIDADES) {
    const f = feitas.filter((t) => prioridade(t) === p);
    porPrioridade[p] = { feitas: f.length, pontuais: f.filter(noPrazo).length, abertas: abertas.filter((t) => prioridade(t) === p).length };
  }
  const porDia = {};
  for (const t of feitas) porDia[t.concluida_em] = (porDia[t.concluida_em] || 0) + 1;
  return { ini, fim, corte, feitas, abertas, seguem, porDia, porPrioridade,
    atrasadas: abertas.filter((t) => limite(planoEm(t, corte)) < corte), pontuais: feitas.filter(noPrazo),
    canceladas: tarefas.filter((t) => t.cancelada_em && ini <= t.cancelada_em && t.cancelada_em <= fim) };
}

// Um resumo por mês; o salto permite abrir aquele mês no painel ou no relatório.
export function mesesDoAno(tarefas, ano, hoje) {
  const [a, mh] = partes(hoje);
  return Array.from({ length: 12 }, (_, i) => {
    const salto = (ano - a) * 12 + i + 1 - mh;
    return { mes: i + 1, salto, r: salto <= 0 ? resumir(tarefas, "mes", salto, hoje) : null };
  });
}

// Vencidas, com prazo chegando ou de prioridade alta, da mais urgente para a menos.
export function tarefasDoAlerta(tarefas, hoje) {
  const fila = [];
  for (const t of tarefas) {
    if (t.concluida_em || t.cancelada_em) continue;
    const p = prioridade(t), dias = diferenca(limite(t), hoje);
    if (dias < 0 || (dias <= AVISAR_ANTES[p] && (t.prazo || p === "alta"))) fila.push([Math.max(dias, -1) - PESO_NA_ORDEM[p], -PESO_NA_ORDEM[p], dias, t.id, t]);
  }
  fila.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3] - y[3]);
  return fila.map((x) => x[4]);
}

// Como na versão de computador: meio ponto vai para o número par, para o score nunca divergir entre as duas.
const arredondar = (x) => (x % 1 === 0.5 ? 2 * Math.round(x / 2) : Math.round(x));

export function calcularScore(r) {
  const total = r.feitas.length + r.abertas.length;
  const conclusao = total ? r.feitas.length / total : 0, prazo = r.feitas.length ? r.pontuais.length / r.feitas.length : 0;
  const score = arredondar(PESO_CONCLUSAO * conclusao + PESO_PRAZO * prazo);
  return { score, conclusao, prazo, faixa: score >= 85 ? "Excelente" : score >= 70 ? "Muito bom" : score >= 50 ? "Regular" : "Precisa de atenção" };
}
