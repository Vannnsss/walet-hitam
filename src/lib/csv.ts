import * as XLSX from "xlsx";

/**
 * Helper export Excel (.xlsx) & CSV RFC 4180.
 */
export function escapeCsvCell(value: unknown): string {
  let str = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const csv = buildCsv(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename.endsWith(".csv") ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export file Excel asli (.xlsx).
 * - Sel string (NIK, No. WA) dipaksa bertipe teks ('s') agar tidak jadi notasi ilmiah / hilang nol di depan.
 * - Kolom URL (linkColumnIndexes) otomatis dijadikan hyperlink aktif yang bisa diklik di Excel.
 */
export function downloadExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: unknown[][],
  linkColumnIndexes: number[] = [],
): void {
  const linkCols = new Set(linkColumnIndexes);
  const safeRows = rows.map((row) =>
    row.map((val, colIdx) => {
      if (val == null) return "";
      if (linkCols.has(colIdx) && typeof val === "string" && /^https?:\/\//.test(val)) {
        return "Buka Berkas";
      }
      return val;
    }),
  );

  const ws = XLSX.utils.aoa_to_sheet([headers, ...safeRows]);

  // Set hyperlink aktif & pastikan cell string tidak dikonversi ke number oleh Excel
  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const addr = XLSX.utils.encode_cell({ r: rIdx + 1, c: cIdx });
      const cell = ws[addr];
      if (!cell) return;

      if (linkCols.has(cIdx) && typeof val === "string" && /^https?:\/\//.test(val)) {
        cell.t = "s";
        cell.v = "Buka Berkas";
        cell.l = { Target: val, Tooltip: "Klik untuk membuka berkas" };
      } else if (typeof val === "string") {
        cell.t = "s";
        cell.z = "@";
      }
    });
  });

  // Lebar kolom otomatis agar rapi dibuka di Excel
  ws["!cols"] = headers.map((h, cIdx) => {
    let maxLen = h.length;
    for (const row of safeRows) {
      const len = String(row[cIdx] ?? "").length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}
