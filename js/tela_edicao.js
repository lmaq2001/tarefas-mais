// Janela de criar e editar tarefa.
import { LISTAS, PRIORIDADES } from "./configuracoes.js";
import { prioridade } from "./calculos.js";
import { curta, dataValida, fimDoPeriodo, inicioDoPeriodo, limite, somar } from "./datas.js";
import { bt, h, janela } from "./ui.js";

export function abrirEdicao(app, { lista = "dia", texto = "", id = null } = {}) {
  const { perfil } = app, hoje = app.hoje, t = id ? perfil.achar(id) : null;
  if (id && !t) return;
  const f = { lista: t?.lista || lista, prio: t ? prioridade(t) : app.filtro || "media", executar: t?.lista === "dia" ? t.periodo : hoje,
    prazo: t?.prazo || null, andamento: !!t?.iniciada_em };
  const antes = { ...f }, opcoes = h("div", { class: "pilha" });
  const campo = h("input", { class: "campo", id: "nome-tarefa", value: t?.texto || texto, maxlength: 300, autocomplete: "off", enterkeyhint: "done", "aria-label": "Nome da tarefa", placeholder: "O que precisa ser feito?" });
  let fechar;

  const definir = (k, v) => {
    f[k] = v;
    if (f.lista === "dia" && f.prazo && f.prazo < f.executar) f.prazo = null; // o prazo não pode vir antes da execução
    desenhar(); opcoes.querySelector(`[name=${k}]:checked`)?.focus();
  };
  const grupo = (titulo, k, itens, extra) => h("fieldset", { class: "opcoes" }, h("legend", {}, titulo), h("div", {},
    itens.map(([v, nome]) => h("label", { class: `op ${f[k] === v ? "sim" : ""} ${k === "prio" ? v : ""}` },
      h("input", { type: "radio", name: k, checked: f[k] === v, onchange: () => definir(k, v) }), nome)), extra));
  const data = (k, titulo, min, usada) => h("input", { type: "date", class: `data ${usada ? "sim" : ""}`, value: f[k] || "", min, "aria-label": titulo,
    onchange: (e) => { const v = e.target.value; if (dataValida(v) && v >= min) definir(k, v); else desenhar(); } });

  function desenhar() {
    const minimo = f.lista === "dia" && f.executar > hoje ? f.executar : hoje;
    const dias = [[hoje, "Hoje"], [somar(hoje, 1), "Amanhã"]];
    const prazos = [[null, "Sem prazo"], ...[[somar(hoje, 1), "Amanhã"], [somar(hoje, 7), "Em 7 dias"]].filter(([d]) => d >= minimo)];
    const fora = (l, v) => v && !l.some(([x]) => x === v);
    const periodo = f.lista === "dia" ? f.executar : inicioDoPeriodo(f.lista, hoje);
    opcoes.replaceChildren(grupo("Prioridade", "prio", PRIORIDADES), ...(t?.concluida_em ? [] : [ // datas de uma concluída mudariam os relatórios
      grupo("Lista", "lista", [["dia", "Do dia"], ["semana", "Da semana"], ["mes", "Do mês"]]),
      f.lista === "dia" && grupo("Executar em", "executar", dias, data("executar", "Outra data para executar", hoje, fora(dias, f.executar))),
      grupo("Prazo final", "prazo", prazos, data("prazo", "Outra data de prazo", minimo, fora(prazos, f.prazo))),
      grupo("Situação", "andamento", [[false, "A fazer"], [true, "Em andamento"]]),
      h("p", { class: "suave pequeno" }, f.prazo ? `Conta como atrasada só depois de ${curta(f.prazo)}.` : `Sem prazo final, ela vence em ${curta(fimDoPeriodo(f.lista, periodo))}.`),
    ].filter(Boolean)));
  }
  function salvar(e) {
    e.preventDefault();
    const nome = campo.value.trim();
    if (!nome) return campo.focus();
    const periodo = f.lista === "dia" ? f.executar : inicioDoPeriodo(f.lista, hoje);
    if (!t) { perfil.adicionar({ texto: nome, lista: f.lista, prioridade: f.prio, periodo, prazo: f.prazo, iniciada: f.andamento ? hoje : null }, hoje); app.rascunhos[lista] = ""; }
    else {
      if (nome !== t.texto || f.prio !== antes.prio) perfil.alterar(id, { texto: nome, prioridade: f.prio });
      const m = {};
      if (f.lista !== antes.lista || (f.lista === "dia" && f.executar !== antes.executar)) Object.assign(m, { lista: f.lista, periodo });
      if (f.prazo !== antes.prazo) m.prazo = f.prazo;
      perfil.replanejar(id, hoje, m);
      if (f.andamento !== antes.andamento) perfil.iniciar(id, hoje);
    }
    fechar(); app.desenhar();
  }
  const agir = (fazer) => () => { fechar(); fazer(); };
  desenhar();
  ({ fechar } = janela(() => h("form", { class: "jan", onsubmit: salvar }, h("h2", {}, t ? "Editar tarefa" : "Nova tarefa"), campo, opcoes,
    h("div", { class: "pe" }, t && h("div", { class: "esq" },
      bt(t.concluida_em ? "Reabrir" : "Concluir", agir(() => { perfil.marcar(id, !t.concluida_em, hoje); app.desenhar(); }), "fundo"),
      !t.concluida_em && !t.cancelada_em && limite(t) < hoje && bt("Passar para hoje", agir(() => app.passar([id])), "fundo"),
      !t.concluida_em && !t.cancelada_em && bt("Não vou fazer", agir(() => app.cancelar(id)), "fundo"),
      bt("Excluir", agir(() => app.excluir(id)), "fundo")),
    bt("Voltar", () => fechar(), "fundo"), h("button", { type: "submit", class: "bt forte" }, t ? "Salvar" : "Adicionar tarefa")))));
  if (!t || matchMedia("(min-width:1000px)").matches) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
}
