import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Cabecalho, Campo } from "@/components/ui";
import { BotaoEnviar, FormAcao } from "@/components/form";
import { SeletorClienteVeiculo } from "@/components/seletor-cliente-veiculo";
import { COMBUSTIVEL } from "@/lib/formato";
import { abrirOS } from "../actions";

export const metadata = { title: "Nova OS" };

export default async function NovaOS({
  searchParams,
}: {
  searchParams: Promise<{ clienteId?: string; veiculoId?: string }>;
}) {
  await exigirUsuario(["ADMIN", "ATENDENTE"]);
  const sp = await searchParams;

  const [clientes, mecanicos] = await Promise.all([
    prisma.cliente.findMany({
      select: {
        id: true,
        nome: true,
        veiculos: { select: { id: true, placa: true, marca: true, modelo: true, km: true }, orderBy: { createdAt: "asc" } },
      },
      orderBy: { nome: "asc" },
    }),
    prisma.usuario.findMany({ where: { perfil: "MECANICO", ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <Cabecalho
        titulo="Nova ordem de serviço"
        subtitulo="Preencha os dados e o checklist de entrada. Depois você adiciona itens, peças e fotos."
        acoes={
          <Link href="/os" className="btn btn-secundario">
            Voltar
          </Link>
        }
      />

      <div className="card">
        <FormAcao action={abrirOS} className="space-y-4">
          <SeletorClienteVeiculo
            clientes={clientes}
            clienteInicial={sp.clienteId ?? ""}
            veiculoInicial={sp.veiculoId ?? ""}
            veiculoObrigatorio
            voltarPara="/os/nova"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Mecânico responsável">
              <select name="mecanicoId" className="input">
                <option value="">Definir depois</option>
                {mecanicos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Previsão de entrega">
              <input name="previsaoEntrega" type="datetime-local" className="input" />
            </Campo>
          </div>

          <Campo rotulo="Relato do cliente / serviço solicitado">
            <textarea name="relatoCliente" rows={2} className="input" placeholder="Ex.: Barulho no freio dianteiro, alinhamento e balanceamento..." />
          </Campo>

          <div className="border-t border-neutral-800 pt-4">
            <h2 className="mb-3 text-sm font-semibold text-orange-400">Checklist de entrada</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Quilometragem (km)">
                <input name="kmEntrada" inputMode="numeric" className="input" placeholder="Ex.: 54200" />
              </Campo>
              <Campo rotulo="Nível de combustível">
                <select name="combustivel" className="input" defaultValue="">
                  <option value="">Não informado</option>
                  {COMBUSTIVEL.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo rotulo="Avarias existentes">
                <textarea name="avarias" rows={2} className="input" placeholder="Riscos, amassados, vidro trincado..." />
              </Campo>
              <Campo rotulo="Itens deixados no veículo">
                <textarea name="itensDeixados" rows={2} className="input" placeholder="Estepe, macaco, chave de roda, manual..." />
              </Campo>
            </div>
          </div>

          <Campo rotulo="Observações internas">
            <textarea name="observacoes" rows={2} className="input" />
          </Campo>

          <div className="flex justify-end gap-2">
            <Link href="/os" className="btn btn-secundario">
              Cancelar
            </Link>
            <BotaoEnviar pendente="Abrindo OS...">Abrir ordem de serviço</BotaoEnviar>
          </div>
        </FormAcao>
      </div>
    </div>
  );
}
