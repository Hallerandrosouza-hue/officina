"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPlaca } from "@/lib/formato";

export type ClienteComVeiculos = {
  id: string;
  nome: string;
  veiculos: { id: string; placa: string; marca: string; modelo: string; km: number | null }[];
};

export function SeletorClienteVeiculo({
  clientes,
  clienteInicial = "",
  veiculoInicial = "",
  veiculoObrigatorio = false,
  voltarPara,
}: {
  clientes: ClienteComVeiculos[];
  clienteInicial?: string;
  veiculoInicial?: string;
  veiculoObrigatorio?: boolean;
  voltarPara?: string;
}) {
  const [clienteId, setClienteId] = useState(clienteInicial);
  const [veiculoId, setVeiculoId] = useState(veiculoInicial);

  const cliente = clientes.find((c) => c.id === clienteId);
  const veiculos = cliente?.veiculos ?? [];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="rotulo flex items-center justify-between">
          <span>Cliente *</span>
          {voltarPara && (
            <Link href={`/clientes?voltar=${encodeURIComponent(voltarPara)}`} className="link text-xs">
              + Novo cliente
            </Link>
          )}
        </span>
        <select
          name="clienteId"
          required
          className="input"
          value={clienteId}
          onChange={(e) => {
            const novo = e.target.value;
            setClienteId(novo);
            const c = clientes.find((x) => x.id === novo);
            setVeiculoId(c?.veiculos.length === 1 ? c.veiculos[0].id : "");
          }}
        >
          <option value="">Selecione o cliente...</option>
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="rotulo flex items-center justify-between">
          <span>Veículo {veiculoObrigatorio ? "*" : "(opcional)"}</span>
          {clienteId && (
            <Link href={`/clientes/${clienteId}`} className="link text-xs">
              + Cadastrar veículo
            </Link>
          )}
        </span>
        <select
          name="veiculoId"
          required={veiculoObrigatorio}
          className="input"
          value={veiculoId}
          onChange={(e) => setVeiculoId(e.target.value)}
          disabled={!clienteId}
        >
          <option value="">
            {!clienteId
              ? "Escolha o cliente primeiro"
              : veiculos.length === 0
                ? "Nenhum veículo cadastrado para este cliente"
                : "Selecione o veículo..."}
          </option>
          {veiculos.map((v) => (
            <option key={v.id} value={v.id}>
              {formatPlaca(v.placa)} · {v.marca} {v.modelo}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
