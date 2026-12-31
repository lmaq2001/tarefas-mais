// Perfis e tarefas. Cada perfil é um documento no mesmo formato do Tarefas+ de computador, guardado neste
// navegador e, quando há conta conectada, em um arquivo próprio no Google Drive da pessoa.
import { AVATARES, LISTAS } from "./configuracoes.js";
import { agoraLocal, dataValida, fimDoPeriodo, inicioDoPeriodo } from "./datas.js";
import { prioridade } from "./calculos.js";

// ---------- Navegador (com reserva em memória, para janelas que bloqueiam o armazenamento) ----------
const memoria = new Map();
export const guarda = {
  ler(k) { try { const v = localStorage.getItem(k); return JSON.parse(v ?? memoria.get(k) ?? "null"); } catch { return JSON.parse(memoria.get(k) ?? "null"); } },
  gravar(k, v) {
    const s = JSON.stringify(v);
    try { localStorage.setItem(k, s); memoria.delete(k); return true; } catch { memoria.set(k, s); return false; }
  },
  apagar(k) { memoria.delete(k); try { localStorage.removeItem(k); } catch { /* bloqueado: já saiu da memória */ } },
  chaves(prefixo) {
    let l = []; try { l = Object.keys(localStorage); } catch { /* bloqueado */ }
    return [...new Set([...l, ...memoria.keys()])].filter((k) => k.startsWith(prefixo));
  },
};

// ---------- Conta em uso ("local" = só neste navegador) ----------
export const conta = {
  atual: () => guarda.ler("tplus.conta"),                 // { id, email } ou null
  usar: (c) => (c ? guarda.gravar("tplus.conta", c) : guarda.apagar("tplus.conta")),
};
const prefixo = (id) => `tplus.${id}.perfil.`;
export const todosRegistros = (id) => guarda.chaves(prefixo(id)).map((k) => guarda.ler(k)).filter(Boolean);
export const registros = (id) => todosRegistros(id).filter((r) => !r.apagar)
  .sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), "pt-BR", { sensitivity: "base" }));
export const lerRegistro = (id, chave) => guarda.ler(prefixo(id) + chave);
export const gravarRegistro = (id, r) => guarda.gravar(prefixo(id) + r.chave, r);
export const apagarRegistro = (id, chave) => guarda.apagar(prefixo(id) + chave);

// Excluir um perfil: ele some na hora, mas só é apagado de fato depois do tempo de desfazer.
export const TEMPO_DESFAZER = 12000;
export function marcarParaApagar(id, chave, quando = Date.now()) {
  const r = lerRegistro(id, chave);
  if (r) gravarRegistro(id, { ...r, apagar: quando });
}
export function desmarcarApagar(id, chave) {
  const r = lerRegistro(id, chave); if (!r) return false;
  delete r.apagar; gravarRegistro(id, r); return true;
}
export const vencidosParaApagar = (id) => todosRegistros(id).filter((r) => r.apagar && Date.now() - r.apagar >= TEMPO_DESFAZER);
export const chaveDoArmazem = (id, chave) => prefixo(id) + chave;

export const nomeDe = (r) => r.dados.perfil?.nome || "Perfil";
export const fotoDe = (r) => (AVATARES.some(([f]) => f === r.dados.perfil?.foto) ? r.dados.perfil.foto : AVATARES[0][0]);
export const pendentesDe = (r) => r.dados.tarefas.filter((t) => !t.concluida_em && !t.cancelada_em).length;

export function conferirNome(id, nome, menos) {
  if (!nome) return "Escreva um nome para o perfil.";
  const igual = (a, b) => a.toLocaleLowerCase("pt-BR") === b.toLocaleLowerCase("pt-BR");
  return registros(id).some((r) => r.chave !== menos && igual(nomeDe(r), nome)) ? "Já existe um perfil com esse nome." : null;
}
const novaChave = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
export function criarRegistro(id, nome, foto, dados = { tarefas: [] }) {
  const r = { chave: novaChave(), drive: null, versaoDrive: null, sujo: true, mudancas: 1,
    dados: { ...dados, perfil: { nome, foto }, opcoes_em: Date.now() } };
  gravarRegistro(id, r);
  return r;
}

// Confere um arquivo vindo do Drive ou importado. Devolve os dados ou explica o problema.
export function validar(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.tarefas)) throw new Error("O arquivo não é um perfil do Tarefas+.");
  const ids = new Set();
  for (const t of d.tarefas) {
    const erro = (m) => new Error(`O arquivo tem uma tarefa com erro (${m}) e não foi usado.`);
    if (!t || !Number.isSafeInteger(t.id) || ids.has(t.id)) throw erro("número repetido ou inválido");
    if (typeof t.texto !== "string" || !LISTAS.some(([l]) => l === t.lista)) throw erro("texto ou lista");
    if (!dataValida(t.periodo) || typeof t.criada_em !== "string") throw erro("data");
    for (const c of ["concluida_em", "prazo", "iniciada_em", "cancelada_em"]) if (t[c] != null && !dataValida(t[c])) throw erro("data");
    if (t.historico != null && !(Array.isArray(t.historico) && t.historico.every((p) => dataValida(p.periodo) && dataValida(p.ate)))) throw erro("histórico");
    ids.add(t.id);
  }
  return d;
}

/* Junta duas cópias do mesmo perfil que mudaram em aparelhos diferentes: para cada tarefa vale a alteração mais
   recente; o que foi excluído em um não volta pelo outro. "b" (a cópia do Drive) vence nos empates. */
export function juntar(a, b) {
  const excluidas = { ...a.excluidas };
  for (const [id, q] of Object.entries(b.excluidas || {})) excluidas[id] = Math.max(q, excluidas[id] || 0);
  const porId = new Map(a.tarefas.map((t) => [t.id, t]));
  for (const t of b.tarefas) { const x = porId.get(t.id); if (!x || (t.mod || 0) >= (x.mod || 0)) porId.set(t.id, t); }
  const maior = (x, y) => ((x || "") > (y || "") ? x : y);
  const vistos = {};
  for (const v of ["semana", "mes", "ano"]) { const m = maior(a.relatorios_vistos?.[v], b.relatorios_vistos?.[v]); if (m) vistos[v] = m; }
  const base = (a.opcoes_em || 0) > (b.opcoes_em || 0) ? { ...b, ...a } : { ...a, ...b };
  const d = { ...base, tarefas: [...porId.values()].filter((t) => !(excluidas[t.id] >= (t.mod || 0))), excluidas, relatorios_vistos: vistos };
  const alerta = maior(a.alerta_visto, b.alerta_visto);
  if (alerta) d.alerta_visto = alerta;
  return d;
}

// ---------- O perfil aberto ----------
export class Perfil {
  constructor(contaId, chave, aoMudar) { this.contaId = contaId; this.chave = chave; this.aoMudar = aoMudar; this.recarregar(); }
  recarregar() { const r = lerRegistro(this.contaId, this.chave); if (!r || r.apagar) return false; this.reg = r; return true; }
  get dados() { return this.reg.dados; }
  get tarefas() { return this.reg.dados.tarefas; }
  // Toda mudança relê a cópia guardada, para duas abas abertas não apagarem o trabalho uma da outra.
  mudar(fazer) {
    this.recarregar();
    fazer(this.dados);
    this.reg.sujo = true; this.reg.mudancas = (this.reg.mudancas || 0) + 1;
    this.salvoAqui = gravarRegistro(this.contaId, this.reg);
    this.aoMudar?.();
  }
  achar(id) { return this.tarefas.find((t) => t.id === id); }
  alterar(id, campos) { this.mudar(() => { const t = this.achar(id); if (t) Object.assign(t, campos, { mod: Date.now() }); }); }
  opcao(chave, valor) { if (JSON.stringify(this.dados[chave]) !== JSON.stringify(valor)) this.mudar((d) => { d[chave] = valor; d.opcoes_em = Date.now(); }); }

  adicionar({ texto, lista, prioridade: p = "media", periodo, prazo = null, iniciada = null }, hoje) {
    // Número com a hora mais um sorteio: dois aparelhos sem internet não criam o mesmo.
    const id = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), ...this.tarefas.map((t) => t.id + 1));
    this.mudar((d) => d.tarefas.push({ id, texto, lista, prioridade: p, periodo: periodo || inicioDoPeriodo(lista, hoje), prazo,
      criada_em: agoraLocal(), iniciada_em: iniciada, concluida_em: null, mod: Date.now() }));
    return id;
  }
  // Pendentes primeiro, da mais atual para a mais antiga. Agendadas esperam a data; concluídas somem quando o período vira.
  listar(lista, hoje) {
    const ini = inicioDoPeriodo(lista, hoje);
    return this.tarefas.filter((t) => t.lista === lista && !t.cancelada_em && (t.periodo <= hoje || t.iniciada_em || t.concluida_em)
      && (!t.concluida_em || t.concluida_em >= ini))
      .sort((a, b) => !!a.concluida_em - !!b.concluida_em || (a.periodo < b.periodo ? 1 : a.periodo > b.periodo ? -1 : b.id - a.id));
  }
  proximas(hoje) {
    return this.tarefas.filter((t) => t.periodo > hoje && !t.concluida_em && !t.cancelada_em && !t.iniciada_em)
      .sort((a, b) => (a.periodo < b.periodo ? -1 : a.periodo > b.periodo ? 1 : a.id - b.id));
  }
  pendentesPorPrioridade(hoje) {
    const n = { todas: 0, alta: 0, media: 0, baixa: 0 };
    for (const t of [...this.listar("dia", hoje), ...this.listar("semana", hoje), ...this.listar("mes", hoje), ...this.proximas(hoje)])
      if (!t.concluida_em) { n.todas++; n[prioridade(t)]++; }
    return n;
  }
  marcar(id, feita, hoje) { this.alterar(id, { concluida_em: feita ? hoje : null }); }
  iniciar(id, hoje) { this.alterar(id, { iniciada_em: this.achar(id)?.iniciada_em ? null : hoje }); }
  cancelar(id, hoje) { this.alterar(id, { cancelada_em: hoje }); }
  // Muda lista, período ou prazo guardando o plano anterior, para os relatórios não esquecerem atrasos.
  replanejar(id, hoje, mudancas) {
    const t = this.achar(id); if (!t) return;
    const antes = { lista: t.lista, periodo: t.periodo, prazo: t.prazo ?? null }, novo = { ...antes, ...mudancas };
    if (Object.keys(antes).every((k) => antes[k] === novo[k])) return;
    // Horário marcado no calendário do computador: a do dia acompanha a data; as outras perdem o horário se saírem do período.
    if (t.agenda && (antes.lista !== novo.lista || antes.periodo !== novo.periodo)) {
      const dentro = t.agenda.dia >= novo.periodo && t.agenda.dia <= fimDoPeriodo(novo.lista, novo.periodo);
      mudancas = { ...mudancas, agenda: novo.lista === "dia" ? { ...t.agenda, dia: novo.periodo } : dentro ? t.agenda : null };
    }
    this.alterar(id, { ...mudancas, historico: [...(t.historico || []), { ...antes, ate: hoje }] });
  }
  passar(id, hoje) {
    const t = this.achar(id); if (!t) return;
    this.replanejar(id, hoje, { periodo: inicioDoPeriodo(t.lista, hoje), prazo: t.prazo && t.prazo >= hoje ? t.prazo : null });
  }
  excluir(id) { this.mudar((d) => { d.tarefas = d.tarefas.filter((t) => t.id !== id); d.excluidas = { ...d.excluidas, [id]: Date.now() }; }); }
  copiar(ids) { return ids.map((id) => this.achar(id)).filter(Boolean).map((t) => structuredClone(t)); }
  restaurar(copias) {
    this.mudar((d) => {
      const ids = new Set(copias.map((t) => t.id)), agora = Date.now() + 1;
      d.tarefas = [...d.tarefas.filter((t) => !ids.has(t.id)), ...copias.map((t) => ({ ...t, mod: agora }))];
      for (const id of ids) if (d.excluidas) delete d.excluidas[id];
    });
  }
}
