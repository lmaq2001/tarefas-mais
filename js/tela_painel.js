// Números, gráficos da semana e do ano, calendário do mês e comparações.
import { LISTAS, MESES, MESES_LONGOS, PERIODOS, PRIORIDADES } from "./configuracoes.js";
import { mesesDoAno, planoEm, resumir } from "./calculos.js";
import { curta, diaDaSemana, diferenca, inicioDoPeriodo, nomeDoDia, nomeDoPeriodo, partes, plural, somar } from "./datas.js";
import { anel, bt, h, medidor, s } from "./ui.js";

export function barraDePeriodo(visao, salto, nome, ir) {
  return h("div", { class: "barra" }, Object.entries(PERIODOS).map(([v, p]) => bt(p.nome, () => ir(v, null), "aba", { "aria-pressed": String(v === visao), id: `v-${v}` })),
    h("div", { class: "vai" }, bt("‹", () => ir(visao, salto - 1), "", { "aria-label": "Período anterior", id: "v-antes" }), h("b", {}, nome),
      bt("›", () => ir(visao, salto + 1), "", { "aria-label": "Próximo período", disabled: salto >= 0, id: "v-depois" })));
}
export const numero = (rot, valor, nota, classe = "suave", extra) => h("div", { class: "cartao num" }, h("span", { class: "suave pequeno" }, rot), h("b", {}, valor), h("span", { class: `pequeno ${classe}` }, nota), extra);

function semana(r, app, escolher) {
  const maior = Math.max(4, ...Object.values(r.porDia));
  return h("div", { class: "colunas" }, Array.from({ length: 7 }, (_, i) => {
    const d = somar(r.ini, i), n = r.porDia[d] || 0, hoje = d === app.hoje;
    return h("button", { type: "button", id: `d${d}`, class: hoje ? "hoje" : "", "aria-pressed": String(app.dia === d), "aria-label": `${nomeDoDia(d)}, ${curta(d)}: ${plural(n, "executada", "executadas")}`, onclick: () => escolher(d) },
      h("span", { class: "area" }, (n > 0 || d <= app.hoje) && h("b", { class: n ? "" : "suave" }, n), n > 0 && h("i", { style: { height: `${(n / maior) * 78}%` } })),
      h("small", {}, hoje ? "hoje" : nomeDoDia(d).slice(0, 3)), h("small", {}, partes(d)[2]));
  }));
}
function mes(r, app, escolher) {
  const primeiro = inicioDoPeriodo("semana", r.ini), maior = Math.max(4, ...Object.values(r.porDia)), dias = diferenca(r.fim, r.ini) + 1;
  return h("div", { class: "calendario" }, Array.from({ length: 7 }, (_, i) => h("span", {}, nomeDoDia(somar(primeiro, i)).slice(0, 3))),
    Array.from({ length: dias }, (_, i) => {
      const d = somar(r.ini, i), n = r.porDia[d] || 0;
      return h("button", { type: "button", id: `d${d}`, class: `${n ? `t${Math.min(4, Math.ceil((4 * n) / maior))}` : ""} ${d === app.hoje ? "hoje" : ""}`, "aria-pressed": String(app.dia === d), style: i === 0 ? { gridColumnStart: diferenca(r.ini, primeiro) + 1 } : null,
        "aria-label": `${nomeDoDia(d)}, ${curta(d)}: ${plural(n, "executada", "executadas")}`, onclick: () => escolher(d) }, i + 1, n > 0 && h("b", {}, n));
    }));
}
// Linha suave que nunca passa do valor real nos picos.
function ano(meses, abrir) {
  const L = 620, A = 210, base = A - 24, topo = 26, passo = L / 12, vals = meses.filter((m) => m.r).map((m) => ({ ...m, n: m.r.feitas.length }));
  const maior = Math.max(4, ...vals.map((v) => v.n)), P = vals.map((v) => [passo * (v.mes - 0.5), base - (base - topo) * (v.n / maior)]);
  let d = "";
  if (P.length > 1) {
    const inc = P.slice(1).map((p, i) => (p[1] - P[i][1]) / passo), m = [inc[0], ...inc.slice(1).map((b, i) => (inc[i] * b <= 0 ? 0 : (2 * inc[i] * b) / (inc[i] + b))), inc.at(-1)];
    d = `M${P[0]}` + P.slice(1).map((p, i) => `C${P[i][0] + passo / 3},${P[i][1] + (m[i] * passo) / 3} ${p[0] - passo / 3},${p[1] - (m[i + 1] * passo) / 3} ${p}`).join("");
  }
  const cores = (id, extra) => s("linearGradient", { id, ...extra }, ["#2fd3ee", "#4f7dff", "#a855f7"].map((c, i) => s("stop", { offset: i / 2, "stop-color": c })));
  const txt = (x, y, t, c) => s("text", { x, y, class: c || "" }, document.createTextNode(t));
  return h("div", { class: "curva" }, s("svg", { viewBox: `0 0 ${L} ${A}`, "aria-hidden": "true" },
    s("defs", {}, cores("curva-l", { gradientUnits: "userSpaceOnUse", x1: 0, x2: L }), s("linearGradient", { id: "curva-f", x1: 0, x2: 0, y1: 0, y2: 1 }, s("stop", { offset: 0, "stop-color": "#4f7dff", "stop-opacity": 0.35 }), s("stop", { offset: 1, "stop-color": "#4f7dff", "stop-opacity": 0 }))),
    [0.5, 1].map((f) => s("line", { x1: 0, x2: L, y1: base - (base - topo) * f, y2: base - (base - topo) * f, stroke: "#232d4a" })), s("line", { x1: 0, x2: L, y1: base, y2: base, stroke: "#4d5878" }),
    d ? [s("path", { d: `${d}L${P.at(-1)[0]},${base}L${P[0][0]},${base}Z`, fill: "url(#curva-f)" }), s("path", { d, fill: "none", stroke: "url(#curva-l)", "stroke-width": 3 })] : null,
    P.map((p, i) => [s("circle", { cx: p[0], cy: p[1], r: 4.5, fill: "#eef2fb" }), txt(p[0], p[1] - 11, vals[i].n)]), meses.map((m) => txt(passo * (m.mes - 0.5), A - 6, MESES[m.mes - 1], m.salto === 0 ? "" : "eixo"))),
    h("div", { class: "alvos" }, meses.map((m) => h("button", { type: "button", disabled: !m.r, "aria-label": `${MESES_LONGOS[m.mes - 1]}: ${m.r ? plural(m.r.feitas.length, "executada", "executadas") : "ainda não chegou"}`, onclick: () => abrir(m.salto) }))));
}

export function telaPainel(app) {
  const { perfil, hoje, visao, salto } = app, T = perfil.tarefas, r = resumir(T, visao, salto, hoje), ant = resumir(T, visao, salto - 1, hoje);
  const ir = (v, st) => { app.visao = v; app.salto = Math.min(0, st ?? 0); app.dia = null; app.desenhar(); };
  const escolher = (d) => { app.dia = app.dia === d ? null : d; app.desenhar(); };
  const feitas = r.feitas.length, abertas = r.abertas.length, total = feitas + abertas, atras = r.atrasadas.length, dif = feitas - ant.feitas.length;
  const meses = visao === "ano" ? mesesDoAno(T, partes(r.ini)[0], hoje) : [];
  const virgula = (x) => x.toFixed(1).replace(".", ",");
  const passados = meses.filter((m) => m.r); while (passados.length > 1 && !passados[0].r.feitas.length) passados.shift(); // meses antes de começar a usar não contam
  const media = visao === "ano" ? ["Média por mês", virgula(feitas / passados.length), `desde ${MESES_LONGOS[passados[0].mes - 1]}`] : ["Média por dia", virgula(feitas / (diferenca(r.fim < hoje ? r.fim : hoje, r.ini) + 1)), "tarefas executadas"];
  const compara = visao === "ano" && !ant.feitas.length ? "sem ano anterior" : dif === 0 ? "igual a antes" : `${Math.abs(dif)} a ${dif > 0 ? "mais" : "menos"} que antes`;
  const porLista = app.comparar === "lista";
  const grupos = porLista
    ? LISTAS.map(([c], i) => [["Tarefas do dia", "Tarefas da semana", "Tarefas do mês"][i], `var(--${c})`, r.feitas.filter((t) => t.lista === c).length, r.abertas.filter((t) => planoEm(t, r.corte).lista === c).length]).filter((g, i) => !(visao === "semana" && i === 2 && !g[3]))
    : PRIORIDADES.map(([c, nome]) => [`Prioridade ${nome.toLowerCase()}`, `var(--${c})`, r.porPrioridade[c].feitas, r.porPrioridade[c].abertas]);
  const lista = r.feitas.filter((t) => !app.dia || t.concluida_em === app.dia).sort((a, b) => (a.concluida_em < b.concluida_em ? 1 : a.concluida_em > b.concluida_em ? -1 : b.id - a.id));
  const un = visao === "ano" ? "mês" : "dia";
  return h("div", { class: "coluna painel" }, barraDePeriodo(visao, salto, nomeDoPeriodo(visao, r.ini, r.fim), ir),
    h("div", { class: "numeros" }, numero("Executadas", feitas, compara),
      numero(salto === 0 ? "Pendentes" : "Ficaram para trás", abertas, atras ? plural(atras, "atrasada", "atrasadas") : "nenhuma atrasada", atras ? "atraso" : "suave"),
      numero("Conclusão", total ? `${Math.round((100 * feitas) / total)}%` : "–", total ? `${feitas} de ${plural(total, "tarefa", "tarefas")}` : "sem tarefas", "suave", total > 0 && anel(feitas / total, 44, 6)), numero(...media)),
    h("div", { class: "dupla" },
      h("section", { class: "cartao graf" }, h("header", {}, h("h3", {}, `Tarefas executadas por ${un}`), h("span", { class: "suave pequeno" }, `toque em um ${un}`)),
        visao === "semana" ? semana(r, app, escolher) : visao === "mes" ? mes(r, app, escolher) : ano(meses, (st) => ir("mes", st))),
      h("section", { class: "cartao graf" }, h("header", {}, h("h3", {}, porLista ? "Por lista" : "Por prioridade"), h("button", { type: "button", class: "elo pequeno", id: "comparar", onclick: () => { app.comparar = porLista ? "prioridade" : "lista"; app.desenhar(); } }, porLista ? "ver por prioridade" : "ver por lista")),
        h("div", { class: "medidas" }, grupos.map(([nome, cor, f, a]) => h("div", {}, h("p", { class: "pequeno" }, nome), medidor(f + a ? f / (f + a) : 0, cor), h("p", { class: "pequeno suave" }, f + a ? `${f} de ${f + a} executadas` : "sem tarefas")))))),
    h("section", { class: "cartao det" }, h("div", { class: "cabeca" }, h("h3", { style: { flex: 1 } }, app.dia ? `Executadas em ${nomeDoDia(app.dia)}, ${curta(app.dia)}` : PERIODOS[visao].feitas),
      app.dia && h("button", { type: "button", class: "elo pequeno", onclick: () => escolher(app.dia) }, "Ver o período todo")),
      lista.length ? h("ul", {}, lista.slice(0, 200).map((t) => h("li", {}, t.texto, h("span", { class: "suave pequeno" }, `   ${curta(t.concluida_em)} · tarefa ${{ dia: "do dia", semana: "da semana", mes: "do mês" }[t.lista]}`))),
        lista.length > 200 && h("li", { class: "suave" }, `e mais ${lista.length - 200}; abra um mês para ver todas`)) : h("p", { class: "suave" }, "Nenhuma tarefa concluída neste período.")));
}
