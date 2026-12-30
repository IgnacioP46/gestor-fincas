import { describe, it, expect, beforeEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { hasTestDb, resetDb, seedBasic } from "../helpers/db";

// Los tests nunca envían correos de verdad
vi.mock("@/lib/security-mail", () => ({ sendSecurityMail: vi.fn() }));

import { runRetention, NOTICE_DAYS } from "@/lib/retention";

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
const years = (n: number) => ago(n * 365.25 + 5);

type Seed = Awaited<ReturnType<typeof seedBasic>>;

describe.skipIf(!hasTestDb)("caducidad de archivos", () => {
  let s: Seed;
  beforeEach(async () => {
    await resetDb();
    s = await seedBasic();
  });

  const doc = (
    category: "NOTICE" | "BYLAWS" | "LAW" | "MINUTES",
    createdAt: Date,
    title = `doc-${category}`,
  ) =>
    prisma.document.create({
      data: {
        communityId: s.communityA.id,
        category,
        title,
        originalName: "a.pdf",
        size: 1,
        storagePath: "no-existe.enc",
        mimeType: "application/pdf",
        uploadedById: s.admin.id,
        createdAt,
      },
    });

  it("convocatorias/poderes: caducan a los 5 años; lo demás no caduca nunca", async () => {
    await doc("NOTICE", years(6), "convocatoria-vieja");
    await doc("NOTICE", years(1), "convocatoria-reciente");
    await doc("BYLAWS", years(40));
    await doc("LAW", years(40));
    await doc("MINUTES", years(40));

    const r = await runRetention();
    expect(r.marked).toBe(1);

    const marks = await prisma.retentionMark.findMany();
    expect(marks).toHaveLength(1);
    expect(marks[0].name).toBe("convocatoria-vieja");
    const days = (marks[0].purgeAt.getTime() - Date.now()) / DAY;
    expect(days).toBeGreaterThan(NOTICE_DAYS - 1);
    expect(days).toBeLessThan(NOTICE_DAYS + 1);

    // Avisar no borra nada todavía
    expect(await prisma.document.count()).toBe(5);
  });

  it("inspecciones: caduca lo de más de 10 años, pero se conserva el último documento", async () => {
    const [ite, oca] = await Promise.all([
      prisma.inspectionType.create({ data: { name: "ITE" } }),
      prisma.inspectionType.create({ data: { name: "OCA" } }),
    ]);
    const insp1 = await prisma.inspection.create({
      data: { communityId: s.communityA.id, typeId: ite.id },
    });
    const insp2 = await prisma.inspection.create({
      data: { communityId: s.communityA.id, typeId: oca.id },
    });
    const idoc = (inspectionId: string, name: string, createdAt: Date) =>
      prisma.inspectionDocument.create({
        data: {
          inspectionId,
          originalName: name,
          mimeType: "application/pdf",
          size: 1,
          storagePath: "no-existe.enc",
          createdAt,
        },
      });
    await idoc(insp1.id, "ite-12-años", years(12));
    await idoc(insp1.id, "ite-11-años", years(11));
    await idoc(insp1.id, "ite-reciente", years(1));
    await idoc(insp2.id, "oca-unica-12-años", years(12)); // es la única: se conserva

    await runRetention();
    const names = (await prisma.retentionMark.findMany())
      .map((m) => m.name)
      .sort();
    expect(names).toEqual(["ite-11-años", "ite-12-años"]);
  });

  it("presupuestos: caducan los no aceptados sin cambios en 30 días; los aceptados nunca", async () => {
    const quote = (status: string, updatedAt: Date) =>
      prisma.quote.create({
        data: {
          communityId: s.communityA.id,
          status,
          updatedAt,
          companyName: status,
        },
      });
    const qdoc = (quoteId: string, name: string, createdAt: Date) =>
      prisma.quoteDocument.create({
        data: {
          quoteId,
          originalName: name,
          mimeType: "application/pdf",
          size: 1,
          storagePath: "no-existe.enc",
          createdAt,
        },
      });

    const viejo = await quote("RECEIVED", ago(60));
    const aceptado = await quote("ACCEPTED", ago(60));
    const reciente = await quote("RECEIVED", new Date());
    await qdoc(viejo.id, "presupuesto-viejo", ago(60));
    await qdoc(aceptado.id, "presupuesto-aceptado", ago(60));
    await qdoc(reciente.id, "presupuesto-tocado-hoy", ago(60));

    await runRetention();
    const names = (await prisma.retentionMark.findMany()).map((m) => m.name);
    expect(names).toEqual(["presupuesto-viejo"]);
  });

  it("al cumplirse el aviso se borra el archivo y su ficha, y queda en el registro", async () => {
    const d = await doc("NOTICE", years(6));
    await runRetention();
    await prisma.retentionMark.updateMany({ data: { purgeAt: ago(1) } });

    const r = await runRetention();
    expect(r.purged).toBe(1);
    expect(
      await prisma.document.findUnique({ where: { id: d.id } }),
    ).toBeNull();
    expect(await prisma.retentionMark.count()).toBe(0);
    expect(
      await prisma.auditLog.count({ where: { action: "RETENTION_PURGE" } }),
    ).toBe(1);
  });

  it("«Conservar» evita el borrado aunque haya vencido el aviso", async () => {
    const d = await doc("NOTICE", years(6));
    await runRetention();
    await prisma.retentionMark.updateMany({
      data: { keep: true, purgeAt: ago(1) },
    });

    const r = await runRetention();
    expect(r.purged).toBe(0);
    expect(
      await prisma.document.findUnique({ where: { id: d.id } }),
    ).not.toBeNull();
  });

  it("un aviso que ya no procede se retira solo", async () => {
    const d = await doc("NOTICE", years(6));
    await runRetention();
    expect(await prisma.retentionMark.count()).toBe(1);

    await prisma.document.update({
      where: { id: d.id },
      data: { createdAt: new Date() },
    });
    const r = await runRetention();
    expect(r.cleaned).toBe(1);
    expect(await prisma.retentionMark.count()).toBe(0);
  });

  it("la limpieza de seguridad borra registros de auditoría de más de un año", async () => {
    await prisma.auditLog.create({ data: { action: "VIEJO", at: ago(400) } });
    await prisma.auditLog.create({ data: { action: "NUEVO", at: ago(10) } });
    await runRetention();
    const acts = (await prisma.auditLog.findMany()).map((a) => a.action);
    expect(acts).toContain("NUEVO");
    expect(acts).not.toContain("VIEJO");
  });
});
