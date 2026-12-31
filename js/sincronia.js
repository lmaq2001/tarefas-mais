// Mantém iguais a cópia deste navegador e a do Drive. O navegador é gravado na hora; o Drive, logo depois.
import * as g from "./google.js";
import { apagarRegistro, conta, criarRegistro, gravarRegistro, juntar, lerRegistro, nomeDe, registros, TEMPO_DESFAZER, todosRegistros, validar, vencidosParaApagar } from "./dados.js";

export const estado = { fase: "parado", quando: null, erro: "" }; // parado | enviando | salvo | reconectar | semrede | erro
let ouvinte = () => {}, relogio = null, rodando = null, deNovo = false;
export const aoSincronizar = (f) => { ouvinte = f; };
const mudar = (fase, erro = "") => { estado.fase = fase; estado.erro = erro; if (fase === "salvo") estado.quando = new Date(); ouvinte(false); };

export function agendar(espera = 1200) {
  if (!usaDrive()) return;
  if (estado.fase === "salvo" && temPendencias()) mudar("enviando"); // não diz "salvo" antes da hora
  clearTimeout(relogio); relogio = setTimeout(sincronizar, espera);
}
export const usaDrive = () => { const c = conta.atual(); return !!c && c.id !== "local"; };
export const temPendencias = () => usaDrive() && todosRegistros(conta.atual().id).some((r) => r.sujo || r.apagar);

export const terminar = async () => { clearTimeout(relogio); deNovo = false; await rodando; };

export function sincronizar() {
  if (!usaDrive()) return Promise.resolve();
  if (rodando) { deNovo = true; return rodando; }
  rodando = passar().finally(() => { rodando = null; if (deNovo) { deNovo = false; agendar(300); } });
  return rodando;
}

async function passar() {
  const id = conta.atual().id;
  if (!g.temAcesso()) return mudar("reconectar");
  mudar("enviando");
  try {
    // Nunca mistura contas: se a janela do Google entrou com outra, nada é lido nem enviado por aqui.
    const quem = await g.quemEntrou();
    if (quem.id !== id) { g.esquecerAcesso(); return mudar("reconectar", `Entre com ${conta.atual().email}.`); }
    let mudou = false;
    for (const r of vencidosParaApagar(id)) { if (r.drive) await g.mandarParaLixeira(r.drive); apagarRegistro(id, r.chave); }
    const remotos = await g.listarArquivos(), porChave = new Map(remotos.map((a) => [a.appProperties.chave, a]));
    for (const a of remotos) if (!lerRegistro(id, a.appProperties.chave)) {
      const real = await g.verArquivo(a.id); if (!real || real.trashed) continue; // a lista ainda não soube da exclusão
      let dados; try { dados = validar(await g.baixar(a.id)); } catch (e) { if (e.status || e instanceof g.PrecisaEntrar) throw e; estado.aviso = `${a.name}: ${e.message}`; continue; }
      gravarRegistro(id, { chave: a.appProperties.chave, drive: a.id, versaoDrive: a.version, sujo: false, mudancas: 0, dados }); mudou = true;
    }
    for (const { chave } of registros(id)) mudou = (await umPerfil(id, chave, porChave.get(chave))) || mudou;
    if (conta.atual()?.id !== id) return;
    mudar(registros(id).some((r) => r.sujo) ? "enviando" : "salvo");
    if (estado.fase === "enviando") agendar(300);
    if (todosRegistros(id).some((r) => r.apagar)) agendar(TEMPO_DESFAZER + 500);
    if (mudou) ouvinte(true);
  } catch (e) {
    if (e instanceof g.PrecisaEntrar) mudar("reconectar");
    else if (!navigator.onLine || e instanceof TypeError) mudar("semrede");
    else { g.esquecerPasta(); mudar("erro", e.message); agendar(30000); }
  }
}

async function umPerfil(id, chave, remoto) {
  let r = lerRegistro(id, chave), mudou = false;
  if (!r) return false;
  if (!remoto && r.drive) { // a lista do Drive pode atrasar: só acredita que sumiu depois de perguntar pelo arquivo
    remoto = await g.verArquivo(r.drive);
    if (!remoto || remoto.trashed) {
      if (!r.sujo) { apagarRegistro(id, chave); return true; }
      r = lerRegistro(id, chave); r.drive = null; remoto = null; gravarRegistro(id, r);
    }
  }
  if (remoto && remoto.version !== r.versaoDrive) {
    const vindo = validar(await g.baixar(remoto.id));
    r = lerRegistro(id, chave); // pode ter mudado aqui enquanto baixava
    if (!r) return false;
    r.dados = r.sujo ? juntar(r.dados, vindo) : vindo;
    r.drive = remoto.id; r.versaoDrive = remoto.version; gravarRegistro(id, r); mudou = true;
  }
  if (r.sujo) {
    const n = r.mudancas, nome = `${nomeDe(r)}.json`;
    const a = r.drive ? await g.atualizar(r.drive, r.dados, nome) : await g.criar(chave, r.dados, nome);
    const agora = lerRegistro(id, chave); if (!agora) return mudou;
    agora.drive = a.id; agora.versaoDrive = a.version; agora.sujo = agora.mudancas !== n; gravarRegistro(id, agora);
  }
  return mudou;
}

// Leva os perfis criados sem conta para a conta recém-conectada, sem repetir nomes.
export function levarLocais(id) {
  const nomes = new Set(registros(id).map(nomeDe));
  for (const r of registros("local")) {
    let nome = nomeDe(r), n = 2;
    while (nomes.has(nome)) nome = `${nomeDe(r)} ${n++}`;
    nomes.add(nome); criarRegistro(id, nome, r.dados.perfil.foto, r.dados); apagarRegistro("local", r.chave);
  }
}
