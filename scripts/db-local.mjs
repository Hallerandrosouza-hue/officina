// Sobe um PostgreSQL local (sem Docker) para desenvolvimento e testes.
// Uso: npm run db:local   (deixe rodando; Ctrl+C para parar)
// Requer o pacote de desenvolvimento "embedded-postgres" (npm i -D embedded-postgres).
import { existsSync } from "node:fs";
import path from "node:path";

const { default: EmbeddedPostgres } = await import("embedded-postgres").catch(() => {
  console.error("Pacote 'embedded-postgres' não encontrado. Rode: npm i -D embedded-postgres");
  process.exit(1);
});

const dir = path.resolve(".pgdata");
const porta = Number(process.env.PG_PORT || 5433);
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "postgres",
  password: "postgres",
  port: porta,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

if (!existsSync(path.join(dir, "PG_VERSION"))) {
  console.log("Inicializando banco local em", dir);
  await pg.initialise();
}
await pg.start();
try {
  await pg.createDatabase("oficina");
  console.log("Banco 'oficina' criado.");
} catch {
  /* já existe */
}
console.log(`PostgreSQL local rodando em postgresql://postgres:postgres@localhost:${porta}/oficina`);

const parar = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", parar);
process.on("SIGTERM", parar);
setInterval(() => {}, 1 << 30);
