// Teste automatizado dos critérios de aceite do sistema Guará Six Oficina.
// Uso: npm run test:aceite
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma";
import { podeAcessarRota } from "../src/lib/permissoes";
import {
  adicionarItem,
  alterarStatus,
  aprovarOrcamentoPorToken,
  atribuirMecanico,
  entregarOS,
} from "../src/lib/servicos/os";
import {
  converterAgendamentoEmOS,
  resumoDashboard,
  salvarAgendamento,
} from "../src/lib/servicos/operacoes";

async function main() {
  console.log("Iniciando testes de aceite Guará Six Oficina...\n");

  const [admin, atendente, mecanico] = await Promise.all([
    prisma.usuario.findUniqueOrThrow({ where: { email: "admin@oficina.com" } }),
    prisma.usuario.findUniqueOrThrow({ where: { email: "atendente@oficina.com" } }),
    prisma.usuario.findUniqueOrThrow({ where: { email: "mecanico@oficina.com" } }),
  ]);

  const atorAdmin = { id: admin.id, perfil: admin.perfil, nome: admin.nome };
  const atorAtend = { id: atendente.id, perfil: atendente.perfil, nome: atendente.nome };
  const atorMec = { id: mecanico.id, perfil: mecanico.perfil, nome: mecanico.nome };

  // Critério 1: Perfis e permissões de rota
  assert.equal(podeAcessarRota("ADMIN", "/financeiro"), true);
  assert.equal(podeAcessarRota("ADMIN", "/configuracoes"), true);
  assert.equal(podeAcessarRota("ATENDENTE", "/financeiro"), false);
  assert.equal(podeAcessarRota("ATENDENTE", "/configuracoes"), false);
  assert.equal(podeAcessarRota("ATENDENTE", "/agenda"), true);
  assert.equal(podeAcessarRota("MECANICO", "/agenda"), false);
  assert.equal(podeAcessarRota("MECANICO", "/financeiro"), false);
  assert.equal(podeAcessarRota("MECANICO", "/os"), true);
  console.log("✓ Critério 1: Permissões por perfil (Admin, Atendente, Mecânico) conferidas.");

  // Cria cliente, veículo e peça isolados para este teste
  const cliente = await prisma.cliente.create({
    data: { nome: "Cliente Teste Aceite", whatsapp: "11999990000" },
  });
  const veiculo = await prisma.veiculo.create({
    data: { clienteId: cliente.id, placa: `TST${Math.floor(1000 + Math.random() * 8999)}`, marca: "Honda", modelo: "Fit", ano: 2020, km: 45000 },
  });
  const peca = await prisma.peca.create({
    data: { nome: "Pastilha Teste Aceite", categoria: "Freio", unidade: "jogo", quantidade: 10, estoqueMinimo: 2, custo: 5000, precoVenda: 15000 },
  });

  const dashAntes = await resumoDashboard(atorAdmin);

  // Critério 2: Agendamento → OS
  const ag = await salvarAgendamento(atorAtend, {
    clienteId: cliente.id,
    veiculoId: veiculo.id,
    dataHora: new Date(Date.now() + 3600_000),
    duracaoMin: 60,
    servico: "FREIOS",
    observacoes: "Teste de aceite completo",
  });
  const os = await converterAgendamentoEmOS(atorAtend, ag.id);
  assert.equal(os.status, "AGUARDANDO_APROVACAO");
  await atribuirMecanico(atorAtend, os.id, mecanico.id);

  // Critério 3 (parte 1): Adicionar peça à OS
  await adicionarItem(atorAtend, os.id, {
    tipo: "PECA",
    pecaId: peca.id,
    quantidade: 2,
    precoUnitario: 15000,
    desconto: 0,
  });

  const dashDurante = await resumoDashboard(atorAdmin);
  assert.equal(dashDurante.naOficina, dashAntes.naOficina + 1);
  assert.equal(dashDurante.aguardandoAprovacao, dashAntes.aguardandoAprovacao + 1);

  // Critério 4: Cliente abre link público e aprova orçamento
  await aprovarOrcamentoPorToken(os.tokenPublico);
  const osAprovada = await prisma.ordemServico.findUniqueOrThrow({ where: { id: os.id } });
  assert.equal(osAprovada.status, "APROVADO");
  assert.ok(osAprovada.orcamentoAprovadoEm);

  // Mecânico avança etapas: Em serviço → Pronto
  await alterarStatus(atorMec, os.id, "EM_SERVICO", "Iniciando troca");
  await alterarStatus(atorMec, os.id, "PRONTO", "Freios revisados");

  // Mecânico NÃO pode entregar OS (apenas equipe)
  await assert.rejects(() => entregarOS(atorMec, os.id, { formaPagamento: "PIX", parcelas: 1, recebidoAgora: true }));

  // Critério 2 & 3 (parte 2): Entrega gera conta a receber e baixa estoque
  await entregarOS(atorAtend, os.id, {
    formaPagamento: "PIX",
    parcelas: 2,
    recebidoAgora: true,
    lembrete: { tipo: "REVISAO", kmPrevisto: 55000, descricao: "Revisão pós-freios" },
  });

  const pecaDepois = await prisma.peca.findUniqueOrThrow({ where: { id: peca.id } });
  assert.equal(pecaDepois.quantidade, 8, "Estoque deveria baixar de 10 para 8");

  const pagamentos = await prisma.pagamento.findMany({ where: { osId: os.id }, orderBy: { parcela: "asc" } });
  assert.equal(pagamentos.length, 2, "Deveria gerar 2 parcelas");
  assert.equal(pagamentos[0].status, "PAGO");
  assert.equal(pagamentos[1].status, "PENDENTE");

  const historico = await prisma.historicoStatusOS.findMany({ where: { osId: os.id } });
  assert.ok(historico.length >= 5, "Histórico deveria registrar todas as etapas");

  // Critério 5: Dashboard reflete os números reais do dia (Admin vê financeiro; Atendente não)
  const dashDepois = await resumoDashboard(atorAdmin);
  const dashAtend = await resumoDashboard(atorAtend);
  assert.equal(dashDepois.naOficina, dashAntes.naOficina);
  assert.ok(dashDepois.financeiro && dashDepois.financeiro.faturamentoDia >= osAprovada.total);
  assert.equal(dashAtend.financeiro, null, "Atendente não pode ver financeiro consolidado");

  console.log("✓ Critério 2: Agendamento → OS → etapas → Entregue + contas a receber OK.");
  console.log("✓ Critério 3: Peça adicionada à OS e estoque baixado automaticamente (10 → 8) OK.");
  console.log("✓ Critério 4: Aprovação de orçamento pelo token público OK.");
  console.log("✓ Critério 5: Dashboard reflete números reais e oculta financeiro do Atendente OK.");

  // Limpeza dos dados criados pelo teste
  await prisma.$transaction([
    prisma.lembrete.deleteMany({ where: { osId: os.id } }),
    prisma.movimentacaoEstoque.deleteMany({ where: { pecaId: peca.id } }),
    prisma.pagamento.deleteMany({ where: { osId: os.id } }),
    prisma.agendamento.delete({ where: { id: ag.id } }),
    prisma.ordemServico.delete({ where: { id: os.id } }),
    prisma.peca.delete({ where: { id: peca.id } }),
    prisma.veiculo.delete({ where: { id: veiculo.id } }),
    prisma.cliente.delete({ where: { id: cliente.id } }),
  ]);

  console.log("\nTodos os testes de aceite passaram com sucesso!");
}

main()
  .catch((e) => {
    console.error("FALHA NO TESTE DE ACEITE:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
