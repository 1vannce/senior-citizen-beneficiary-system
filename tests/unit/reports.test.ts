import { describe, expect, it } from "vitest";
import { Workbook } from "exceljs";
import { releasedBetween, toXlsx } from "@/lib/reports";

describe("releasedBetween", () => {
  it("covers whole days in Manila time", () => {
    const r = releasedBetween("2026-11-03", "2026-11-03");
    expect(r.gte?.toISOString()).toBe("2026-11-02T16:00:00.000Z"); // 3 Nov 00:00 Manila
    expect(r.lt?.toISOString()).toBe("2026-11-03T16:00:00.000Z"); // 4 Nov 00:00 Manila
  });
  it("includes a claim at 7 AM Manila time, which is still the day before in UTC", () => {
    const r = releasedBetween("2026-11-03", "2026-11-03");
    const claim = new Date("2026-11-03T07:00:00+08:00");
    expect(claim >= r.gte! && claim < r.lt!).toBe(true);
  });
  it("leaves out a side that was not picked", () => {
    expect(releasedBetween("", null)).toEqual({});
    expect(Object.keys(releasedBetween(null, "2026-11-03"))).toEqual(["lt"]);
  });
});

describe("toXlsx", () => {
  const cols = [
    ["name", "Name"],
    ["oscaIdNo", "OSCA ID"],
  ] as const;
  async function sheet(rows: Record<string, string>[]) {
    const wb = new Workbook();
    await wb.xlsx.load(await toXlsx(rows, cols, "Test report"));
    return wb.worksheets[0];
  }

  it("has the title, then the headers shown on screen, then one row per record", async () => {
    const ws = await sheet([{ name: "Peña, Niño", oscaIdNo: "123456789012" }]);
    expect(ws.getCell("A2").value).toBe("Test report");
    expect([ws.getCell("A4").value, ws.getCell("B4").value]).toEqual(["Name", "OSCA ID"]);
    expect(ws.getCell("A5").text).toBe("Peña, Niño");
  });
  it("keeps long ID numbers as text", async () => {
    const ws = await sheet([{ name: "x", oscaIdNo: "01234567891" }]);
    expect(ws.getCell("B5").text).toBe("01234567891");
  });
  it("stores a value starting with = as text, not a formula", async () => {
    const ws = await sheet([{ name: "=HYPERLINK(1)", oscaIdNo: "x" }]);
    expect(ws.getCell("A5").formula).toBeUndefined();
    expect(ws.getCell("A5").text).toBe("=HYPERLINK(1)");
  });
  it("writes only the header row when there are no rows", async () => {
    const ws = await sheet([]);
    expect(ws.rowCount).toBe(4);
  });
});
