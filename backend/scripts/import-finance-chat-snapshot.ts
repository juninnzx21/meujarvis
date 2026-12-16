import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { financialPlanningService } from "../src/services/financialPlanningService.js";

const prisma = new PrismaClient();

function argValue(name: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const file = resolve(process.cwd(), argValue("--file") || "storage/imports/jarvis-finance-chat-snapshot-2026-12-16.json");
  const email = (argValue("--email") || process.env.ADMIN_EMAIL || "admin@jarvis.local").trim().toLowerCase();
  const payload = JSON.parse(await readFile(file, "utf8"));
  if (!payload?.snapshot?.sourceKey || !Array.isArray(payload?.obligations)) throw new Error("Arquivo precisa conter snapshot e obligations.");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`Usuario ${email} nao encontrado; nenhuma conta foi criada.`);
  const result = await financialPlanningService.importChatSnapshot(user.id, payload);
  console.log(`Snapshot financeiro importado com seguranca: ${result.snapshot.id}; obrigacoes processadas=${result.importedObligations}`);
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : "Falha ao importar snapshot financeiro.");
    await prisma.$disconnect();
    process.exit(1);
  });
