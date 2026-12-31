// Aviso sobre os dados, conexão com o Google Drive e escolha de perfil.
import { AVATARES, MARCA, VERSAO } from "./configuracoes.js";
import * as d from "./dados.js";
import { googleLigado } from "./google.js";
import { estado, usaDrive } from "./sincronia.js";
import { plural } from "./datas.js";
import { bt, foto, h, torrada } from "./ui.js";

const moldura = (titulo, nota, ...corpo) => h("main", { class: "entrada" }, h("div", { class: "marca" }, h("img", { src: "icones/logo-192.png", alt: "" }), MARCA), h("h1", {}, titulo), h("p", { class: "suave" }, nota), corpo,
  h("p", { class: "rodape" }, h("a", { class: "elo", href: "privacidade.html" }, "Como seus dados são tratados"), ` · versão ${VERSAO}`));

export function telaAviso(app) {
  const item = (t, x) => h("div", {}, h("dt", {}, t), h("dd", {}, x));
  return moldura("Suas tarefas, no seu Google Drive", "Leia antes de conectar a sua conta",
    h("section", { class: "cartao aviso" }, h("dl", {},
      item("Onde ficam", "Em uma pasta chamada “Tarefas+” no seu próprio Google Drive, com um arquivo para cada perfil. Não existe servidor do app guardando seus dados."),
      item("O que o app pode ver", "Só os arquivos que ele mesmo cria. Suas fotos, documentos e outros arquivos do Drive ficam fora do alcance dele."),
      item("Quem tem acesso", "Só você e quem usar a sua conta Google. Quem lhe passou o link do app não vê suas tarefas."),
      item("Neste aparelho", "Fica uma cópia, para abrir rápido e funcionar sem internet. Os perfis não têm senha: em aparelho compartilhado, use “Sair da conta” ao terminar."),
      item("Se mudar de ideia", "Você pode apagar a pasta no Drive e retirar a permissão na página de segurança da sua conta Google.")),
      h("div", { class: "pilha" }, bt(googleLigado() ? "Entendi, continuar com o Google" : "Google Drive ainda não configurado", (e) => app.conectar(e.currentTarget), "forte", { disabled: !googleLigado(), id: "conectar" }),
        bt("Testar sem conta, só neste navegador", () => { d.conta.usar({ id: "local" }); app.irEntrada(); }, "fundo", { id: "sem-conta" }),
        h("p", { class: "suave pequeno" }, "Sem conta, as tarefas não vão para outro aparelho e somem se os dados do navegador forem apagados."))));
}

export function telaPerfis(app, editar) {
  const c = d.conta.atual(), lista = d.registros(c.id), ultimo = d.guarda.ler(`tplus.${c.id}.ultimo`);
  const local = !usaDrive(), arquivo = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: (e) => importar(e.target) });
  async function importar(campo) {
    const f = campo.files[0]; campo.value = "";
    if (!f) return;
    try {
      const dados = d.validar(JSON.parse(await f.text()));
      const base = String(dados.perfil?.nome || f.name.replace(/\.json$/i, "")).slice(0, 20); let nome = base, n = 2;
      while (d.conferirNome(c.id, nome)) nome = `${base} ${n++}`;
      d.criarRegistro(c.id, nome, AVATARES.some(([a]) => a === dados.perfil?.foto) ? dados.perfil.foto : AVATARES[0][0], dados);
      app.mudou(); app.irEntrada(); torrada(`Perfil “${nome}” importado com ${plural(dados.tarefas.length, "tarefa", "tarefas")}.`);
    } catch (e) { torrada(e instanceof SyntaxError ? "O arquivo não é um perfil do Tarefas+." : e.message); }
  }
  const pe = h("div", { class: "pilha", style: { justifyItems: "center" } }, h("p", { class: "suave pequeno" }, local ? "Usando só este navegador, sem conta" : `Conta: ${c.email}`),
    h("div", { class: "pe", style: { justifyContent: "center" } }, bt("Importar arquivo de perfil", () => arquivo.click(), "", { id: "importar" }), arquivo,
      local ? (googleLigado() && bt("Conectar ao Google Drive", () => { d.conta.usar(null); app.irEntrada(); }, "medio")) : bt("Sair da conta", () => app.sairDaConta(), "", { id: "sair-conta" })));

  if (editar || app.criando || (!lista.length && !app.procurando)) return moldura(editar ? "Editar perfil" : "Criar perfil", editar ? "O nome e a foto mudam; as tarefas continuam as mesmas" : "Só o nome e uma foto, sem senha", formulario(app, c, editar, lista.length > 0), !editar && pe);
  if (!lista.length) return moldura("Procurando seus perfis", estado.fase === "semrede" ? "Sem internet no momento" : "Lendo a pasta “Tarefas+” do seu Drive…", pe);
  return moldura("Quem está usando?", "Cada perfil tem suas próprias tarefas", h("div", { class: "perfis" }, lista.map((r) => h("button", { type: "button", class: `cartao perfil ${r.chave === ultimo ? "recente" : ""}`, onclick: () => app.entrar(r.chave) },
    foto(d.fotoDe(r), 72), h("b", {}, d.nomeDe(r)), h("span", { class: "suave pequeno" }, plural(d.pendentesDe(r), "pendente", "pendentes")))),
    h("button", { type: "button", class: "cartao perfil", id: "novo-perfil", onclick: () => { app.criando = true; app.irEntrada(); } }, h("span", { class: "mais", "aria-hidden": "true" }, "+"), h("b", {}, "Novo perfil"))), pe);
}

function formulario(app, c, editar, temOutros) {
  const reg = editar && d.lerRegistro(c.id, editar), atual = reg ? d.fotoDe(reg) : AVATARES[0][0];
  const aviso = h("p", { class: "suave pequeno", "aria-live": "polite" }, "Por exemplo: Pessoal ou Empresa");
  const nome = h("input", { class: "campo", id: "nome-perfil", maxlength: 24, autocomplete: "off", value: reg ? d.nomeDe(reg) : "", placeholder: "Nome do perfil", "aria-label": "Nome do perfil", style: { textAlign: "center" } });
  const fotos = h("fieldset", { class: "fotos", "aria-label": "Foto de perfil" }, AVATARES.map(([cod, titulo]) => h("label", { title: titulo, class: cod === atual ? "sim" : "" },
    h("input", { type: "radio", name: "foto", value: cod, checked: cod === atual, "aria-label": titulo, onchange: (e) => { fotos.querySelectorAll("label").forEach((l) => l.classList.toggle("sim", l.contains(e.target))); } }), foto(cod))));
  return h("form", { class: "cartao criar", onsubmit: (e) => {
    e.preventDefault();
    const texto = nome.value.trim().replace(/\s+/g, " "), problema = d.conferirNome(c.id, texto, editar), escolhida = fotos.querySelector("input:checked").value;
    if (problema) { aviso.textContent = problema; aviso.className = "atraso pequeno"; return nome.focus(); }
    let chave = editar;
    if (editar) new d.Perfil(c.id, editar, () => app.mudou()).opcao("perfil", { nome: texto, foto: escolhida });
    else { chave = d.criarRegistro(c.id, texto, escolhida).chave; app.mudou(); }
    app.criando = false; app.entrar(chave);
  } }, nome, aviso, fotos, h("div", { class: "pe", style: { justifyContent: "center" } }, temOutros && bt("Voltar", () => { app.criando = false; editar ? app.entrar(editar) : app.irEntrada(); }, "fundo"), editar && bt("Excluir perfil", () => app.excluirPerfil(editar), "perigo"), h("button", { type: "submit", class: "bt forte" }, editar ? "Salvar" : "Criar e entrar")));
}
