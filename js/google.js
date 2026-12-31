// Login do Google e leitura/gravação no Drive. A permissão pedida (drive.file) só alcança arquivos criados por este app.
import { CLIENTE_GOOGLE, MARCA } from "./configuracoes.js";

const ESCOPO = "https://www.googleapis.com/auth/drive.file";
const API = "https://www.googleapis.com/drive/v3", ENVIO = "https://www.googleapis.com/upload/drive/v3";
let token = null, carregando = null;

export class PrecisaEntrar extends Error { constructor() { super("Entre de novo na sua conta Google."); } }
export const googleLigado = () => !!CLIENTE_GOOGLE;

// O acesso dura cerca de uma hora. Fica só nesta aba, para sobreviver a um recarregamento.
try { const t = JSON.parse(sessionStorage.getItem("tplus.token")); if (t?.ate > Date.now()) token = t; } catch { /* sem sessão guardada */ }
export const temAcesso = () => !!token && token.ate > Date.now();
export function esquecerAcesso() { token = null; try { sessionStorage.removeItem("tplus.token"); } catch { /* bloqueado */ } }

export function prepararGoogle() {
  if (!googleLigado()) return Promise.reject(new Error("O Google Drive ainda não foi configurado."));
  carregando ??= new Promise((ok, falha) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => ok();
    s.onerror = () => { carregando = null; s.remove(); falha(new Error("Não consegui falar com o Google. Confira a internet.")); };
    document.head.append(s);
  });
  return carregando;
}
export const googlePronto = () => !!window.google?.accounts?.oauth2;

// Precisa ser chamada direto de um clique: o Google abre uma janelinha, e o navegador a bloqueia fora disso.
export function entrarNoGoogle(email) {
  return new Promise((ok, falha) => {
    const cliente = google.accounts.oauth2.initTokenClient({
      client_id: CLIENTE_GOOGLE, scope: ESCOPO, login_hint: email || undefined, prompt: email ? "" : "select_account",
      callback: (r) => {
        if (r.error) return falha(new Error(r.error === "access_denied" ? "Você não autorizou o acesso ao Drive." : "O Google recusou a entrada. Tente de novo."));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, ESCOPO)) return falha(new Error("Para guardar suas tarefas, marque a permissão do Google Drive na janela do Google."));
        token = { valor: r.access_token, ate: Date.now() + (Number(r.expires_in) - 60) * 1000 };
        try { sessionStorage.setItem("tplus.token", JSON.stringify(token)); } catch { /* vale só até recarregar */ }
        ok();
      },
      error_callback: (e) => falha(new Error(e?.type === "popup_failed_to_open" ? "O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo."
        : "A janela do Google foi fechada antes de terminar.")),
    });
    cliente.requestAccessToken();
  });
}

async function chamar(url, opcoes = {}) {
  if (!temAcesso()) throw new PrecisaEntrar();
  const r = await fetch(url, { ...opcoes, headers: { ...opcoes.headers, Authorization: `Bearer ${token.valor}` } });
  if (r.status === 401) { esquecerAcesso(); throw new PrecisaEntrar(); }
  if (!r.ok) { const e = new Error(`O Drive respondeu com erro ${r.status}.`); e.status = r.status; throw e; }
  return r;
}
const json = async (...a) => (await chamar(...a)).json();
const CAMPOS = "id,name,modifiedTime,version,trashed,appProperties";

export async function quemEntrou() {
  const { user } = await json(`${API}/about?fields=user(permissionId,emailAddress)`);
  return { id: user.permissionId, email: user.emailAddress };
}
export async function listarArquivos() {
  const q = encodeURIComponent("trashed=false and appProperties has { key='tplus' and value='perfil' }"), lista = [];
  let pagina = "";
  do {
    const r = await json(`${API}/files?q=${q}&pageSize=100&spaces=drive&fields=nextPageToken,files(${CAMPOS})${pagina && `&pageToken=${encodeURIComponent(pagina)}`}`);
    lista.push(...r.files); pagina = r.nextPageToken || "";
  } while (pagina);
  return lista;
}
export async function verArquivo(id) {
  try { return await json(`${API}/files/${encodeURIComponent(id)}?fields=${CAMPOS}`); } catch (e) { if (e.status === 404) return null; throw e; }
}
export const baixar = (id) => json(`${API}/files/${encodeURIComponent(id)}?alt=media`);
export const atualizar = (id, dados, nome) => enviar(`${ENVIO}/files/${encodeURIComponent(id)}`, "PATCH", { name: nome }, dados);

// Vai para a lixeira do Drive, de onde a pessoa ainda pode recuperar.
export async function mandarParaLixeira(id) {
  try { await json(`${API}/files/${encodeURIComponent(id)}?fields=id`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) }); } catch (e) { if (e.status !== 404) throw e; }
}

let pasta = null;
async function acharPasta() {
  if (pasta) return pasta;
  const q = encodeURIComponent("trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='tplus' and value='pasta' }");
  const r = await json(`${API}/files?q=${q}&orderBy=createdTime&spaces=drive&fields=files(id)`);
  pasta = r.files[0]?.id || (await json(`${API}/files?fields=id`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: MARCA, mimeType: "application/vnd.google-apps.folder", appProperties: { tplus: "pasta" } }) })).id;
  return pasta;
}
export const esquecerPasta = () => { pasta = null; };
export async function criar(chave, dados, nome) {
  return enviar(`${ENVIO}/files`, "POST", { name: nome, parents: [await acharPasta()], mimeType: "application/json", appProperties: { tplus: "perfil", chave } }, dados);
}
function enviar(url, method, meta, dados) {
  const corte = `tplus${Math.random().toString(36).slice(2)}`;
  const body = new Blob([`--${corte}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${corte}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(dados, null, 2)}\r\n--${corte}--`]);
  return json(`${url}?uploadType=multipart&fields=${CAMPOS}`, { method, headers: { "Content-Type": `multipart/related; boundary=${corte}` }, body });
}
