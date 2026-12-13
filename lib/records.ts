import { z } from "zod";
import { db } from "./db";
import { Stage } from "@/generated/prisma/enums";

const text = z.string().trim().min(1).max(120);
const budget = z.int().min(0).max(1000000000);
const followUp = z.iso.date().nullable().optional();
const input = z.union([
  z.object({ sample: z.enum(["ru", "en"]) }),
  z.object({ name: text, project: text, contact: text, followUp, amount: budget }),
  z.object({ id: z.uuid(), followUp, version: z.int().nonnegative(), amount: budget.optional(), stage: z.enum(Stage), note: z.string().trim().max(500) }),
]);

export async function save(owner: string, body: unknown) {
  const data = input.parse(body);
  if ("sample" in data) {
    const en = data.sample === "en";
    const examples: [string, string, number, Stage, string][] = [
      ["Forma", en ? "Furniture catalog" : "Каталог мебели", 145000, "NEW", en ? "Review the brief" : "Изучить бриф"],
      ["Nord", en ? "Booking service" : "Онлайн-запись", 96000, "ACTIVE", en ? "Confirm prototype" : "Согласовать прототип"],
      ["Lime", en ? "SEO audit" : "Аудит магазина", 35000, "WON", en ? "Scope approved" : "Объём работ согласован"],
      ["Atlas", en ? "Landing page" : "Лендинг тура", 52000, "LOST", en ? "Launch postponed" : "Запуск перенесли"],
      ["Linea", en ? "Studio website" : "Сайт студии", 82000, "NEW", en ? "Schedule call" : "Назначить звонок"],
    ];
    return db.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${owner}))`;
      if (await tx.lead.count({ where: { owner } })) return false;
      for (const [name, project, amount, stage, note] of examples) {
        await tx.lead.create({ data: {
          followUp: stage === "ACTIVE" ? new Date(Date.now() - 86400000).toISOString().slice(0, 10) : null,
          owner, name: name + (en ? " · Sample" : " · Пример"), contact: name.toLowerCase() + "@example.org",
          project, amount, stage, history: { create: { stage, note } },
        } });
      }
      return true;
    });
  }
  if (!("id" in data)) {
    await db.lead.create({ data: { ...data, owner,
      history: { create: { stage: "NEW", note: "" } },
    } });
    return true;
  }
  const { id, version, stage, note } = data;
  return db.$transaction(async tx => {
    const previous = await tx.lead.findFirst({ where: { owner, id, version }, select: { amount: true, followUp: true } });
    if (!previous) return false;
    const amount = data.amount ?? previous.amount;
    const change = amount === previous.amount ? "" : previous.amount + " ₽ → " + amount + " ₽";
    const nextDate = data.followUp === undefined ? previous.followUp : data.followUp;
    const schedule = previous.followUp === nextDate ? "" : (previous.followUp ?? "—") + " → " + (nextDate ?? "—");
    const message = [change, schedule, note].filter(Boolean).join("\n");
    const updated = await tx.lead.updateMany({
      where: { owner, id, version }, data: { stage, amount, followUp: nextDate, version: { increment: 1 } },
    });
    if (updated.count !== 1) return false;
    await tx.event.create({ data: { leadId: id, stage, note: message } });
    return true;
  });
}

export function list(owner: string) {
  return db.lead.findMany({
    where: { owner }, orderBy: { createdAt: "desc" }, omit: { owner: true },
    include: { history: { orderBy: { createdAt: "desc" } } },
  });
}
