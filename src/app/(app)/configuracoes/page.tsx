import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { Abas, Badge, Cabecalho, Campo } from "@/components/ui";
import { BotaoAcao, BotaoEnviar, BotaoExcluir, Expansivel, FormAcao } from "@/components/form";
import { NOMES_PERFIL } from "@/lib/permissoes";
import { formatDocumento, formatMoeda, formatTelefone, moedaParaInput, ROTULO_SERVICO } from "@/lib/formato";
import {
  alternarAtivoUsuario,
  criarUsuario,
  excluirServicoPadrao,
  redefinirSenhaUsuario,
  salvarConfiguracao,
  salvarServicoPadrao,
} from "./actions";

export const metadata = { title: "Configurações" };

const DIAS = [
  { v: "0", n: "Dom" },
  { v: "1", n: "Seg" },
  { v: "2", n: "Ter" },
  { v: "3", n: "Qua" },
  { v: "4", n: "Qui" },
  { v: "5", n: "Sex" },
  { v: "6", n: "Sáb" },
];

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const atual = await exigirUsuario(["ADMIN"]);
  const sp = await searchParams;
  const aba = sp.aba === "servicos" || sp.aba === "usuarios" ? sp.aba : "oficina";

  const [cfg, temLogo, servicos, usuarios] = await Promise.all([
    obterConfig(),
    prisma.configuracao.findUnique({ where: { id: 1 }, select: { logoMime: true } }).then((x) => !!x?.logoMime),
    aba === "servicos" ? prisma.servico.findMany({ where: { ativo: true }, orderBy: { nome: "asc" } }) : Promise.resolve([]),
    aba === "usuarios" ? prisma.usuario.findMany({ orderBy: [{ ativo: "desc" }, { nome: "asc" }] }) : Promise.resolve([]),
  ]);

  const diasMarcados = new Set(cfg.agendaDiasSemana.split(",").map((s) => s.trim()));

  return (
    <div className="space-y-4">
      <Cabecalho titulo="Configurações da oficina" subtitulo="Dados cadastrais, tabela de serviços padrão e perfis de acesso." />

      <Abas
        atual={aba}
        abas={[
          { id: "oficina", rotulo: "Oficina e agenda", href: "/configuracoes" },
          { id: "servicos", rotulo: "Tabela de serviços", href: "/configuracoes?aba=servicos" },
          { id: "usuarios", rotulo: "Usuários e perfis", href: "/configuracoes?aba=usuarios" },
        ]}
      />

      {aba === "oficina" && (
        <div className="card max-w-3xl">
          <FormAcao action={salvarConfiguracao} className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome da oficina *" className="sm:col-span-2">
              <input name="nomeOficina" required defaultValue={cfg.nomeOficina} className="input" />
            </Campo>
            <Campo rotulo="CNPJ">
              <input name="cnpj" defaultValue={formatDocumento(cfg.cnpj)} className="input" />
            </Campo>
            <Campo rotulo="E-mail">
              <input name="email" type="email" defaultValue={cfg.email ?? ""} className="input" />
            </Campo>
            <Campo rotulo="Telefone">
              <input name="telefone" defaultValue={formatTelefone(cfg.telefone)} className="input" />
            </Campo>
            <Campo rotulo="WhatsApp da oficina">
              <input name="whatsapp" defaultValue={formatTelefone(cfg.whatsapp)} className="input" />
            </Campo>
            <Campo rotulo="Endereço" className="sm:col-span-2">
              <input name="endereco" defaultValue={cfg.endereco ?? ""} className="input" />
            </Campo>
            <Campo rotulo="Horário de funcionamento (texto livre)" className="sm:col-span-2">
              <input
                name="horarioFuncionamento"
                defaultValue={cfg.horarioFuncionamento ?? ""}
                className="input"
                placeholder="Seg a Sex 08h–18h · Sáb 08h–12h"
              />
            </Campo>

            <div className="sm:col-span-2 border-t border-neutral-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-orange-400 uppercase">Logo da oficina</div>
              <div className="flex flex-wrap items-center gap-4">
                {temLogo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/api/logo" alt="Logo atual" className="h-14 w-14 rounded-lg border border-neutral-700 object-contain" />
                )}
                <input name="logo" type="file" accept="image/*" className="input max-w-xs text-xs" />
                {temLogo && (
                  <label className="flex items-center gap-2 text-xs text-neutral-400">
                    <input type="checkbox" name="removerLogo" value="sim" className="accent-orange-500" />
                    Remover logo atual
                  </label>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 border-t border-neutral-800 pt-3">
              <div className="mb-2 text-xs font-semibold text-orange-400 uppercase">Horários da agenda</div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Campo rotulo="Início">
                  <input name="agendaInicio" type="time" defaultValue={cfg.agendaInicio} className="input" />
                </Campo>
                <Campo rotulo="Fim">
                  <input name="agendaFim" type="time" defaultValue={cfg.agendaFim} className="input" />
                </Campo>
                <Campo rotulo="Intervalo (min)">
                  <input name="agendaIntervaloMin" type="number" min={15} step={15} defaultValue={cfg.agendaIntervaloMin} className="input" />
                </Campo>
                <Campo rotulo="Vagas / horário">
                  <input name="agendaVagasPorHorario" type="number" min={1} max={20} defaultValue={cfg.agendaVagasPorHorario} className="input" />
                </Campo>
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                {DIAS.map((d) => (
                  <label key={d.v} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      name="diaSemana"
                      value={d.v}
                      defaultChecked={diasMarcados.has(d.v)}
                      className="h-4 w-4 accent-orange-500"
                    />
                    {d.n}
                  </label>
                ))}
              </div>
            </div>

            <Campo rotulo="Rodapé da OS e Recibo (garantia, observações)" className="sm:col-span-2">
              <textarea
                name="rodapeDocumentos"
                rows={2}
                defaultValue={cfg.rodapeDocumentos ?? ""}
                className="input"
                placeholder="Ex.: Garantia de 90 dias nos serviços executados conforme CDC."
              />
            </Campo>

            <div className="sm:col-span-2">
              <BotaoEnviar>Salvar configurações</BotaoEnviar>
            </div>
          </FormAcao>
        </div>
      )}

      {aba === "servicos" && (
        <div className="space-y-4">
          <Expansivel rotulo="+ Novo serviço padrão">
            <h2 className="mb-3 font-semibold">Adicionar serviço à tabela</h2>
            <FormAcao action={salvarServicoPadrao} limparAoSalvar className="grid gap-3 sm:grid-cols-4">
              <Campo rotulo="Nome *" className="sm:col-span-2">
                <input name="nome" required className="input" placeholder="Ex.: Balanceamento das 4 rodas" />
              </Campo>
              <Campo rotulo="Categoria *">
                <select name="categoria" defaultValue="BALANCEAMENTO" className="input">
                  {Object.entries(ROTULO_SERVICO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Preço (R$) *">
                <input name="preco" required inputMode="decimal" className="input" placeholder="120,00" />
              </Campo>
              <Campo rotulo="Duração (min)">
                <input name="duracaoMin" type="number" min={15} step={15} defaultValue={60} className="input" />
              </Campo>
              <div className="sm:col-span-4">
                <BotaoEnviar>Cadastrar serviço</BotaoEnviar>
              </div>
            </FormAcao>
          </Expansivel>

          <div className="card overflow-x-auto p-0">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Serviço</th>
                  <th>Categoria</th>
                  <th className="text-right">Duração</th>
                  <th className="text-right">Preço padrão</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {servicos.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium">{s.nome}</td>
                    <td className="text-xs text-neutral-400">{ROTULO_SERVICO[s.categoria]}</td>
                    <td className="text-right text-xs text-neutral-400">{s.duracaoMin} min</td>
                    <td className="text-right font-medium">{formatMoeda(s.preco)}</td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Expansivel rotulo="Editar" classeBotao="btn btn-secundario btn-sm">
                          <FormAcao action={salvarServicoPadrao} className="grid gap-2 text-left sm:grid-cols-2">
                            <input type="hidden" name="id" value={s.id} />
                            <Campo rotulo="Nome" className="sm:col-span-2">
                              <input name="nome" required defaultValue={s.nome} className="input" />
                            </Campo>
                            <Campo rotulo="Categoria">
                              <select name="categoria" defaultValue={s.categoria} className="input">
                                {Object.entries(ROTULO_SERVICO).map(([k, v]) => (
                                  <option key={k} value={k}>
                                    {v}
                                  </option>
                                ))}
                              </select>
                            </Campo>
                            <Campo rotulo="Preço (R$)">
                              <input name="preco" required defaultValue={moedaParaInput(s.preco)} className="input" />
                            </Campo>
                            <Campo rotulo="Duração (min)">
                              <input name="duracaoMin" type="number" defaultValue={s.duracaoMin} className="input" />
                            </Campo>
                            <div className="sm:col-span-2">
                              <BotaoEnviar className="btn btn-primario btn-sm">Salvar</BotaoEnviar>
                            </div>
                          </FormAcao>
                        </Expansivel>
                        <BotaoExcluir acao={excluirServicoPadrao.bind(null, s.id)} mensagem={`Excluir o serviço “${s.nome}”?`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {aba === "usuarios" && (
        <div className="space-y-4">
          <Expansivel rotulo="+ Novo usuário">
            <h2 className="mb-3 font-semibold">Cadastrar usuário</h2>
            <FormAcao action={criarUsuario} limparAoSalvar className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Nome *">
                <input name="nome" required className="input" />
              </Campo>
              <Campo rotulo="E-mail *">
                <input name="email" type="email" required className="input" />
              </Campo>
              <Campo rotulo="Perfil *">
                <select name="perfil" defaultValue="ATENDENTE" className="input">
                  <option value="ADMIN">Dono / Admin (acesso total)</option>
                  <option value="ATENDENTE">Atendente / Recepção</option>
                  <option value="MECANICO">Mecânico (apenas suas OS)</option>
                </select>
              </Campo>
              <Campo rotulo="Senha inicial (mín. 6 caracteres) *">
                <input name="senha" type="password" required minLength={6} className="input" />
              </Campo>
              <div className="sm:col-span-2">
                <BotaoEnviar>Criar usuário</BotaoEnviar>
              </div>
            </FormAcao>
          </Expansivel>

          <div className="card overflow-x-auto p-0">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium">
                      {u.nome} {u.id === atual.id && <span className="text-xs text-orange-400">(você)</span>}
                    </td>
                    <td className="text-neutral-400">{u.email}</td>
                    <td className="text-xs">{NOMES_PERFIL[u.perfil]}</td>
                    <td>
                      <Badge cor={u.ativo ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-red-500/15 text-red-300 border-red-500/30"}>
                        {u.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Expansivel rotulo="Nova senha" classeBotao="btn btn-secundario btn-sm">
                          <FormAcao action={redefinirSenhaUsuario} limparAoSalvar className="flex items-end gap-2 text-left">
                            <input type="hidden" name="id" value={u.id} />
                            <Campo rotulo="Nova senha (mín. 6)">
                              <input name="senha" type="password" required minLength={6} className="input" />
                            </Campo>
                            <BotaoEnviar className="btn btn-primario btn-sm">Alterar</BotaoEnviar>
                          </FormAcao>
                        </Expansivel>
                        {u.id !== atual.id && (
                          <BotaoAcao
                            acao={alternarAtivoUsuario.bind(null, u.id)}
                            confirmar={u.ativo ? `Desativar o acesso de ${u.nome}?` : `Reativar o acesso de ${u.nome}?`}
                            textoConfirmar={u.ativo ? "Desativar" : "Reativar"}
                          >
                            {u.ativo ? "Desativar" : "Reativar"}
                          </BotaoAcao>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
