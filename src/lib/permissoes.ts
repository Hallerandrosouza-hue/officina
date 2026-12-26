// Regras de acesso por perfil — usadas no middleware, menus e páginas.
import type { PerfilStr } from "./sessao-token";

export const TODOS: PerfilStr[] = ["ADMIN", "ATENDENTE", "MECANICO"];
export const EQUIPE: PerfilStr[] = ["ADMIN", "ATENDENTE"];
export const SO_ADMIN: PerfilStr[] = ["ADMIN"];

// A primeira regra cujo prefixo casar com a rota é aplicada.
export const REGRAS_ROTAS: { prefixo: string; perfis: PerfilStr[] }[] = [
  { prefixo: "/financeiro", perfis: SO_ADMIN },
  { prefixo: "/configuracoes", perfis: SO_ADMIN },
  { prefixo: "/agenda", perfis: EQUIPE },
  { prefixo: "/clientes", perfis: EQUIPE },
  { prefixo: "/veiculos", perfis: EQUIPE },
  { prefixo: "/estoque", perfis: EQUIPE },
  { prefixo: "/lembretes", perfis: EQUIPE },
  { prefixo: "/os", perfis: TODOS },
  { prefixo: "/imprimir", perfis: TODOS },
  { prefixo: "/busca", perfis: TODOS },
  { prefixo: "/", perfis: TODOS },
];

export function podeAcessarRota(perfil: PerfilStr, caminho: string) {
  const regra = REGRAS_ROTAS.find((r) =>
    r.prefixo === "/" ? true : caminho === r.prefixo || caminho.startsWith(r.prefixo + "/"),
  );
  return regra ? regra.perfis.includes(perfil) : false;
}

export const NOMES_PERFIL: Record<PerfilStr, string> = {
  ADMIN: "Dono / Admin",
  ATENDENTE: "Atendente / Recepção",
  MECANICO: "Mecânico",
};
