// Remove TODOS os dados operacionais (clientes, veículos, OS, estoque, financeiro, agendamentos, lembretes)
// e os usuários de demonstração (@oficina.com). Use antes de colocar a oficina real em produção.
// Uso: npm run db:limpar-demo -- --confirmar
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  if (!process.argv.includes("--confirmar")) {
    console.log("Atenção: este comando apaga TODOS os registros de demonstração do banco.");
    console.log("Para confirmar, execute:  npm run db:limpar-demo -- --confirmar");
    process.exit(1);
  }

  await prisma.$transaction([
    prisma.fotoOS.deleteMany(),
    prisma.notaOS.deleteMany(),
    prisma.historicoStatusOS.deleteMany(),
    prisma.movimentacaoEstoque.deleteMany(),
    prisma.pagamento.deleteMany(),
    prisma.contaPagar.deleteMany(),
    prisma.lembrete.deleteMany(),
    prisma.agendamento.deleteMany(),
    prisma.itemOS.deleteMany(),
    prisma.ordemServico.deleteMany(),
    prisma.peca.deleteMany(),
    prisma.veiculo.deleteMany(),
    prisma.cliente.deleteMany(),
    prisma.usuario.deleteMany({
      where: { email: { in: ["admin@oficina.com", "atendente@oficina.com", "mecanico@oficina.com"] } },
    }),
  ]);

  console.log("Dados de demonstração removidos com sucesso!");
  console.log("Agora crie o seu primeiro usuário Admin com:  npm run criar-admin");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
