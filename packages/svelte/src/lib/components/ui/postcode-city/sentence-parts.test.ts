import { describe, expect, it } from "vitest";
import { sentenceParts } from "./sentence-parts.js";

describe("sentenceParts", () => {
  it("draws one name out of a sentence", () => {
    expect(sentenceParts("Neue PLZ – Berlin übernehmen?", ["Berlin"])).toEqual([
      { text: "Neue PLZ – " },
      { name: "Berlin" },
      { text: " übernehmen?" },
    ]);
  });

  it("a name at the very start or end leaves no empty text", () => {
    expect(sentenceParts("München übernehmen?", ["München"])).toEqual([
      { name: "München" },
      { text: " übernehmen?" },
    ]);
    expect(sentenceParts("Use München", ["München"])).toEqual([
      { text: "Use " },
      { name: "München" },
    ]);
  });

  it("several names in order, each once", () => {
    expect(
      sentenceParts(
        "Zu 23730 kennen wir nur Rade oder Nindorf – passt der Ort?",
        ["Rade", "Nindorf"],
      ),
    ).toEqual([
      { text: "Zu 23730 kennen wir nur " },
      { name: "Rade" },
      { text: " oder " },
      { name: "Nindorf" },
      { text: " – passt der Ort?" },
    ]);
  });

  it("a name the sentence lacks is no chip; the text stays whole", () => {
    expect(
      sentenceParts("Zu 24594 kennen wir Rade und 8 weitere", [
        "Rade",
        "Meezen",
      ]),
    ).toEqual([
      { text: "Zu 24594 kennen wir " },
      { name: "Rade" },
      { text: " und 8 weitere" },
    ]);
    expect(sentenceParts("Passt.", [])).toEqual([{ text: "Passt." }]);
  });
});
