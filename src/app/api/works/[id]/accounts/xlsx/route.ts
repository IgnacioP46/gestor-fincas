// Descarga de las cuentas de una obra en Excel (con fórmulas): solo administradores.
import ExcelJS from "exceljs";
import { requireAdmin } from "@/lib/guards";
import { loadWorkAccounts, fileSlug } from "@/lib/work-accounts";
import { adminLabel } from "@/lib/admin-tasks";

const EURO = '#,##0.00" €"';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }

  const { id } = await ctx.params;
  const d = await loadWorkAccounts(id);
  if (!d) return new Response("No encontrado", { status: 404 });

  const wb = new ExcelJS.Workbook();
  wb.creator = "ADGES Administración de Fincas";

  // ---------- Hoja "Cuentas" ----------
  const ws = wb.addWorksheet("Cuentas");
  ws.columns = [{ width: 18 }, { width: 42 }, { width: 16 }, { width: 20 }];

  ws.getCell("A1").value = `Obra: ${d.title}`;
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.getCell("A2").value = `Comunidad: ${d.community}`;

  const first = 9; // primera fila de pagos
  const last = first + d.rows.length - 1;
  const euros = (c: number) => c / 100;

  ws.getCell("A4").value = "Presupuesto";
  ws.getCell("B4").value = d.budget == null ? null : euros(d.budget);
  ws.getCell("A5").value = "Pagado";
  ws.getCell("B5").value =
    d.rows.length > 0
      ? { formula: `SUM(C${first}:C${last})`, result: euros(d.paid) }
      : 0;
  ws.getCell("A6").value = "Restante por pagar";
  ws.getCell("B6").value =
    d.budget == null
      ? ""
      : { formula: "B4-B5", result: euros(d.remaining ?? 0) };
  for (const r of [4, 5, 6]) {
    ws.getCell(`A${r}`).font = { bold: true };
    ws.getCell(`B${r}`).numFmt = EURO;
    ws.getCell(`B${r}`).alignment = { horizontal: "left" };
  }

  // Cabecera de la tabla
  const head = ws.getRow(8);
  head.values = ["Fecha", "Concepto", "Pago", "Queda por pagar"];
  head.font = { bold: true };
  head.eachCell((c) => {
    c.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE5E7EB" },
    };
  });
  ws.getCell("C8").alignment = { horizontal: "right" };
  ws.getCell("D8").alignment = { horizontal: "right" };

  // Pagos: el "queda por pagar" es una fórmula (presupuesto − pagos acumulados)
  d.rows.forEach((r, i) => {
    const row = first + i;
    ws.getCell(`A${row}`).value = r.date;
    ws.getCell(`A${row}`).numFmt = "dd/mm/yyyy";
    ws.getCell(`A${row}`).alignment = { horizontal: "left" };
    ws.getCell(`B${row}`).value = r.concept ?? "";
    ws.getCell(`C${row}`).value = euros(r.amountCents);
    ws.getCell(`C${row}`).numFmt = EURO;
    if (d.budget != null) {
      ws.getCell(`D${row}`).value = {
        formula: `$B$4-SUM($C$${first}:C${row})`,
        result: euros(r.leftCents ?? 0),
      };
      ws.getCell(`D${row}`).numFmt = EURO;
    }
  });
  ws.views = [{ state: "frozen", ySplit: 8 }];

  // ---------- Hoja "Notas" ----------
  const wn = wb.addWorksheet("Notas");
  wn.columns = [{ width: 14 }, { width: 24 }, { width: 90 }];
  wn.getRow(1).values = ["Fecha", "Autor", "Nota"];
  wn.getRow(1).font = { bold: true };
  d.notes.forEach((n, i) => {
    const row = i + 2;
    wn.getCell(`A${row}`).value = n.createdAt;
    wn.getCell(`A${row}`).numFmt = "dd/mm/yyyy";
    wn.getCell(`A${row}`).alignment = { horizontal: "left", vertical: "top" };
    wn.getCell(`B${row}`).value = n.author ? adminLabel(n.author) : "";
    wn.getCell(`B${row}`).alignment = { vertical: "top" };
    wn.getCell(`C${row}`).value = n.text;
    wn.getCell(`C${row}`).alignment = { wrapText: true, vertical: "top" };
  });

  const buf = await wb.xlsx.writeBuffer();
  return new Response(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Cuentas-${fileSlug(d.title)}.xlsx"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
