// Relatórios da semana, do mês e do ano, com o score de produtividade.
import { MESES_LONGOS, PERIODOS, PESO_CONCLUSAO, PESO_PRAZO, PRIORIDADES } from "./configuracoes.js";
import { calcularScore, mesesDoAno, planoEm, prioridade, resumir } from "./calculos.js";
import { curta, inicioDoPeriodo, intervalo, limite, nomeDoDia, nomeDoPeriodo, origem, partes, plural, somar } from "./datas.js";
import { anel, bt, etiqueta, h, medidor } from "./ui.js";
import { barraDePeriodo, numero } from "./tela_painel.js";
import { notas } from "./tela_listas.js";

// Virou a semana, o mês ou o ano e o relatório ainda não foi visto?
export const relatoriosNovos = ({ perfil, hoje }) => Object.keys(PERIODOS).filter((v) => {
  const r = resumir(perfil.tarefas, v, -1, hoje);
  return (r.feitas.length || r.abertas.length) && (perfil.dados.relatorios_vistos?.[v] || "") < r.ini;
});
export const marcarVisto = ({ perfil, hoje }, v) => perfil.opcao("relatorios_vistos", { ...perfil.dados.relatorios_vistos, [v]: intervalo(v, -1, hoje)[0] });

const bloco = (titulo, nota, acao, ...corpo) => h("section", { class: "cartao bloco" }, h("header", {}, h("h3", {}, titulo), nota != null && nota !== "" && h("span", { class: "suave pequeno" }, nota), acao), corpo);
const comBarra = (nome, n, maior, fim, onclick) => h(onclick ? "button" : "div", { class: "lin", type: onclick && "button", onclick }, h("span", { class: "suave" }, nome),
  h("span", { class: "valor" }, n > 0 && h("i", { style: { width: `${(n / maior) * 86}%` } }), h("b", {}, n)), h("span", {}, fim));

export function telaRelatorios(app) {
  const { perfil, hoje } = app, { visao, salto } = app.rel, T = perfil.tarefas, r = resumir(T, visao, salto, hoje), parcial = salto === 0, txt = PERIODOS[visao];
  const ir = (v, st) => { app.rel = { visao: v, salto: Math.min(0, st ?? -1) }; app.desenhar(); scrollTo(0, 0); };
  const total = r.feitas.length + r.abertas.length, meses = visao === "ano" ? mesesDoAno(T, partes(r.ini)[0], hoje) : [];
  const vencida = (t) => !t.concluida_em && !t.cancelada_em && limite(t) < hoje;

  let frase = `Você executou ${r.feitas.length} de ${plural(total, "tarefa", "tarefas")}.`;
  if (r.feitas.length && meses.length) {
    const m = meses.filter((x) => x.r).reduce((a, b) => (b.r.feitas.length >= a.r.feitas.length ? b : a));
    frase += ` O mês mais produtivo foi ${MESES_LONGOS[m.mes - 1]}, com ${m.r.feitas.length}.`;
  } else if (r.feitas.length) {
    const [d, n] = Object.entries(r.porDia).reduce((a, b) => (b[1] > a[1] ? b : a));
    if (n > 1 && Object.values(r.porDia).filter((x) => x === n).length === 1) frase += ` O dia mais produtivo foi ${nomeDoDia(d)}, ${curta(d)}, com ${n}.`;
  }
  const pendente = (t) => {
    const plano = planoEm(t, r.corte);
    const [nota, cor] = t.concluida_em ? [`Concluída depois, em ${curta(t.concluida_em)}`, "suave"] : t.cancelada_em ? [`Cancelada em ${curta(t.cancelada_em)}`, "suave"]
      : vencida(t) ? [plano.prazo ? `Prazo era ${curta(plano.prazo)}` : `Pendente ${origem(plano)}`, "atraso"] : plano !== t ? [`Passada para o período atual (era ${origem(plano)})`, "suave"] : [notas(t, hoje, true).map((x) => x[0]).join("  ·  "), "suave"];
    return h("div", { class: "pend" }, etiqueta(prioridade(t)), h("button", { type: "button", class: "texto", onclick: () => app.editar(t.id) }, h("span", {}, t.texto), h("span", { class: `pequeno ${cor}` }, nota)),
      vencida(t) && [bt(`Passar para ${{ dia: "hoje", semana: "esta semana", mes: "este mês" }[t.lista]}`, () => app.passar([t.id]), "medio"), bt("Não vou fazer", () => app.cancelar(t.id), "fundo")]);
  };
  const ordem = PRIORIDADES.map(([p]) => p), passaveis = r.abertas.filter(vencida).map((t) => t.id), pontuais = new Set(r.pontuais.map((t) => t.id)), sc = calcularScore(r);
  const peso = (nome, valor, p) => h("div", {}, h("div", { class: "lado" }, h("span", {}, nome), h("span", { class: "suave" }, `${Math.round(valor * 100)}% · vale ${p} pontos`)), medidor(valor));

  const semanas = [];
  if (visao === "mes") for (let d = inicioDoPeriodo("semana", r.ini); d <= r.fim; d = somar(d, 7)) {
    const a = d < r.ini ? r.ini : d, z = somar(d, 6) > r.fim ? r.fim : somar(d, 6);
    semanas.push([a === z ? curta(a) : `${partes(a)[2]} a ${curta(z)}`, Object.entries(r.porDia).reduce((s, [k, n]) => s + (a <= k && k <= z ? n : 0), 0)]);
  }
  const maiorSem = Math.max(1, ...semanas.map((x) => x[1])), maiorMes = Math.max(1, ...meses.map((m) => m.r?.feitas.length || 0));

  return h("div", { class: "rel" }, barraDePeriodo(visao, salto, nomeDoPeriodo(visao, r.ini, r.fim), ir),
    h("div", {}, h("h2", {}, parcial ? txt.agora : salto === -1 ? txt.passado : txt.outro), h("p", { class: "suave" }, total || r.seguem.length ? frase : "Não há tarefas registradas neste período.")),
    (total > 0 || r.seguem.length > 0) && [
      visao !== "semana" && bloco("Score de produtividade", parcial ? "parcial" : "", null, h("div", { class: "score" }, anel(sc.score / 100, 128, 11, sc.score),
        h("div", {}, h("b", {}, `${sc.faixa} · ${sc.score} de 100`), peso("Conclusão: executadas sobre o total", sc.conclusao, PESO_CONCLUSAO), peso("Pontualidade: executadas dentro do prazo", sc.prazo, PESO_PRAZO)))),
      h("div", { class: "numeros" }, numero("Executadas", r.feitas.length, "no período"), numero("Cumpridas no prazo", r.pontuais.length, "das executadas"),
        numero(parcial ? "Em aberto" : "Ficaram para trás", r.abertas.length, parcial ? "ainda dá tempo" : "não concluídas"), numero("Canceladas", r.canceladas.length, "não entram na conta")),
      bloco("Cumprimento por prioridade", null, null, PRIORIDADES.map(([p]) => {
        const n = r.porPrioridade[p], t = n.feitas + n.abertas;
        return h("div", { class: "prio" }, h("span", {}, etiqueta(p)), medidor(t ? n.feitas / t : 0, `var(--${p})`), h("span", {}, t ? `${n.feitas} de ${t} cumpridas (${Math.round((100 * n.feitas) / t)}%)  ·  ${n.pontuais} no prazo  ·  ${parcial ? `${n.abertas} em aberto` : plural(n.abertas, "ficou para trás", "ficaram para trás")}` : "nenhuma tarefa"));
      })),
      visao === "mes" && bloco("Executadas por semana", null, null, h("div", { class: "linhas" }, semanas.map(([nome, n]) => comBarra(nome, n, maiorSem, "")))),
      visao === "ano" && bloco("Mês a mês", "toque em um mês para abrir o relatório dele", null, h("div", { class: "linhas" }, meses.filter((m) => m.r && (m.r.feitas.length || m.r.abertas.length)).map((m) =>
        comBarra(MESES_LONGOS[m.mes - 1], m.r.feitas.length, maiorMes, `score ${calcularScore(m.r).score}${m.salto === 0 ? " (parcial)" : ""}`, () => ir("mes", m.salto))))),
      bloco(parcial ? "O que está em aberto" : "O que ficou para trás", r.abertas.length, passaveis.length > 1 && bt("Passar todas para o período atual", () => app.passar(passaveis), "medio"),
        r.abertas.length ? [...r.abertas].sort((a, b) => !!a.concluida_em - !!b.concluida_em || vencida(b) - vencida(a) || ordem.indexOf(prioridade(a)) - ordem.indexOf(prioridade(b)) || b.id - a.id).map(pendente) : h("p", { class: "suave" }, "Nada. Tudo foi concluído.")),
      r.seguem.length > 0 && bloco("Seguem dentro do prazo", `${r.seguem.length}, não contam como falha`, null, [...r.seguem].sort((a, b) => (limite(planoEm(a, r.corte)) < limite(planoEm(b, r.corte)) ? -1 : 1)).map(pendente)),
      visao !== "ano" && bloco("O que foi executado", r.feitas.length, null, r.feitas.length ? [...r.feitas].sort((a, b) => (a.concluida_em < b.concluida_em ? -1 : a.concluida_em > b.concluida_em ? 1 : a.id - b.id)).map((t) =>
        h("div", { class: "exec" }, h("span", { class: "suave" }, `${nomeDoDia(t.concluida_em).slice(0, 3)}, ${curta(t.concluida_em)}`), h("span", {}, etiqueta(prioridade(t))), h("span", { class: "nome" }, t.texto), h("span", { class: "atraso pequeno" }, pontuais.has(t.id) ? "" : "fora do prazo"))) : h("p", { class: "suave" }, "Nenhuma tarefa concluída neste período.")),
    ]);
}
