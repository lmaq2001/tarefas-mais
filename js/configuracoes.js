// Ajustes do app. É aqui que se personaliza.

// ===== PREENCHA PARA LIGAR O GOOGLE DRIVE (passo a passo no GUIA.md) =====
// Não é uma senha: este código pode ficar visível na página.
export const CLIENTE_GOOGLE = "";

export const VERSAO = "web beta4";
export const MARCA = "Tarefas+";

// ===== O QUE VOCÊ PODE MUDAR =====
export const SEMANA_COMECA_NO_DOMINGO = false;
export const PESO_CONCLUSAO = 70, PESO_PRAZO = 30;            // score: a soma deve ser 100
export const AVISAR_ANTES = { alta: 7, media: 3, baixa: 1 };  // alerta: dias de antecedência
export const PESO_NA_ORDEM = { alta: 3, media: 1, baixa: 0 }; // alerta: dias que cada prioridade "ganha" na fila

export const PRIORIDADES = [["alta", "Alta"], ["media", "Média"], ["baixa", "Baixa"]];
export const LISTAS = [["dia", "Hoje"], ["semana", "Esta semana"], ["mes", "Este mês"]];
export const AVATARES = [["ninja", "Ninja"], ["samurai", "Samurai"], ["maga", "Maga"], ["mecha", "Robô"], ["raposa", "Raposa"],
  ["gato", "Gato"], ["dragao", "Dragão"], ["oni", "Oni"], ["piloto", "Piloto"], ["dj", "DJ"],
  ["guerreira", "Guerreira"], ["alquimista", "Alquimista"], ["elfo", "Elfo"], ["espirito", "Espírito"], ["astronauta", "Astronauta"]];
export const MESES = "jan fev mar abr mai jun jul ago set out nov dez".split(" ");
export const MESES_LONGOS = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");
export const DIAS = "segunda terça quarta quinta sexta sábado domingo".split(" ");
export const PERIODOS = {
  semana: { nome: "Semana", agora: "Como está a semana até agora", passado: "Como foi a semana passada", outro: "Relatório da semana", feitas: "Executadas na semana" },
  mes: { nome: "Mês", agora: "Como está o mês até agora", passado: "Como foi o mês passado", outro: "Relatório do mês", feitas: "Executadas no mês" },
  ano: { nome: "Ano", agora: "Como está o ano até agora", passado: "Como foi o ano passado", outro: "Relatório do ano", feitas: "Executadas no ano" },
};
