// Junta tudo: abre as telas, vigia a virada do dia e avisa o Drive quando algo muda.
import { MARCA } from "./configuracoes.js";
import * as d from "./dados.js";
import * as google from "./google.js";
import * as sinc from "./sincronia.js";
import { hojeLocal, legenda, plural } from "./datas.js";
import { tarefasDoAlerta } from "./calculos.js";
import { bt, foto, h, janela, perguntar, s, torrada } from "./ui.js";
import { telaAviso, telaPerfis } from "./tela_entrada.js";
import { telaListas } from "./tela_listas.js";
import { telaPainel } from "./tela_painel.js";
import { marcarVisto, relatoriosNovos, telaRelatorios } from "./tela_relatorios.js";
import { abrirAlerta, temAlertaNovo } from "./tela_alerta.js";
import { abrirEdicao } from "./tela_edicao.js";

const raiz = document.getElementById("app");
const PREVIA = !!window.claude; // aberto dentro do Claude: sem downloads nem instalação

const app = {
  perfil: null, hoje: hojeLocal(), vista: "tarefas", visao: "semana", salto: 0, dia: null, comparar: "prioridade", filtro: null, rel: { visao: "semana", salto: -1 }, fila: [], rascunhos: {}, criando: false, procurando: false,

  // ----- entrada -----
  irEntrada(editar) {
    this.perfil = null; document.title = MARCA;
    raiz.replaceChildren(d.conta.atual() ? telaPerfis(this, editar) : telaAviso(this));
    scrollTo(0, 0);
  },
  entrar(chave) {
    const c = d.conta.atual();
    this.perfil = new d.Perfil(c.id, chave, () => this.mudou());
    if (!this.perfil.reg) { torrada("Esse perfil não está mais disponível."); return this.irEntrada(); }
    d.guarda.gravar(`tplus.${c.id}.ultimo`, chave);
    Object.assign(this, { hoje: hojeLocal(), vista: "tarefas", visao: "semana", salto: 0, dia: null, filtro: null, rascunhos: {}, criando: false });
    this.reconectar(true); // aproveita o clique: fora dele o navegador bloquearia a janela do Google
    this.desenhar(); scrollTo(0, 0); this.novidades();
  },
  async conectar(botao) {
    if (!google.googlePronto()) {
      botao.disabled = true; botao.textContent = "Falando com o Google…";
      try { await google.prepararGoogle(); torrada("Pronto. Toque de novo para continuar."); } catch (e) { torrada(e.message); }
      return this.irEntrada();
    }
    try { await google.entrarNoGoogle(); d.conta.usar(await google.quemEntrou()); } catch (e) { return torrada(e.message); }
    const c = d.conta.atual(), locais = d.registros("local");
    this.procurando = true; this.irEntrada();
    await sinc.sincronizar();
    if (locais.length && await perguntar("Levar seus perfis para o Drive?", `Há ${plural(locais.length, "perfil criado", "perfis criados")} só neste navegador. Posso levar para a conta ${c.email}.`, "Levar", "Agora não")) { sinc.levarLocais(c.id); sinc.agendar(0); }
    this.procurando = false; if (!this.perfil) this.irEntrada();
  },
  reconectar(discreto) {
    if (!sinc.usaDrive() || google.temAcesso()) return sinc.agendar(0);
    if (!navigator.onLine) return sinc.sincronizar();
    if (!google.googlePronto()) { google.prepararGoogle().then(() => discreto || torrada("Pronto. Toque de novo para sincronizar."), (e) => discreto || torrada(e.message)); return sinc.sincronizar(); }
    google.entrarNoGoogle(d.conta.atual().email).then(() => sinc.sincronizar(), (e) => { sinc.sincronizar(); if (!discreto) torrada(e.message); });
  },
  async sairDaConta() {
    const c = d.conta.atual();
    d.todosRegistros(c.id).filter((r) => r.apagar).forEach((r) => d.marcarParaApagar(c.id, r.chave, 1)); // saindo, não há mais o que desfazer
    if (sinc.temPendencias()) { await sinc.sincronizar(); if (sinc.temPendencias() && !await perguntar("Sair sem salvar tudo?", "Há mudanças que ainda não chegaram ao seu Drive. Se sair agora, elas serão perdidas.", "Sair mesmo assim", "Ficar")) return; }
    else if (!await perguntar("Sair da conta?", "A cópia deste aparelho será apagada. Suas tarefas continuam no seu Google Drive.", "Sair")) return;
    await sinc.terminar(); // nada pode ser gravado depois de apagar
    d.guarda.chaves(`tplus.${c.id}.`).forEach((k) => d.guarda.apagar(k));
    google.esquecerAcesso(); google.esquecerPasta(); d.conta.usar(null); this.procurando = false; this.irEntrada();
  },
  mudou() { sinc.agendar(); if (this.perfil && this.perfil.salvoAqui === false && !this.avisou) { this.avisou = true; torrada("Este navegador não deixa guardar dados. O que você fizer some ao fechar a página."); } },

  // ----- ações com desfazer -----
  nova(lista) { abrirEdicao(this, { lista, texto: (this.rascunhos[lista] || "").trim() }); },
  editar(id) { abrirEdicao(this, { id }); },
  async excluirPerfil(chave) {
    const c = d.conta.atual(), r = d.lerRegistro(c.id, chave); if (!r) return;
    const nome = d.nomeDe(r), n = r.dados.tarefas.length, drive = sinc.usaDrive();
    const onde = drive ? "O arquivo vai para a lixeira do seu Google Drive, e o perfil some dos outros aparelhos." : "Como não há conta conectada, não dá para recuperar depois.";
    if (!await perguntar(`Excluir o perfil “${nome}”?`, `${n ? `Ele tem ${plural(n, "tarefa", "tarefas")}, contando as concluídas. ` : ""}${onde}`, "Excluir perfil")) return;
    d.marcarParaApagar(c.id, chave);
    this.criando = false; this.irEntrada();
    torrada(`Perfil “${nome}” excluído.`, () => { if (d.conta.atual()?.id === c.id && d.desmarcarApagar(c.id, chave) && !this.perfil) this.irEntrada(); });
    setTimeout(() => this.limparApagados(), d.TEMPO_DESFAZER + 500);
  },
  limparApagados() {
    const c = d.conta.atual(); if (!c) return;
    if (sinc.usaDrive()) return sinc.agendar(0); // a sincronia manda o arquivo para a lixeira
    d.vencidosParaApagar(c.id).forEach((r) => d.apagarRegistro(c.id, r.chave));
  },
  comDesfazer(ids, texto, fazer) {
    const p = this.perfil, copias = p.copiar(ids);
    fazer(); this.desenhar();
    torrada(texto, () => { p.restaurar(copias); if (this.perfil === p) this.desenhar(); });
  },
  excluir(id) { this.comDesfazer([id], "Tarefa excluída.", () => this.perfil.excluir(id)); },
  cancelar(id) { this.comDesfazer([id], "Tarefa cancelada.", () => this.perfil.cancelar(id, this.hoje)); },
  passar(ids) { this.comDesfazer(ids, ids.length > 1 ? "Tarefas passadas para o período atual." : "Tarefa passada para o período atual.", () => ids.forEach((id) => this.perfil.passar(id, this.hoje))); },

  // ----- relatório da virada e alerta do dia -----
  novidades() {
    if (!this.perfil) return;
    this.fila = relatoriosNovos(this);
    if (this.fila.length) { this.vista = "relatorio"; this.rel = { visao: this.fila[0], salto: -1 }; this.desenhar(); }
    if (temAlertaNovo(this) && !document.querySelector("dialog")) abrirAlerta(this);
  },
  irPara(vista) {
    if (this.vista === "relatorio" && this.fila.length) { // fechou um relatório que abriu sozinho: marca e mostra o próximo
      marcarVisto(this, this.fila.shift());
      if (this.fila.length && vista !== "relatorio") { this.rel = { visao: this.fila[0], salto: -1 }; this.desenhar(); return scrollTo(0, 0); }
    }
    if (vista === "relatorio" && this.vista !== "relatorio") this.rel = { visao: "semana", salto: -1 };
    this.vista = vista; this.desenhar(); scrollTo(0, 0);
  },

  menuPerfil() {
    janela((fechar) => { const ir = (f) => () => { fechar(); f(); }; return h("div", { class: "jan" }, h("h2", {}, d.nomeDe(this.perfil.reg)), h("div", { class: "menu" },
      bt("Trocar de perfil", ir(() => this.irEntrada())), bt("Editar nome e foto", ir(() => this.irEntrada(this.perfil.chave))), !PREVIA && bt("Baixar uma cópia das tarefas", ir(() => this.baixar())),
      instalar && bt("Instalar neste aparelho", ir(() => { instalar.prompt(); instalar = null; })), bt("Excluir perfil", ir(() => this.excluirPerfil(this.perfil.chave)), "perigo", { id: "excluir-perfil" })), h("div", { class: "pe" }, bt("Fechar", fechar, "fundo"))); });
  },
  baixar() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(this.perfil.dados, null, 2)], { type: "application/json" }));
    h("a", { href: url, download: `${d.nomeDe(this.perfil.reg).replace(/[^\p{L}\p{N} _-]/gu, "") || "perfil"}.json` }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  // ----- desenho -----
  sinal() {
    const e = sinc.estado, curto = (a, b) => [a, b && h("span", { class: "longo" }, ` ${b}`)];
    if (!sinc.usaDrive()) return h("span", { class: "sinc" }, h("span", {}, "Só neste ", h("span", { class: "longo" }, "navegador"), h("span", { class: "breve" }, "aparelho")));
    const f = { parado: ["Conferindo"], enviando: ["Salvando"], salvo: ["Salvo", "no Drive"], reconectar: ["Sincronizar", "com o Drive"], semrede: ["Sem internet", "· salvo aqui"], erro: ["Tentar de novo", "· salvo aqui"] }[e.fase];
    const toque = ["reconectar", "erro", "semrede"].includes(e.fase);
    return h(toque ? "button" : "span", { class: `sinc ${e.fase}`, id: "sinal", type: toque && "button", title: e.erro || (e.quando ? `Última vez: ${e.quando.toLocaleTimeString("pt-BR")}` : ""), onclick: toque ? () => this.reconectar() : null }, h("span", {}, curto(...f)));
  },
  desenhar() {
    if (!this.perfil) return;
    const foco = document.activeElement?.id, sel = foco && document.activeElement.selectionStart, y = scrollY, aberto = document.querySelector("dialog");
    const p = this.perfil, nome = d.nomeDe(p.reg), rel = this.vista === "relatorio", painel = p.dados.mostrar_painel !== false, urg = tarefasDoAlerta(p.tarefas, this.hoje).length;
    document.title = `${nome} · ${MARCA}`;
    const aba = (v, t, ...desenho) => h("button", { type: "button", id: `aba-${v}`, "aria-current": this.vista === v ? "page" : null, onclick: () => this.irPara(v) }, s("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, desenho.map((x) => s("path", { d: x }))), t);
    raiz.replaceChildren(
      h("header", { class: "topo" }, h("img", { src: "icones/logo-192.png", alt: "" }), h("div", { class: "titulo" }, h("h1", {}, MARCA), h("p", { class: "suave pequeno" }, legenda("dia", this.hoje))), this.sinal(),
        !rel && bt(painel ? "Ocultar painel" : "Ver painel", () => { p.opcao("mostrar_painel", !painel); this.desenhar(); }, "so-grande", { id: "bt-painel" }),
        bt(rel ? "Fechar relatório" : "Relatórios", () => this.irPara(rel ? "tarefas" : "relatorio"), "so-grande", { id: "bt-rel" }),
        h("button", { type: "button", id: "bt-perfil", "aria-label": `Perfil: ${nome}`, onclick: () => this.menuPerfil() }, foto(d.fotoDe(p.reg), 38))),
      ...(urg ? [h("button", { type: "button", class: "faixa", id: "faixa", onclick: () => abrirAlerta(this) }, h("span", {}, plural(urg, "tarefa pede atenção", "tarefas pedem atenção")), h("span", {}, "Ver alerta"))] : []),
      h("main", { class: `corpo ${rel ? "" : painel ? "com-painel" : "so-lista"}`, "data-vista": this.vista }, rel ? telaRelatorios(this) : [telaListas(this), (painel || this.vista === "painel") && telaPainel(this)]),
      h("nav", { class: "abas", "aria-label": "Seções" }, aba("tarefas", "Tarefas", "M9 6h11M9 12h11M9 18h11", "M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"), aba("painel", "Painel", "M5 20V11M12 20V4M19 20v-6"), aba("relatorio", "Relatórios", "M6 3h9l4 4v14H6zM9 12h7M9 16h7")));
    scrollTo(0, y);
    if (foco && !aberto) { const e = document.getElementById(foco); if (e) { e.focus({ preventScroll: true }); if (sel != null && e.setSelectionRange) try { e.setSelectionRange(sel, sel); } catch { /* campo sem seleção */ } } }
  },
  vigiar() {
    if (document.hidden) return;
    const h0 = hojeLocal();
    if (h0 !== this.hoje) { this.hoje = h0; if (this.perfil) { this.fila = []; this.desenhar(); this.novidades(); } }
    if (sinc.usaDrive() && google.temAcesso() && Date.now() - ultimaBusca > 60000) { ultimaBusca = Date.now(); sinc.agendar(0); }
  },
};

let instalar = null, ultimaBusca = 0;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); instalar = e; });
sinc.aoSincronizar((chegouAlgo) => {
  if (sinc.estado.aviso) { torrada(sinc.estado.aviso); sinc.estado.aviso = ""; }
  if (!app.perfil) { if (chegouAlgo || app.procurando) if (!document.activeElement?.matches("input")) app.irEntrada(); return; }
  if (!chegouAlgo) return document.querySelector(".sinc")?.replaceWith(app.sinal());
  if (!app.perfil.recarregar()) { torrada("Este perfil foi apagado do Drive."); return app.irEntrada(); }
  app.desenhar();
});
addEventListener("storage", (e) => { if (app.perfil && e.key === d.chaveDoArmazem(app.perfil.contaId, app.perfil.chave)) app.perfil.recarregar() ? app.desenhar() : app.irEntrada(); });
addEventListener("online", () => sinc.agendar(0));
document.addEventListener("visibilitychange", () => { ultimaBusca = 0; app.vigiar(); });
addEventListener("beforeunload", (e) => { if (sinc.temPendencias() && google.temAcesso() && navigator.onLine) e.preventDefault(); });
setInterval(() => app.vigiar(), 20000);

if (google.googleLigado()) google.prepararGoogle().catch(() => {});
if ("serviceWorker" in navigator && !PREVIA && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
app.limparApagados();
app.irEntrada();
if (sinc.usaDrive()) sinc.agendar(0);
