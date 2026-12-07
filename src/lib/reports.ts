const DAY_MS = 86_400_000;

// A "From" and "To" date picked on the report screen cover whole days in Manila time (UTC+8, no daylight saving).
export function releasedBetween(from?: string | null, to?: string | null): { gte?: Date; lt?: Date } {
  return {
    ...(from ? { gte: new Date(`${from}T00:00:00+08:00`) } : {}),
    ...(to ? { lt: new Date(new Date(`${to}T00:00:00+08:00`).getTime() + DAY_MS) } : {}),
  };
}

// A styled Excel workbook of the rows shown on screen: title, generated date, colored header row,
// banded rows, borders, frozen header and filter. Every value is written as text, so Excel keeps
// dates and long ID numbers as typed and never runs a value as a formula.
export async function toXlsx(
  rows: Record<string, string>[],
  cols: readonly (readonly [string, string])[],
  title: string,
): Promise<ArrayBuffer> {
  const { Workbook } = await import("exceljs");
  const wb = new Workbook();
  const ws = wb.addWorksheet("Report", { views: [{ state: "frozen", ySplit: 4, showGridLines: false }] });
  const last = cols.length;
  const line = { style: "thin" as const, color: { argb: "FFD0D5DD" } };
  const border = { top: line, left: line, bottom: line, right: line };

  ws.mergeCells(1, 1, 1, last);
  Object.assign(ws.getCell(1, 1), { value: "SCBVS / OSCA Beneficiary Verification" });
  ws.getCell(1, 1).font = { bold: true, size: 11, color: { argb: "FF1D4ED8" } };
  ws.mergeCells(2, 1, 2, last);
  ws.getCell(2, 1).value = title;
  ws.getCell(2, 1).font = { bold: true, size: 16, color: { argb: "FF101828" } };
  ws.mergeCells(3, 1, 3, last);
  ws.getCell(3, 1).value = `Generated ${new Date().toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" })} · ${rows.length} record${rows.length === 1 ? "" : "s"}`;
  ws.getCell(3, 1).font = { italic: true, size: 10, color: { argb: "FF667085" } };
  ws.getRow(2).height = 24;

  const header = ws.getRow(4);
  cols.forEach(([, h], i) => {
    const c = header.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
    c.alignment = { vertical: "middle", horizontal: "left" };
    c.border = border;
  });
  header.height = 22;

  rows.forEach((r, ri) => {
    const row = ws.getRow(5 + ri);
    cols.forEach(([key], i) => {
      const c = row.getCell(i + 1);
      c.value = { richText: [{ text: r[key] ?? "" }] }; // plain text, never a formula
      c.alignment = { vertical: "middle", horizontal: "left" };
      c.border = border;
      if (ri % 2 === 1) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F6FF" } };
    });
  });

  cols.forEach(([key, h], i) => {
    const longest = rows.reduce((m, r) => Math.max(m, (r[key] ?? "").length), h.length);
    ws.getColumn(i + 1).width = Math.min(Math.max(longest + 3, 12), 45);
  });
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: last } };
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
