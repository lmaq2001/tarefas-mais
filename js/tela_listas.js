// Prioridades, Hoje, Próximas, Esta semana e Este mês.
import { LISTAS, PRIORIDADES } from "./configuracoes.js";
import { prioridade } from "./calculos.js";
import { curta, diaFalado, falta, legenda, limite, origem, plural } from "./datas.js";
import { bt, h } from "./ui.js";

// Linhas de situação de uma tarefa pendente: andamento, execução, prazo ou atraso.
export function notas(t, hoje, completo = false) {
  const l = [];
  if (t.iniciada_em) l.push([`Em andamento desde ${diaFalado(t.iniciada_em, hoje)}`, "andamento"]);
  else if (t.periodo > hoje) l.push([`Executar ${diaFalado(t.periodo, hoje)}`, "suave"]);
  if (t.prazo) l.push([`Prazo ${curta(t.prazo)}, ${falta(t.prazo, hoje)}`, t.prazo <= hoje ? "atraso" : "suave"]);
  else if (limite(t) < hoje) l.push([`Pendente ${origem(t)}`, "atraso"]);
  else if (completo) l.push([`${t.lista === "dia" ? "Para" : "Até"} ${diaFalado(limite(t), hoje)}`, "suave"]);
  return l;
}

function linha(app, t) {
  const { perfil, hoje } = app, p = prioridade(t), feita = !!t.concluida_em, mudar = (f) => { f(); app.desenhar(); };
  return h("div", { class: `tarefa ${feita ? "feita" : ""}` },
    h("input", { type: "checkbox", class: "check", id: `c${t.id}`, checked: feita, "aria-label": `Concluir: ${t.texto}`, onchange: () => mudar(() => perfil.marcar(t.id, !feita, hoje)) }),
    h("button", { type: "button", class: "texto", id: `t${t.id}`, onclick: () => app.editar(t.id) }, h("span", { class: "nome" }, t.texto),
      !feita && notas(t, hoje).map(([x, c]) => h("span", { class: `pequeno ${c}` }, x)),
      !feita && !t.prazo && h("span", { class: "pequeno suave" }, "Sem prazo final · toque para definir")),
    h("div", { class: "acoes" },
      h("select", { class: `ch ${p}`, id: `p${t.id}`, "aria-label": `Prioridade de ${t.texto}`, onchange: (e) => mudar(() => perfil.alterar(t.id, { prioridade: e.target.value })) },
        PRIORIDADES.map(([c, nome]) => h("option", { value: c, selected: c === p }, nome))),
      !feita && h("button", { type: "button", class: `icone ${t.iniciada_em ? "ligado" : ""}`, id: `i${t.id}`, title: t.iniciada_em ? "Pausar" : "Iniciar", "aria-label": `${t.iniciada_em ? "Pausar" : "Iniciar"}: ${t.texto}`,
        onclick: () => mudar(() => perfil.iniciar(t.id, hoje)) }, t.iniciada_em ? "■" : "▶\uFE0E"),
      h("button", { type: "button", class: "icone", id: `x${t.id}`, title: "Excluir", "aria-label": `Excluir: ${t.texto}`, onclick: () => app.excluir(t.id) }, "✕")));
}

export function telaListas(app) {
  const { perfil, hoje } = app, n = perfil.pendentesPorPrioridade(hoje), fechadas = new Set(perfil.dados.listas_recolhidas || []);
  const filtrar = (l) => (app.filtro ? l.filter((t) => prioridade(t) === app.filtro) : l);
  const cabeca = (cod, nome, info, cor) => h("button", { type: "button", class: "cabeca", id: `s-${cod}`, "aria-expanded": String(!fechadas.has(cod)),
    onclick: () => { fechadas.has(cod) ? fechadas.delete(cod) : fechadas.add(cod); perfil.opcao("listas_recolhidas", [...fechadas].sort()); app.desenhar(); } },
    h("span", { class: "seta", "aria-hidden": "true" }, fechadas.has(cod) ? "▸" : "▾"), cor && h("span", { class: "ponto", style: { background: `var(--${cor})` } }), h("h2", {}, nome), h("span", { class: "suave pequeno" }, info));

  const secao = ([cod, nome]) => {
    const todas = perfil.listar(cod, hoje), itens = filtrar(todas), feitas = todas.filter((t) => t.concluida_em).length;
    const info = [cod !== "dia" && legenda(cod, hoje), todas.length && `${feitas} de ${todas.length}`].filter(Boolean).join("  ·  ");
    return h("section", { class: "cartao sec" }, cabeca(cod, nome, info, cod), !fechadas.has(cod) && [
      h("form", { class: "nova", onsubmit: (e) => { e.preventDefault(); app.nova(cod); } },
        h("input", { class: "campo", id: `nova-${cod}`, value: app.rascunhos[cod] || "", autocomplete: "off", enterkeyhint: "next", maxlength: 300, placeholder: "Nova tarefa", "aria-label": `Nova tarefa em ${nome}`, oninput: (e) => { app.rascunhos[cod] = e.target.value; } }),
        h("button", { type: "submit", class: "bt forte" }, "Adicionar")),
      itens.length ? itens.map((t) => linha(app, t)) : h("p", { class: "suave pequeno" }, app.filtro ? "Nenhuma tarefa nesta prioridade." : "Nenhuma tarefa ainda.")]);
  };
  const proximas = filtrar(perfil.proximas(hoje));
  const [dia, ...resto] = LISTAS;
  return h("div", { class: "coluna listas" },
    h("section", { class: "cartao sec" }, h("div", { class: "cabeca" }, h("h2", {}, "Prioridades"), h("span", { class: "suave pequeno" }, "pendentes · toque para filtrar")),
      h("div", { class: "filtros" }, [[null, "Todas"], ...PRIORIDADES].map(([c, nome]) => h("button", { type: "button", id: `f-${c}`, class: c || "", "aria-pressed": String(app.filtro === c),
        onclick: () => { app.filtro = app.filtro === c ? null : c; app.desenhar(); } }, h("b", {}, n[c || "todas"]), nome)))),
    secao(dia),
    proximas.length > 0 && h("section", { class: "cartao sec" }, cabeca("prox", "Próximas", plural(proximas.length, "agendada", "agendadas")), !fechadas.has("prox") && proximas.map((t) => linha(app, t))),
    resto.map(secao));
}
