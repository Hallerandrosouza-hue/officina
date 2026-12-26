import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obterConfig } from "@/lib/config";
import { Cabecalho, Campo } from "@/components/ui";
import { BotaoEnviar, FormAcao } from "@/components/form";
import { SeletorClienteVeiculo } from "@/components/seletor-cliente-veiculo";
import { ymd, ymdValido } from "@/lib/datas";
import { ROTULO_SERVICO } from "@/lib/formato";
import { criarOuEditarAgendamento } from "../actions";

export const metadata = { title: "Novo agendamento" };

export default async function NovoAgendamento({
  searchParams,
}: {
  searchParams: Promise<{ data?: string; hora?: string; clienteId?: string }>;
}) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const sp = await searchParams;
  const data = ymdValido(sp.data) ? sp.data : ymd();
  const cfg = await obterConfig();
  const hora = sp.hora && /^\d{2}:\d{2}$/.test(sp.hora) ? sp.hora : cfg.agendaInicio;

  const clientes = await prisma.cliente.findMany({
    select: {
      id: true,
      nome: true,
      veiculos: { select: { id: true, placa: true, marca: true, modelo: true, km: true }, orderBy: { createdAt: "asc" } },
    },
    orderBy: { nome: "asc" },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <Cabecalho
        titulo="Novo agendamento"
        acoes={
          <Link href={`/agenda?data=${data}`} className="btn btn-secundario">
            Voltar
          </Link>
        }
      />
      <div className="card">
        <FormAcao action={criarOuEditarAgendamento} className="space-y-4">
          <SeletorClienteVeiculo
            clientes={clientes}
            clienteInicial={sp.clienteId ?? ""}
            voltarPara={`/agenda/novo?data=${data}&hora=${hora}`}
          />

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Campo rotulo="Data *">
              <input name="data" type="date" required defaultValue={data} className="input" />
            </Campo>
            <Campo rotulo="Horário *">
              <input name="hora" type="time" required defaultValue={hora} className="input" />
            </Campo>
            <Campo rotulo="Duração (min)" className="col-span-2 sm:col-span-1">
              <input name="duracaoMin" type="number" min={15} step={15} defaultValue={cfg.agendaIntervaloMin} className="input" />
            </Campo>
          </div>

          <Campo rotulo="Serviço desejado *">
            <select name="servico" required className="input" defaultValue="REVISAO">
              {Object.entries(ROTULO_SERVICO).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Campo>

          <Campo rotulo="Observações">
            <textarea name="observacoes" rows={3} className="input" placeholder="Relato do cliente, detalhes do serviço..." />
          </Campo>

          <div className="flex justify-end gap-2">
            <Link href={`/agenda?data=${data}`} className="btn btn-secundario">
              Cancelar
            </Link>
            <BotaoEnviar>Salvar agendamento</BotaoEnviar>
          </div>
        </FormAcao>
      </div>
    </div>
  );
}
