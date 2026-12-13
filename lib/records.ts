import { z } from "zod";
import { db } from "./db";
import { Stage } from "@/generated/prisma/enums";

const text = z.string().trim().min(1).max(120);
const input = z.union([
  z.object({ name: text, project: text, contact: text, amount: z.int().min(0).max(1000000000) }),
  z.object({ id: z.uuid(), version: z.int().nonnegative(), stage: z.enum(Stage), note: z.string().trim().max(500) }),
]);

export async function save(owner: string, body: unknown) {
  const data = input.parse(body);
  if (!("id" in data)) {
    await db.lead.create({ data: { ...data, owner,
      history: { create: { stage: "NEW", note: "" } },
    } });
    return true;
  }
  const { id, version, stage, note } = data;
  return db.$transaction(async tx => {
    const updated = await tx.lead.updateMany({
      where: { owner, id, version }, data: { stage, version: { increment: 1 } },
    });
    if (updated.count !== 1) return false;
    await tx.event.create({ data: { leadId: id, stage, note } });
    return true;
  });
}

export function list(owner: string) {
  return db.lead.findMany({
    where: { owner }, orderBy: { createdAt: "desc" }, omit: { owner: true },
    include: { history: { orderBy: { createdAt: "desc" } } },
  });
}
