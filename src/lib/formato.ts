// Formatação e rótulos em português.

const fmtMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatMoeda(centavos: number | null | undefined) {
  return fmtMoeda.format((centavos ?? 0) / 100);
}

/** Converte "1.234,56", "1234.56" ou "120" em centavos. Retorna null se inválido. */
export function parseMoeda(v: string | null | undefined): number | null {
  if (v == null) return 0;
  let s = String(v).trim().replace(/[R$\s]/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** Centavos para texto editável "1234,56" */
export function moedaParaInput(centavos: number | null | undefined) {
  return ((centavos ?? 0) / 100).toFixed(2).replace(".", ",");
}

export function formatNumero(n: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
}

export function somenteDigitos(s?: string | null) {
  return (s ?? "").replace(/\D/g, "");
}

export function normalizarPlaca(s: string) {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** ABC1D23 → ABC-1D23 (exibição) */
export function formatPlaca(p: string) {
  const n = normalizarPlaca(p);
  return n.length === 7 ? `${n.slice(0, 3)}-${n.slice(3)}` : n;
}

export function placaValida(p: string) {
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalizarPlaca(p));
}

export function formatTelefone(s?: string | null) {
  let d = somenteDigitos(s);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return s ?? "";
}

/** LGPD: nunca mostrar o documento completo em listagens. */
export function mascararDocumento(doc?: string | null) {
  const d = somenteDigitos(doc);
  if (!d) return "—";
  if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  if (d.length === 14) return `**.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-**`;
  return "*".repeat(Math.max(0, d.length - 3)) + d.slice(-3);
}

export function formatDocumento(doc?: string | null) {
  const d = somenteDigitos(doc);
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return doc ?? "";
}

export function cpfValido(cpf: string) {
  const d = somenteDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  for (const t of [9, 10]) {
    let s = 0;
    for (let i = 0; i < t; i++) s += Number(d[i]) * (t + 1 - i);
    const dv = ((s * 10) % 11) % 10;
    if (dv !== Number(d[t])) return false;
  }
  return true;
}

export function cnpjValido(cnpj: string) {
  const d = somenteDigitos(cnpj);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (n: number) => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = pesos.reduce((acc, p, i) => acc + Number(d[i]) * p, 0);
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

export const ROTULO_STATUS_OS: Record<string, string> = {
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  APROVADO: "Aprovado",
  EM_SERVICO: "Em serviço",
  AGUARDANDO_PECA: "Aguardando peça",
  PRONTO: "Pronto",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
};

export const COR_STATUS_OS: Record<string, string> = {
  AGUARDANDO_APROVACAO: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  APROVADO: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  EM_SERVICO: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  AGUARDANDO_PECA: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  PRONTO: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  ENTREGUE: "bg-neutral-500/15 text-neutral-300 border-neutral-500/30",
  CANCELADO: "bg-red-500/15 text-red-300 border-red-500/30",
};

export const ROTULO_SERVICO: Record<string, string> = {
  BALANCEAMENTO: "Balanceamento",
  ALINHAMENTO: "Alinhamento",
  TROCA_PNEUS: "Troca de pneus",
  REVISAO: "Revisão",
  FREIOS: "Freios",
  OUTRO: "Outro",
};

export const ROTULO_STATUS_AGENDAMENTO: Record<string, string> = {
  AGENDADO: "Agendado",
  CONFIRMADO: "Confirmado",
  CONCLUIDO: "Virou OS",
  CANCELADO: "Cancelado",
  NAO_COMPARECEU: "Não compareceu",
};

export const COR_STATUS_AGENDAMENTO: Record<string, string> = {
  AGENDADO: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  CONFIRMADO: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  CONCLUIDO: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  CANCELADO: "bg-red-500/15 text-red-300 border-red-500/30",
  NAO_COMPARECEU: "bg-neutral-500/15 text-neutral-300 border-neutral-500/30",
};

export const ROTULO_FORMA: Record<string, string> = {
  PIX: "Pix",
  CARTAO_CREDITO: "Cartão de crédito",
  CARTAO_DEBITO: "Cartão de débito",
  DINHEIRO: "Dinheiro",
  TRANSFERENCIA: "Transferência",
};

export const ROTULO_STATUS_PAGAMENTO: Record<string, string> = {
  PENDENTE: "Pendente",
  PAGO: "Pago",
  CANCELADO: "Cancelado",
};

export const ROTULO_MOVIMENTACAO: Record<string, string> = {
  ENTRADA: "Entrada",
  SAIDA: "Saída",
  AJUSTE: "Ajuste",
};

export const ROTULO_LEMBRETE: Record<string, string> = {
  REVISAO: "Revisão",
  TROCA_OLEO: "Troca de óleo",
  OUTRO: "Outro",
};

export const COMBUSTIVEL = ["Reserva", "1/4", "1/2", "3/4", "Cheio"];

export const CATEGORIAS_PECA = ["Pneu", "Freio", "Óleo e filtros", "Suspensão", "Elétrica", "Peça", "Outro"];
