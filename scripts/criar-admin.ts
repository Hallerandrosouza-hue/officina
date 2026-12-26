// Cria o primeiro usuário Admin (ou outro Admin) via linha de comando.
// Uso: npm run criar-admin -- "Nome do Dono" "email@oficina.com.br" "SenhaForte123"
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [, , nome, emailRaw, senha] = process.argv;
  if (!nome || !emailRaw || !senha || senha.length < 6) {
    console.log('Uso: npm run criar-admin -- "Nome Completo" "admin@suaoficina.com.br" "SenhaComMinimo6"');
    process.exit(1);
  }
  const email = emailRaw.trim().toLowerCase();
  const senhaHash = await bcrypt.hash(senha, 12);

  const u = await prisma.usuario.upsert({
    where: { email },
    create: { nome: nome.trim(), email, senhaHash, perfil: "ADMIN", ativo: true },
    update: { nome: nome.trim(), senhaHash, perfil: "ADMIN", ativo: true, sessaoVersao: { increment: 1 } },
  });

  await prisma.configuracao.upsert({
    where: { id: 1 },
    create: { id: 1, nomeOficina: "Minha Oficina" },
    update: {},
  });

  console.log(`Admin pronto: ${u.nome} <${u.email}>`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
