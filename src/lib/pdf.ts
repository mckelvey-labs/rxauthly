import { jsPDF } from "jspdf";

export function letterPdfBytes(title: string, body: string): Uint8Array {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const margin = 64;
  const width = 612 - margin * 2;
  const pageHeight = 792;
  let y = margin;

  const writeLine = (text: string, font: "bold" | "italic" | "normal", size: number, gap: number) => {
    doc.setFont("times", font);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text.length ? text : " ", width) as string[];
    lines.forEach((line) => {
      if (y > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(line, margin, y);
      y += gap;
    });
  };

  writeLine("RxAuthly draft — not sent to a plan", "bold", 12, 16);
  writeLine(title, "italic", 11, 20);
  body.split("\n").forEach((paragraph) => {
    writeLine(paragraph, "normal", 11, 14);
  });
  writeLine("Verify CMS timeframes before you rely on a date in this draft.", "italic", 9, 12);

  const buffer = doc.output("arraybuffer");
  return new Uint8Array(buffer);
}
