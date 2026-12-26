import { formatMoeda, formatPlaca, formatNumero, ROTULO_SERVICO, somenteDigitos } from "./formato";
import { formatData, hm } from "./datas";

/** Monta link wa.me (sem API oficial). Números brasileiros recebem DDI 55. */
export function linkWhatsApp(numero: string | null | undefined, texto: string) {
  let d = somenteDigitos(numero);
  if (d.length === 10 || d.length === 11) d = "55" + d;
  const base = d ? `https://wa.me/${d}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(texto)}`;
}

export function primeiroNome(nome: string) {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

export function msgConfirmacaoAgendamento(p: {
  oficina: string;
  cliente: string;
  dataHora: Date;
  servico: string;
  veiculo?: string | null;
  endereco?: string | null;
}) {
  return [
    `Olá, ${primeiroNome(p.cliente)}! 👋`,
    `Seu agendamento na *${p.oficina}* está marcado:`,
    ``,
    `📅 ${formatData(p.dataHora)} às ${hm(p.dataHora)}`,
    `🔧 ${ROTULO_SERVICO[p.servico] ?? p.servico}`,
    p.veiculo ? `🚗 ${p.veiculo}` : null,
    p.endereco ? `📍 ${p.endereco}` : null,
    ``,
    `Pode confirmar respondendo *SIM*? Se precisar remarcar, é só avisar.`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function msgOrcamento(p: {
  oficina: string;
  cliente: string;
  numero: number;
  veiculo: string;
  placa: string;
  itens: { descricao: string; quantidade: number; total: number }[];
  desconto: number;
  total: number;
  link: string;
}) {
  const linhas = p.itens.map(
    (i) => `• ${i.descricao}${i.quantidade !== 1 ? ` (${formatNumero(i.quantidade)}x)` : ""} — ${formatMoeda(i.total)}`,
  );
  return [
    `Olá, ${primeiroNome(p.cliente)}! Aqui é da *${p.oficina}*.`,
    `Segue o orçamento da OS nº ${p.numero} — ${p.veiculo} (${formatPlaca(p.placa)}):`,
    ``,
    ...linhas,
    p.desconto > 0 ? `Desconto: -${formatMoeda(p.desconto)}` : null,
    ``,
    `*Total: ${formatMoeda(p.total)}*`,
    ``,
    `✅ Para aprovar e acompanhar o serviço, acesse:`,
    p.link,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function msgAcompanhamento(p: { oficina: string; cliente: string; numero: number; status: string; link: string }) {
  return [
    `Olá, ${primeiroNome(p.cliente)}! Aqui é da *${p.oficina}*.`,
    `Status da OS nº ${p.numero}: *${p.status}*.`,
    `Acompanhe em tempo real: ${p.link}`,
  ].join("\n");
}

export function msgLembrete(p: {
  oficina: string;
  cliente: string;
  tipo: string;
  veiculo?: string | null;
  data?: Date | null;
  km?: number | null;
}) {
  const quando = [p.data ? `em ${formatData(p.data)}` : null, p.km ? `aos ${formatNumero(p.km)} km` : null]
    .filter(Boolean)
    .join(" ou ");
  return [
    `Olá, ${primeiroNome(p.cliente)}! Aqui é da *${p.oficina}* 🚗`,
    `Passando para lembrar que a ${p.tipo.toLowerCase()}${p.veiculo ? ` do seu ${p.veiculo}` : ""} está prevista ${quando || "para breve"}.`,
    `Quer agendar um horário? É só responder esta mensagem.`,
  ].join("\n");
}
