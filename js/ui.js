// Peças usadas em todas as telas. Texto digitado pela pessoa entra sempre como texto, nunca como HTML.
import { AVATARES, PRIORIDADES } from "./configuracoes.js";

export function h(tag, attrs, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k === "style") Object.assign(e.style, v);
    else if (k === "value" || k === "checked" || k === "selected") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...filhos.flat(9).filter((f) => f != null && f !== false).map((f) => (f instanceof Node ? f : String(f))));
  return e;
}
const SVG = "http://www.w3.org/2000/svg";
export function s(tag, attrs, ...filhos) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  e.append(...filhos.flat(9).filter((f) => f != null));
  return e;
}
export const bt = (texto, onclick, classe = "", mais = {}) => h("button", { type: "button", class: `bt ${classe}`, onclick, ...mais }, texto);

export function foto(codigo, lado) {
  const i = Math.max(0, AVATARES.findIndex(([f]) => f === codigo));
  return h("span", { class: "foto", "aria-hidden": "true", style: { ...(lado && { width: `${lado}px`, height: `${lado}px` }), backgroundPosition: `${(i % 5) * 25}% ${Math.floor(i / 5) * 50}%` } });
}
export const etiqueta = (p) => h("span", { class: `etiqueta ${p}` }, PRIORIDADES.find(([c]) => c === p)[1]);
export const medidor = (fracao, cor) => h("span", { class: "trilho" }, fracao > 0 && h("i", { style: { width: `${Math.min(1, fracao) * 100}%`, ...(cor && { background: cor }) } }));

let n = 0;
export function anel(fracao, lado, esp, meio) {
  const r = (lado - esp) / 2, volta = 2 * Math.PI * r, id = `deg${++n}`, c = lado / 2;
  const arco = (cor, extra) => s("circle", { cx: c, cy: c, r, fill: "none", stroke: cor, "stroke-width": esp, ...extra });
  return s("svg", { class: "anel", width: lado, height: lado, viewBox: `0 0 ${lado} ${lado}`, "aria-hidden": "true" },
    s("defs", {}, s("linearGradient", { id }, ["#a855f7", "#4f7dff", "#2fd3ee"].map((x, i) => s("stop", { offset: i / 2, "stop-color": x })))),
    arco("#232d4a", {}), fracao > 0 ? arco(`url(#${id})`, { "stroke-dasharray": `${volta * Math.min(1, fracao)} ${volta}`, "stroke-linecap": "round", transform: `rotate(-90 ${c} ${c})` }) : null,
    meio != null ? s("text", { x: c, y: c + lado * 0.09, "text-anchor": "middle", "font-size": lado * 0.28 }, document.createTextNode(meio)) : null);
}

// ---------- Janelas ----------
export function janela(conteudo, { aoFechar, classe = "" } = {}) {
  const d = h("dialog", { class: classe });
  const fechar = () => { if (!d.isConnected) return; d.close(); };
  d.addEventListener("close", () => { d.remove(); aoFechar?.(); });
  d.addEventListener("mousedown", (e) => { if (e.target === d) fechar(); });
  d.append(...[conteudo(fechar)].flat());
  document.body.append(d);
  d.showModal();
  return { d, fechar };
}
export function perguntar(titulo, texto, sim, nao = "Cancelar") {
  return new Promise((ok) => {
    let resposta = false;
    janela((fechar) => h("div", { class: "jan" }, h("h2", {}, titulo), h("p", { class: "suave" }, texto),
      h("div", { class: "pe" }, bt(nao, fechar, "fundo"), bt(sim, () => { resposta = true; fechar(); }, "forte"))), { aoFechar: () => ok(resposta) });
  });
}
export function torrada(texto, acao, rotulo = "Desfazer") {
  const caixa = document.getElementById("torradas");
  caixa.replaceChildren();
  const t = h("div", { class: "torrada" }, h("span", {}, texto), acao && h("button", { type: "button", onclick: () => { t.remove(); acao(); } }, rotulo));
  caixa.append(t);
  setTimeout(() => t.remove(), acao ? 12000 : 6000);
}
