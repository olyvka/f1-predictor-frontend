import { describe, expect, it } from "vitest";
import { parseAnswer, parseInline } from "../formatAnswer";

describe("parseInline", () => {
  it("splits bold and italic", () => {
    expect(parseInline("**VSC** на *28* колі")).toEqual([
      { text: "VSC", bold: true },
      { text: " на " },
      { text: "28", italic: true },
      { text: " колі" },
    ]);
  });

  it("leaves lone asterisks and plain text alone", () => {
    expect(parseInline("5 * 2 = 10")).toEqual([{ text: "5 * 2 = 10" }]);
    expect(parseInline("")).toEqual([]);
  });
});

describe("parseAnswer", () => {
  it("builds paragraphs and lists like the model writes them", () => {
    const text = [
      "Так, у гонці були нейтралізації:",
      "",
      "* **VSC:** коло 28.",
      "* **SC:** коло 30.",
      "",
      "Перший рядок абзацу",
      "і його продовження.",
      "1. перше",
      "2. друге",
    ].join("\n");

    const blocks = parseAnswer(text);
    expect(blocks.map((b) => b.type)).toEqual(["paragraph", "list", "paragraph", "list"]);
    expect(blocks[1].ordered).toBe(false);
    expect(blocks[1].items).toHaveLength(2);
    expect(blocks[1].items[0][0]).toEqual({ text: "VSC:", bold: true });
    expect(blocks[2].parts.map((p) => p.text).join("")).toBe("Перший рядок абзацу і його продовження.");
    expect(blocks[3].ordered).toBe(true);
  });

  it("turns markdown headings into bold paragraphs", () => {
    expect(parseAnswer("### Сейфті-кари")).toEqual([
      { type: "paragraph", parts: [{ text: "Сейфті-кари", bold: true }] },
    ]);
  });

  it("handles empty input", () => {
    expect(parseAnswer(undefined)).toEqual([]);
  });
});
