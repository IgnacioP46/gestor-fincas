import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  ownerDocumentFilter,
  ownerSheetFilter,
  ownerReceiptFilter,
  ownerIncidentFilter,
} from "@/lib/documents";
import { hasTestDb, resetDb, seedBasic } from "../helpers/db";

type Seed = Awaited<ReturnType<typeof seedBasic>>;
type Vis = "ADMIN_ONLY" | "UNIT" | "COMMUNITY";

describe.skipIf(!hasTestDb)("qué ve cada propietario (permisos)", () => {
  let s: Seed;

  beforeAll(async () => {
    await resetDb();
    s = await seedBasic();

    const doc = (
      title: string,
      communityId: string,
      visibility: Vis,
      unitId?: string,
    ) =>
      prisma.document.create({
        data: {
          communityId,
          unitId,
          category: "OTHER",
          title,
          originalName: "a.pdf",
          size: 1,
          storagePath: "no-existe.enc",
          mimeType: "application/pdf",
          visibility,
          uploadedById: s.admin.id,
        },
      });
    await doc("A-comunidad", s.communityA.id, "COMMUNITY");
    await doc("A-piso1", s.communityA.id, "UNIT", s.unitA1.id);
    await doc("A-piso2", s.communityA.id, "UNIT", s.unitA2.id);
    await doc("A-admin", s.communityA.id, "ADMIN_ONLY");
    await doc("B-comunidad", s.communityB.id, "COMMUNITY");

    const sheet = (
      title: string,
      communityId: string,
      visibility: Vis,
      unitId?: string,
    ) =>
      prisma.accountSheet.create({
        data: { communityId, unitId, title, visibility, columns: [], rows: [] },
      });
    await sheet("hoja-A-comunidad", s.communityA.id, "COMMUNITY");
    await sheet("hoja-A-piso1", s.communityA.id, "UNIT", s.unitA1.id);
    await sheet("hoja-A-admin", s.communityA.id, "ADMIN_ONLY");
    await sheet("hoja-B-comunidad", s.communityB.id, "COMMUNITY");

    const section = await prisma.accountSection.create({
      data: { name: "Sec" },
    });
    const receipt = (
      name: string,
      communityId: string,
      visibility: Vis,
      unitId?: string,
    ) =>
      prisma.receipt.create({
        data: {
          communityId,
          unitId,
          sectionId: section.id,
          visibility,
          originalName: name,
          mimeType: "application/pdf",
          size: 1,
          storagePath: "no-existe.enc",
        },
      });
    await receipt("rec-A-comunidad", s.communityA.id, "COMMUNITY");
    await receipt("rec-A-piso2", s.communityA.id, "UNIT", s.unitA2.id);
    await receipt("rec-A-admin", s.communityA.id, "ADMIN_ONLY");
    await receipt("rec-B-comunidad", s.communityB.id, "COMMUNITY");

    const inc = (
      title: string,
      communityId: string,
      status: "PENDING_REVIEW" | "OPEN" | "REJECTED",
      visibility: Vis,
      opts: { unitId?: string; reportedById?: string } = {},
    ) =>
      prisma.incident.create({
        data: {
          communityId,
          title,
          description: "d",
          status,
          visibility,
          ...opts,
        },
      });
    await inc(
      "inc-propia-pendiente",
      s.communityA.id,
      "PENDING_REVIEW",
      "ADMIN_ONLY",
      {
        reportedById: s.u1.id,
      },
    );
    await inc(
      "inc-ajena-pendiente",
      s.communityA.id,
      "PENDING_REVIEW",
      "COMMUNITY",
      {
        reportedById: s.u2.id,
      },
    );
    await inc("inc-abierta-comunidad", s.communityA.id, "OPEN", "COMMUNITY");
    await inc("inc-abierta-admin", s.communityA.id, "OPEN", "ADMIN_ONLY");
    await inc("inc-abierta-B", s.communityB.id, "OPEN", "COMMUNITY");
    await inc("inc-rechazada", s.communityA.id, "REJECTED", "COMMUNITY");
    await inc("inc-abierta-piso2", s.communityA.id, "OPEN", "UNIT", {
      unitId: s.unitA2.id,
    });
  });

  const docTitles = async (userId: string) => {
    const f = await ownerDocumentFilter(userId);
    if (!f) return null;
    return (await prisma.document.findMany({ where: f }))
      .map((d) => d.title)
      .sort();
  };

  it("documentos: el propietario 1 ve lo de su comunidad y su piso, nada más", async () => {
    expect(await docTitles(s.u1.id)).toEqual(["A-comunidad", "A-piso1"]);
  });

  it("documentos: el propietario 2 no ve el piso del 1", async () => {
    expect(await docTitles(s.u2.id)).toEqual(["A-comunidad", "A-piso2"]);
  });

  it("documentos: el propietario de otra comunidad solo ve la suya", async () => {
    expect(await docTitles(s.u3.id)).toEqual(["B-comunidad"]);
  });

  it("nadie sin cuenta activa de propietario recibe permisos", async () => {
    for (const id of [s.uPending.id, s.uDisabled.id, s.admin.id]) {
      expect(await ownerDocumentFilter(id)).toBeNull();
      expect(await ownerSheetFilter(id)).toBeNull();
      expect(await ownerReceiptFilter(id)).toBeNull();
      expect(await ownerIncidentFilter(id)).toBeNull();
    }
    expect(await ownerDocumentFilter("id-que-no-existe")).toBeNull();
  });

  it("hojas de cuentas: respetan comunidad, piso y solo-administración", async () => {
    const f = (await ownerSheetFilter(s.u1.id))!;
    const t = (await prisma.accountSheet.findMany({ where: f }))
      .map((x) => x.title)
      .sort();
    expect(t).toEqual(["hoja-A-comunidad", "hoja-A-piso1"]);
  });

  it("recibos: respetan comunidad, piso y solo-administración", async () => {
    const f2 = (await ownerReceiptFilter(s.u2.id))!;
    const t2 = (await prisma.receipt.findMany({ where: f2 }))
      .map((x) => x.originalName)
      .sort();
    expect(t2).toEqual(["rec-A-comunidad", "rec-A-piso2"]);

    const f1 = (await ownerReceiptFilter(s.u1.id))!;
    const t1 = (await prisma.receipt.findMany({ where: f1 })).map(
      (x) => x.originalName,
    );
    expect(t1).toEqual(["rec-A-comunidad"]);
  });

  it("averías: ve las suyas en cualquier estado y las confirmadas que le tocan", async () => {
    const f = (await ownerIncidentFilter(s.u1.id))!;
    const t = (await prisma.incident.findMany({ where: f }))
      .map((x) => x.title)
      .sort();
    expect(t).toEqual(["inc-abierta-comunidad", "inc-propia-pendiente"]);
  });

  it("averías: no ve pendientes ajenas, rechazadas, ocultas, de otra comunidad ni de otro piso", async () => {
    const f = (await ownerIncidentFilter(s.u1.id))!;
    const t = (await prisma.incident.findMany({ where: f })).map(
      (x) => x.title,
    );
    for (const no of [
      "inc-ajena-pendiente",
      "inc-rechazada",
      "inc-abierta-admin",
      "inc-abierta-B",
      "inc-abierta-piso2",
    ]) {
      expect(t).not.toContain(no);
    }
  });

  it("averías: el propietario 2 sí ve la de su piso", async () => {
    const f = (await ownerIncidentFilter(s.u2.id))!;
    const t = (await prisma.incident.findMany({ where: f })).map(
      (x) => x.title,
    );
    expect(t).toContain("inc-abierta-piso2");
    expect(t).toContain("inc-ajena-pendiente"); // la reportó él mismo
  });
});
