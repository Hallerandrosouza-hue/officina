import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { Badge, Cabecalho, Campo, EstadoVazio } from "@/components/ui";
import { BotaoAcao, BotaoEnviar, BotaoExcluir, Expansivel, FormAcao } from "@/components/form";
import { SeletorClienteVeiculo } from "@/components/seletor-cliente-veiculo";
import { formatNumero, formatPlaca, ROTULO_LEMBRETE } from "@/lib/formato";
import { formatData, somarDias, ymd } from "@/lib/datas";
import { linkWhatsApp, msgLembrete } from "@/lib/whatsapp";
import { atualizarLembrete, criarLembrete, excluirLembrete } from "./actions";

export const metadata = { title: "Lembretes" };

export default async function Lembretes() {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const hoje = ymd();
  const em15Dias = somarDias(hoje, 15);

  const [cfg, lembretes, clientes] = await Promise.all([
    obterConfig(),
    prisma.lembrete.findMany({
      where: { status: { not: "CONCLUIDO" } },
      include: {
        cliente: { select: { id: true, nome: true, whatsapp: true } },
        veiculo: { select: { id: true, placa: true, marca: true, modelo: true, km: true } },
      },
      orderBy: [{ dataPrevista: "asc" }, { createdAt: "desc" }],
    }),
    prisma.cliente.findMany({
      select: {
        id: true,
        nome: true,
        veiculos: { select: { id: true, placa: true, marca: true, modelo: true, km: true } },
      },
      orderBy: { nome: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <Cabecalho
        titulo="Lembretes e retorno de clientes"
        subtitulo="Revisões e trocas de óleo vencendo — chame o cliente pelo WhatsApp com um clique."
      />

      <Expansivel rotulo="+ Novo lembrete">
        <h2 className="mb-3 font-semibold">Cadastrar lembrete</h2>
        <FormAcao action={criarLembrete} limparAoSalvar className="space-y-3">
          <SeletorClienteVeiculo clientes={clientes} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Tipo *">
              <select name="tipo" defaultValue="REVISAO" className="input">
                {Object.entries(ROTULO_LEMBRETE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Data prevista">
              <input name="dataPrevista" type="date" className="input" />
            </Campo>
            <Campo rotulo="Ou km previsto">
              <input name="kmPrevisto" inputMode="numeric" className="input" placeholder="Ex.: 60000" />
            </Campo>
          </div>
          <Campo rotulo="Observação">
            <input name="descricao" className="input" placeholder="Ex.: Revisão dos 60.000 km / troca de óleo 5W30" />
          </Campo>
          <BotaoEnviar>Salvar lembrete</BotaoEnviar>
        </FormAcao>
      </Expansivel>

      {lembretes.length === 0 ? (
        <EstadoVazio icone="🔔" titulo="Nenhum lembrete pendente" texto="Você também pode registrar lembretes ao entregar uma OS." />
      ) : (
        <div className="space-y-2">
          {lembretes.map((l) => {
            const dataYmd = l.dataPrevista ? ymd(l.dataPrevista) : null;
            const vencido = (dataYmd && dataYmd <= hoje) || (l.kmPrevisto && l.veiculo?.km && l.veiculo.km >= l.kmPrevisto);
            const proximo = !vencido && dataYmd && dataYmd <= em15Dias;
            const veiculoTxt = l.veiculo ? `${l.veiculo.marca} ${l.veiculo.modelo} (${formatPlaca(l.veiculo.placa)})` : null;
            const wpp = linkWhatsApp(
              l.cliente.whatsapp,
              msgLembrete({
                oficina: cfg.nomeOficina,
                cliente: l.cliente.nome,
                tipo: ROTULO_LEMBRETE[l.tipo],
                veiculo: veiculoTxt,
                data: l.dataPrevista,
                km: l.kmPrevisto,
              }),
            );

            return (
              <div key={l.id} className={`card flex flex-wrap items-center justify-between gap-3 ${vencido ? "border-orange-500/50" : ""}`}>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/clientes/${l.cliente.id}`} className="font-semibold hover:text-orange-300">
                      {l.cliente.nome}
                    </Link>
                    <Badge cor={vencido ? "bg-red-500/15 text-red-300 border-red-500/40" : proximo ? "bg-yellow-500/15 text-yellow-300 border-yellow-500/30" : undefined}>
                      {vencido ? "Chamar agora" : proximo ? "Vencendo em breve" : ROTULO_LEMBRETE[l.tipo]}
                    </Badge>
                    {l.status === "CONTATADO" && (
                      <Badge cor="bg-sky-500/15 text-sky-300 border-sky-500/30">Já contatado</Badge>
                    )}
                  </div>
                  <div className="mt-0.5 text-sm text-neutral-300">
                    {ROTULO_LEMBRETE[l.tipo]} {veiculoTxt ? `· ${veiculoTxt}` : ""}
                  </div>
                  <div className="mt-0.5 text-xs text-neutral-500">
                    {[
                      l.dataPrevista ? `Data: ${formatData(l.dataPrevista)}` : null,
                      l.kmPrevisto ? `Km: ${formatNumero(l.kmPrevisto)} km` : null,
                      l.descricao,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <a href={wpp} target="_blank" rel="noreferrer" className="btn btn-whats btn-sm">
                    Chamar no WhatsApp
                  </a>
                  {l.status === "PENDENTE" && (
                    <BotaoAcao acao={atualizarLembrete.bind(null, l.id, "CONTATADO")}>Marcar contatado</BotaoAcao>
                  )}
                  <BotaoAcao acao={atualizarLembrete.bind(null, l.id, "CONCLUIDO")} className="btn btn-primario btn-sm">
                    Concluir
                  </BotaoAcao>
                  <BotaoExcluir acao={excluirLembrete.bind(null, l.id)} mensagem="Excluir este lembrete?" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
