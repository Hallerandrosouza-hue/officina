// Dados de demonstração — rode com: npm run db:seed
// Para remover os dados de exemplo antes de ir para produção: npm run db:limpar-demo
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Populando banco com dados de demonstração Guará Six...");

  const senhaHash = await bcrypt.hash("123456", 12);

  await prisma.configuracao.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      nomeOficina: "Auto Center Guará Six",
      cnpj: "12345678000195",
      endereco: "Av. Brasil, 1450 — Centro, São Paulo/SP",
      telefone: "1133445566",
      whatsapp: "11998877665",
      email: "contato@guarasixoficina.com.br",
      horarioFuncionamento: "Seg a Sex 08h–18h · Sáb 08h–12h",
      agendaInicio: "08:00",
      agendaFim: "18:00",
      agendaIntervaloMin: 60,
      agendaDiasSemana: "1,2,3,4,5,6",
      agendaVagasPorHorario: 2,
      rodapeDocumentos: "Garantia de 90 dias sobre os serviços executados. Peças sujeitas à garantia do fabricante.",
    },
    update: {},
  });

  const admin = await prisma.usuario.upsert({
    where: { email: "admin@oficina.com" },
    create: { nome: "Carlos Almeida", email: "admin@oficina.com", senhaHash, perfil: "ADMIN" },
    update: {},
  });
  const atendente = await prisma.usuario.upsert({
    where: { email: "atendente@oficina.com" },
    create: { nome: "Juliana Costa", email: "atendente@oficina.com", senhaHash, perfil: "ATENDENTE" },
    update: {},
  });
  const mecanico = await prisma.usuario.upsert({
    where: { email: "mecanico@oficina.com" },
    create: { nome: "Marcos Silva", email: "mecanico@oficina.com", senhaHash, perfil: "MECANICO" },
    update: {},
  });

  // Evita duplicar dados se já houver clientes
  if ((await prisma.cliente.count()) > 0) {
    console.log("O banco já contém registros. Seed encerrado sem duplicar dados.");
    return;
  }

  // Serviços padrão
  const servicos = await Promise.all([
    prisma.servico.create({ data: { nome: "Balanceamento (4 rodas)", categoria: "BALANCEAMENTO", preco: 9000, duracaoMin: 45 } }),
    prisma.servico.create({ data: { nome: "Alinhamento 3D", categoria: "ALINHAMENTO", preco: 12000, duracaoMin: 60 } }),
    prisma.servico.create({ data: { nome: "Troca de pneus (montagem por roda)", categoria: "TROCA_PNEUS", preco: 3500, duracaoMin: 30 } }),
    prisma.servico.create({ data: { nome: "Troca de óleo e filtro", categoria: "REVISAO", preco: 8000, duracaoMin: 45 } }),
    prisma.servico.create({ data: { nome: "Revisão de freios (troca de pastilhas)", categoria: "FREIOS", preco: 14000, duracaoMin: 60 } }),
    prisma.servico.create({ data: { nome: "Revisão preventiva completa", categoria: "REVISAO", preco: 28000, duracaoMin: 120 } }),
  ]);

  // Peças e pneus
  const [pneu, pastilha, oleo, filtro, amortecedor] = await Promise.all([
    prisma.peca.create({
      data: { nome: "Pneu 195/55 R15 Pirelli Cinturato", codigo: "PN-1955515", categoria: "Pneu", marca: "Pirelli", unidade: "un", quantidade: 8, estoqueMinimo: 4, custo: 31000, precoVenda: 46000 },
    }),
    prisma.peca.create({
      data: { nome: "Jogo de Pastilhas de Freio Dianteira", codigo: "FR-PAST-01", categoria: "Freio", marca: "Cobreq", unidade: "jogo", quantidade: 5, estoqueMinimo: 2, custo: 8500, precoVenda: 16500 },
    }),
    prisma.peca.create({
      data: { nome: "Óleo Sintético 5W30 (1 Litro)", codigo: "OL-5W30", categoria: "Óleo e filtros", marca: "Mobil", unidade: "L", quantidade: 20, estoqueMinimo: 8, custo: 3200, precoVenda: 5800 },
    }),
    prisma.peca.create({
      data: { nome: "Filtro de Óleo Tecfil", codigo: "FL-OL-02", categoria: "Óleo e filtros", marca: "Tecfil", unidade: "un", quantidade: 2, estoqueMinimo: 4, custo: 1800, precoVenda: 4200 },
    }),
    prisma.peca.create({
      data: { nome: "Par de Amortecedores Dianteiros", codigo: "SP-AMORT-01", categoria: "Suspensão", marca: "Cofap", unidade: "par", quantidade: 1, estoqueMinimo: 2, custo: 42000, precoVenda: 68000 },
    }),
  ]);

  for (const p of [pneu, pastilha, oleo, filtro, amortecedor]) {
    await prisma.movimentacaoEstoque.create({
      data: { pecaId: p.id, tipo: "ENTRADA", quantidade: p.quantidade, saldoApos: p.quantidade, motivo: "Saldo inicial (demo)", usuarioId: admin.id },
    });
  }

  // Clientes e veículos
  const c1 = await prisma.cliente.create({
    data: { nome: "Fernanda Oliveira", whatsapp: "11981112233", email: "fernanda@exemplo.com", documento: "52998224725", endereco: "Rua das Flores, 210 — Vila Mariana" },
  });
  const v1 = await prisma.veiculo.create({
    data: { clienteId: c1.id, placa: "ABC1D23", marca: "Volkswagen", modelo: "Polo 1.0 TSI", ano: 2022, cor: "Prata", km: 38500 },
  });

  const c2 = await prisma.cliente.create({
    data: { nome: "Roberto Mendes", whatsapp: "11982223344", documento: "11144477735", endereco: "Av. Paulista, 900 — Bela Vista" },
  });
  const v2 = await prisma.veiculo.create({
    data: { clienteId: c2.id, placa: "FGH4E56", marca: "Toyota", modelo: "Corolla XEi", ano: 2021, cor: "Branco", km: 62000 },
  });

  const c3 = await prisma.cliente.create({
    data: { nome: "Patrícia Souza", whatsapp: "11983334455", email: "patricia@exemplo.com" },
  });
  const v3 = await prisma.veiculo.create({
    data: { clienteId: c3.id, placa: "JKL7M89", marca: "Fiat", modelo: "Argo Drive 1.3", ano: 2020, cor: "Vermelho", km: 51200 },
  });

  const c4 = await prisma.cliente.create({
    data: { nome: "Transportadora Horizonte Ltda", whatsapp: "11984445566", documento: "11222333000181" },
  });
  const v4 = await prisma.veiculo.create({
    data: { clienteId: c4.id, placa: "QWE9R10", marca: "Fiat", modelo: "Strada Freedom", ano: 2023, cor: "Branco", km: 29400 },
  });

  const agora = new Date();
  const horas = (h: number) => new Date(agora.getTime() + h * 3600_000);
  const dias = (d: number) => new Date(agora.getTime() + d * 86400_000);
  const tok = () => randomBytes(24).toString("base64url");

  // Agendamentos (hoje e amanhã)
  const hoje10 = new Date(agora);
  hoje10.setHours(10, 0, 0, 0);
  const hoje14 = new Date(agora);
  hoje14.setHours(14, 0, 0, 0);
  const amanha9 = dias(1);
  amanha9.setHours(9, 0, 0, 0);

  await prisma.agendamento.createMany({
    data: [
      { clienteId: c3.id, veiculoId: v3.id, dataHora: hoje10, servico: "ALINHAMENTO", status: "CONFIRMADO", observacoes: "Carro puxando para a direita", criadoPorId: atendente.id },
      { clienteId: c4.id, veiculoId: v4.id, dataHora: hoje14, servico: "REVISAO", status: "AGENDADO", observacoes: "Revisão dos 30.000 km", criadoPorId: atendente.id },
      { clienteId: c1.id, veiculoId: v1.id, dataHora: amanha9, servico: "BALANCEAMENTO", status: "AGENDADO", criadoPorId: atendente.id },
    ],
  });

  // OS 1: Aguardando aprovação (com link público pronto para teste)
  const os1 = await prisma.ordemServico.create({
    data: {
      clienteId: c1.id,
      veiculoId: v1.id,
      mecanicoId: mecanico.id,
      criadoPorId: atendente.id,
      status: "AGUARDANDO_APROVACAO",
      previsaoEntrega: horas(5),
      relatoCliente: "Vibração no volante acima de 90 km/h e chiado ao frear.",
      kmEntrada: 38500,
      combustivel: "1/2",
      avarias: "Pequeno risco no para-choque traseiro direito.",
      itensDeixados: "Estepe, macaco e chave de roda.",
      subtotal: 51500,
      total: 51500,
      tokenPublico: tok(),
      itens: {
        create: [
          { tipo: "SERVICO", servicoId: servicos[0].id, descricao: servicos[0].nome, quantidade: 1, precoUnitario: 9000, total: 9000 },
          { tipo: "SERVICO", servicoId: servicos[1].id, descricao: servicos[1].nome, quantidade: 1, precoUnitario: 12000, total: 12000 },
          { tipo: "SERVICO", servicoId: servicos[4].id, descricao: servicos[4].nome, quantidade: 1, precoUnitario: 14000, total: 14000 },
          { tipo: "PECA", pecaId: pastilha.id, descricao: pastilha.nome, quantidade: 1, precoUnitario: 16500, total: 16500 },
        ],
      },
      historico: {
        create: { statusNovo: "AGUARDANDO_APROVACAO", usuarioId: atendente.id, observacao: "OS aberta e orçamento enviado" },
      },
    },
  });

  // OS 2: Em serviço (atrasada de propósito para aparecer no dashboard)
  await prisma.ordemServico.create({
    data: {
      clienteId: c2.id,
      veiculoId: v2.id,
      mecanicoId: mecanico.id,
      criadoPorId: atendente.id,
      status: "EM_SERVICO",
      entradaEm: dias(-1),
      previsaoEntrega: horas(-2),
      relatoCliente: "Troca de 2 pneus dianteiros e alinhamento.",
      kmEntrada: 62000,
      combustivel: "3/4",
      subtotal: 111000,
      desconto: 5000,
      total: 106000,
      tokenPublico: tok(),
      orcamentoAprovadoEm: dias(-1),
      orcamentoAprovadoPor: "Cliente (link público)",
      itens: {
        create: [
          { tipo: "PECA", pecaId: pneu.id, descricao: pneu.nome, quantidade: 2, precoUnitario: 46000, total: 92000 },
          { tipo: "SERVICO", servicoId: servicos[2].id, descricao: servicos[2].nome, quantidade: 2, precoUnitario: 3500, total: 7000 },
          { tipo: "SERVICO", servicoId: servicos[1].id, descricao: servicos[1].nome, quantidade: 1, precoUnitario: 12000, total: 12000 },
        ],
      },
      historico: {
        create: [
          { statusNovo: "AGUARDANDO_APROVACAO", usuarioId: atendente.id, createdAt: dias(-1) },
          { statusAnterior: "AGUARDANDO_APROVACAO", statusNovo: "APROVADO", origem: "CLIENTE", createdAt: dias(-1) },
          { statusAnterior: "APROVADO", statusNovo: "EM_SERVICO", usuarioId: mecanico.id, observacao: "Iniciada montagem dos pneus" },
        ],
      },
      notas: {
        create: { usuarioId: mecanico.id, texto: "Rodas dianteiras montadas, iniciando alinhamento 3D." },
      },
    },
  });

  // OS 3: Pronta para entrega
  await prisma.ordemServico.create({
    data: {
      clienteId: c3.id,
      veiculoId: v3.id,
      mecanicoId: mecanico.id,
      criadoPorId: admin.id,
      status: "PRONTO",
      entradaEm: horas(-6),
      previsaoEntrega: horas(1),
      relatoCliente: "Troca de óleo e filtro.",
      kmEntrada: 51200,
      combustivel: "1/4",
      subtotal: 35400,
      total: 35400,
      tokenPublico: tok(),
      orcamentoAprovadoEm: horas(-5),
      orcamentoAprovadoPor: `${admin.nome} (no sistema)`,
      itens: {
        create: [
          { tipo: "SERVICO", servicoId: servicos[3].id, descricao: servicos[3].nome, quantidade: 1, precoUnitario: 8000, total: 8000 },
          { tipo: "PECA", pecaId: oleo.id, descricao: oleo.nome, quantidade: 4, precoUnitario: 5800, total: 23200 },
          { tipo: "PECA", pecaId: filtro.id, descricao: filtro.nome, quantidade: 1, precoUnitario: 4200, total: 4200 },
        ],
      },
      historico: {
        create: [
          { statusNovo: "APROVADO", usuarioId: admin.id, createdAt: horas(-5) },
          { statusAnterior: "APROVADO", statusNovo: "EM_SERVICO", usuarioId: mecanico.id, createdAt: horas(-4) },
          { statusAnterior: "EM_SERVICO", statusNovo: "PRONTO", usuarioId: mecanico.id, observacao: "Veículo lavado e testado" },
        ],
      },
    },
  });

  // OS 4: Entregue hoje (gera faturamento do dia no dashboard)
  const os4 = await prisma.ordemServico.create({
    data: {
      clienteId: c4.id,
      veiculoId: v4.id,
      mecanicoId: mecanico.id,
      criadoPorId: atendente.id,
      status: "ENTREGUE",
      entradaEm: dias(-2),
      entregueEm: agora,
      relatoCliente: "Alinhamento e balanceamento frota.",
      kmEntrada: 29400,
      subtotal: 21000,
      total: 21000,
      estoqueBaixado: true,
      tokenPublico: tok(),
      orcamentoAprovadoEm: dias(-2),
      orcamentoAprovadoPor: "Cliente (link público)",
      itens: {
        create: [
          { tipo: "SERVICO", servicoId: servicos[0].id, descricao: servicos[0].nome, quantidade: 1, precoUnitario: 9000, total: 9000 },
          { tipo: "SERVICO", servicoId: servicos[1].id, descricao: servicos[1].nome, quantidade: 1, precoUnitario: 12000, total: 12000 },
        ],
      },
      historico: {
        create: { statusNovo: "ENTREGUE", usuarioId: atendente.id, observacao: "Entregue e recebido via Pix" },
      },
    },
  });

  await prisma.pagamento.create({
    data: {
      osId: os4.id,
      descricao: `OS nº ${os4.numero}`,
      valor: 21000,
      vencimento: agora,
      formaPagamento: "PIX",
      status: "PAGO",
      pagoEm: agora,
    },
  });

  // Contas a pagar
  await prisma.contaPagar.createMany({
    data: [
      { fornecedor: "Distribuidora Pneus Sul", descricao: "Reposição de estoque", categoria: "Peças", valor: 185000, vencimento: dias(5), status: "PENDENTE", formaPagamento: "TRANSFERENCIA" },
      { fornecedor: "Imobiliária Central", descricao: "Aluguel do galpão", categoria: "Fixo", valor: 320000, vencimento: dias(-2), status: "PAGO", pagoEm: dias(-2), formaPagamento: "PIX" },
    ],
  });

  // Lembretes de retorno
  await prisma.lembrete.createMany({
    data: [
      { clienteId: c2.id, veiculoId: v2.id, tipo: "TROCA_OLEO", dataPrevista: dias(-1), kmPrevisto: 62000, descricao: "Troca de óleo 5W30 + filtro vencendo" },
      { clienteId: c1.id, veiculoId: v1.id, tipo: "REVISAO", dataPrevista: dias(7), kmPrevisto: 40000, descricao: "Revisão preventiva dos 40.000 km" },
    ],
  });

  console.log("Seed concluído!");
  console.log("Logins de demonstração (senha: 123456):");
  console.log("  Admin:     admin@oficina.com");
  console.log("  Atendente: atendente@oficina.com");
  console.log("  Mecânico:  mecanico@oficina.com");
  console.log(`  Link público da OS #${os1.numero}: /acompanhar/${os1.tokenPublico}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
