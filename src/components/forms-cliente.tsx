import { FormAcao, BotaoEnviar } from "@/components/form";
import { Campo } from "@/components/ui";
import { formatDocumento, formatTelefone } from "@/lib/formato";
import { salvarCliente, salvarVeiculo } from "@/app/(app)/clientes/actions";

type ClienteForm = {
  id: string;
  nome: string;
  whatsapp: string;
  email: string | null;
  documento: string | null;
  endereco: string | null;
  observacoes: string | null;
};

export function FormCliente({ cliente, voltar }: { cliente?: ClienteForm; voltar?: string }) {
  return (
    <FormAcao action={salvarCliente} className="grid gap-3 sm:grid-cols-2">
      {cliente && <input type="hidden" name="id" value={cliente.id} />}
      {voltar && <input type="hidden" name="voltar" value={voltar} />}
      <Campo rotulo="Nome completo *" className="sm:col-span-2">
        <input name="nome" required maxLength={120} defaultValue={cliente?.nome} className="input" placeholder="Ex.: Maria da Silva" />
      </Campo>
      <Campo rotulo="WhatsApp (com DDD) *">
        <input name="whatsapp" required inputMode="tel" defaultValue={cliente ? formatTelefone(cliente.whatsapp) : ""} className="input" placeholder="(11) 98765-4321" />
      </Campo>
      <Campo rotulo="E-mail">
        <input name="email" type="email" defaultValue={cliente?.email ?? ""} className="input" placeholder="opcional" />
      </Campo>
      <Campo rotulo="CPF / CNPJ" dica="Opcional. Fica protegido (mascarado) nas listagens.">
        <input name="documento" inputMode="numeric" defaultValue={cliente ? formatDocumento(cliente.documento) : ""} className="input" />
      </Campo>
      <Campo rotulo="Endereço">
        <input name="endereco" defaultValue={cliente?.endereco ?? ""} className="input" placeholder="Rua, número, bairro, cidade" />
      </Campo>
      <Campo rotulo="Observações" className="sm:col-span-2">
        <textarea name="observacoes" rows={2} defaultValue={cliente?.observacoes ?? ""} className="input" />
      </Campo>
      <div className="sm:col-span-2">
        <BotaoEnviar>{cliente ? "Salvar alterações" : "Cadastrar cliente"}</BotaoEnviar>
      </div>
    </FormAcao>
  );
}

type VeiculoForm = { id: string; placa: string; marca: string; modelo: string; ano: number | null; cor: string | null; km: number | null };

export function FormVeiculo({ clienteId, veiculo, voltar }: { clienteId: string; veiculo?: VeiculoForm; voltar?: string }) {
  return (
    <FormAcao action={salvarVeiculo} className="grid grid-cols-2 gap-3 sm:grid-cols-3" limparAoSalvar={!veiculo}>
      <input type="hidden" name="clienteId" value={clienteId} />
      {veiculo && <input type="hidden" name="id" value={veiculo.id} />}
      {voltar && <input type="hidden" name="voltar" value={voltar} />}
      <Campo rotulo="Placa *">
        <input name="placa" required maxLength={8} defaultValue={veiculo?.placa} className="input font-mono uppercase" placeholder="ABC1D23" />
      </Campo>
      <Campo rotulo="Marca *">
        <input name="marca" required defaultValue={veiculo?.marca} className="input" placeholder="Fiat" />
      </Campo>
      <Campo rotulo="Modelo *">
        <input name="modelo" required defaultValue={veiculo?.modelo} className="input" placeholder="Argo 1.3" />
      </Campo>
      <Campo rotulo="Ano">
        <input name="ano" inputMode="numeric" defaultValue={veiculo?.ano ?? ""} className="input" placeholder="2021" />
      </Campo>
      <Campo rotulo="Cor">
        <input name="cor" defaultValue={veiculo?.cor ?? ""} className="input" placeholder="Prata" />
      </Campo>
      <Campo rotulo="Km atual">
        <input name="km" inputMode="numeric" defaultValue={veiculo?.km ?? ""} className="input" placeholder="45000" />
      </Campo>
      <div className="col-span-2 sm:col-span-3">
        <BotaoEnviar>{veiculo ? "Salvar veículo" : "Adicionar veículo"}</BotaoEnviar>
      </div>
    </FormAcao>
  );
}
