// Alerta diário das tarefas mais urgentes.
import { prioridade, tarefasDoAlerta } from "./calculos.js";
import { plural } from "./datas.js";
import { bt, etiqueta, h, janela } from "./ui.js";
import { notas } from "./tela_listas.js";

export const temAlertaNovo = ({ perfil, hoje }) => (perfil.dados.alerta_visto || "") < hoje && tarefasDoAlerta(perfil.tarefas, hoje).length > 0;

export function abrirAlerta(app, aoFechar) {
  const { perfil } = app, corpo = h("div", {});
  let fechar;
  const desenhar = () => {
    const fila = tarefasDoAlerta(perfil.tarefas, app.hoje), agir = (f) => () => { f(); app.desenhar(); desenhar(); };
    corpo.replaceChildren(...(fila.length ? fila.slice(0, 6).map((t) => h("div", { class: "pend" }, etiqueta(prioridade(t)),
      h("button", { type: "button", class: "texto", onclick: () => { fechar(); app.editar(t.id); } }, h("b", {}, t.texto), notas(t, app.hoje, true).map(([x, c]) => h("span", { class: `pequeno ${c}` }, x))),
      !t.iniciada_em && bt("Iniciar", agir(() => perfil.iniciar(t.id, app.hoje)), "medio"), bt("Concluir", agir(() => perfil.marcar(t.id, true, app.hoje)), "fundo"))) : [h("p", { class: "suave" }, "Nada urgente por agora.")]),
      ...(fila.length > 6 ? [h("p", { class: "suave pequeno" }, `e mais ${plural(fila.length - 6, "tarefa", "tarefas")} nas listas`)] : []));
  };
  desenhar();
  ({ fechar } = janela(() => h("div", { class: "jan" }, h("div", { class: "alertas" }, h("h2", {}, "Tarefas que pedem atenção"), h("p", { class: "pequeno" }, "As de prioridade mais alta e prazo mais curto vêm primeiro")), corpo,
    h("div", { class: "pe" }, bt("Entendi", () => fechar(), "forte"))), { aoFechar: () => { perfil.opcao("alerta_visto", app.hoje); app.desenhar(); aoFechar?.(); } }));
}
