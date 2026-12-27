import path from "node:path";
import PDFDocument from "pdfkit";

// Небольшой набор блоков для отчёта A4: заголовки, строки «название — значение», таблицы с переносом страниц, график.
const FONTS = path.join(process.cwd(), "assets/fonts");
const INK = "#1a1a1a", MUTED = "#666666", LINE = "#d5d5d5", ACCENT = "#c2500a";
const LEFT = 45, WIDTH = 595.28 - LEFT * 2, BOTTOM = 841.89 - 60;

export type Column = { title: string; width: number; align?: "left" | "right" }; // width — доля ширины листа

export class ReportPdf {
  private doc = new PDFDocument({ size: "A4", margins: { top: 45, bottom: 45, left: LEFT, right: LEFT }, bufferPages: true, font: path.join(FONTS, "DejaVuSansCondensed.ttf"), info: { Title: "Сводка показателей здоровья" } });
  private chunks: Buffer[] = [];
  private done: Promise<Buffer>;

  constructor() {
    this.done = new Promise((resolve, reject) => {
      this.doc.on("data", (c: Buffer) => this.chunks.push(c));
      this.doc.on("end", () => resolve(Buffer.concat(this.chunks)));
      this.doc.on("error", reject);
    });
    this.doc.registerFont("text", path.join(FONTS, "DejaVuSansCondensed.ttf"));
    this.doc.registerFont("bold", path.join(FONTS, "DejaVuSansCondensed-Bold.ttf"));
  }

  private room(height: number) { if (this.doc.y + height > BOTTOM) this.doc.addPage(); }

  title(text: string, sub: string) {
    this.doc.font("bold").fontSize(18).fillColor(INK).text(text, LEFT, this.doc.y, { width: WIDTH });
    this.doc.moveDown(0.2).font("text").fontSize(10).fillColor(MUTED).text(sub, { width: WIDTH });
  }

  heading(text: string) {
    this.room(90); // заголовок не остаётся один внизу страницы
    this.doc.moveDown(1);
    this.doc.font("bold").fontSize(13).fillColor(ACCENT).text(text, LEFT, this.doc.y, { width: WIDTH });
    this.doc.moveDown(0.3);
  }

  note(text: string) {
    this.doc.font("text").fontSize(9);
    this.room(this.doc.heightOfString(text, { width: WIDTH }) + 4);
    this.doc.fillColor(MUTED).text(text, LEFT, this.doc.y, { width: WIDTH }).moveDown(0.3);
  }

  facts(rows: [string, string][]) {
    for (const [label, value] of rows) {
      this.doc.font("bold").fontSize(10);
      const h = Math.max(14, this.doc.heightOfString(value, { width: WIDTH * 0.6 }) + 3);
      this.room(h);
      const y = this.doc.y;
      this.doc.font("text").fillColor(MUTED).text(label, LEFT, y, { width: WIDTH * 0.38 });
      this.doc.font("bold").fillColor(INK).text(value, LEFT + WIDTH * 0.4, y, { width: WIDTH * 0.6 });
      this.doc.y = y + h;
    }
  }

  // marked — строки, которые нужно выделить жирным.
  table(columns: Column[], rows: string[][], marked: boolean[] = []) {
    const pad = 4;
    const draw = (cells: string[], font: "text" | "bold", color: string) => {
      this.doc.font(font).fontSize(9);
      const h = Math.max(...cells.map((c, i) => this.doc.heightOfString(c || " ", { width: columns[i].width * WIDTH - pad * 2 }))) + pad * 2;
      if (this.doc.y + h > BOTTOM) { this.doc.addPage(); if (font !== "bold" || color !== MUTED) draw(columns.map((c) => c.title), "bold", MUTED); this.doc.font(font).fontSize(9); }
      const y = this.doc.y; let x = LEFT;
      cells.forEach((c, i) => {
        this.doc.fillColor(color).text(c, x + pad, y + pad, { width: columns[i].width * WIDTH - pad * 2, align: columns[i].align ?? "left" });
        x += columns[i].width * WIDTH;
      });
      this.doc.moveTo(LEFT, y + h).lineTo(LEFT + WIDTH, y + h).lineWidth(0.5).strokeColor(LINE).stroke();
      this.doc.y = y + h; this.doc.x = LEFT;
    };
    this.doc.moveDown(0.3);
    draw(columns.map((c) => c.title), "bold", MUTED);
    rows.forEach((r, i) => draw(r, marked[i] ? "bold" : "text", INK));
  }

  // Линия по датам: ось подписана крайними значениями и датами.
  chart(points: { x: number; y: number }[], labels: { min: string; max: string; from: string; to: string }) {
    const h = 110, left = LEFT + 42, w = WIDTH - 42;
    this.room(h + 30); this.doc.moveDown(0.5);
    const top = this.doc.y;
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const px = (x: number) => left + (x1 > x0 ? (x - x0) / (x1 - x0) : 0.5) * w;
    const py = (y: number) => top + (y1 > y0 ? 1 - (y - y0) / (y1 - y0) : 0.5) * h;
    for (const y of [top, top + h]) this.doc.moveTo(left, y).lineTo(left + w, y).lineWidth(0.5).strokeColor(LINE).stroke();
    points.forEach((p, i) => { if (i) this.doc.lineTo(px(p.x), py(p.y)); else this.doc.moveTo(px(p.x), py(p.y)); });
    this.doc.lineWidth(1.5).lineJoin("round").strokeColor(ACCENT).stroke();
    if (points.length <= 40) for (const p of points) this.doc.circle(px(p.x), py(p.y), 2).fillColor(ACCENT).fill();
    this.doc.font("text").fontSize(8).fillColor(MUTED);
    this.doc.text(labels.max, LEFT, top - 5, { width: 38, align: "right" });
    if (y1 > y0) this.doc.text(labels.min, LEFT, top + h - 5, { width: 38, align: "right" });
    this.doc.text(labels.from, left, top + h + 5, { width: w / 2 }).text(labels.to, left + w / 2, top + h + 5, { width: w / 2, align: "right" });
    this.doc.x = LEFT; this.doc.y = top + h + 20;
  }

  finish(footer: string): Promise<Buffer> {
    const { start, count } = this.doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      this.doc.switchToPage(i);
      this.doc.page.margins.bottom = 0; // иначе подпись внизу создаст новую страницу
      this.doc.font("text").fontSize(8).fillColor(MUTED).text(footer, LEFT, 805, { width: WIDTH * 0.8, lineBreak: false });
      this.doc.text(`${i - start + 1} из ${count}`, LEFT + WIDTH * 0.8, 805, { width: WIDTH * 0.2, align: "right", lineBreak: false });
    }
    this.doc.end();
    return this.done;
  }
}
