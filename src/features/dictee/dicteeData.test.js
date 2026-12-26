import { describe, it, expect } from "vitest";
import { vergelijk, hoofdletterTeltNiet } from "./dicteeData.js";

describe("vergelijk", () => {
  it("krul-apostrof en dubbele spatie zijn geen spelfout", () => {
    expect(vergelijk("foto’s", "foto's").goed).toBe(true);
    expect(vergelijk("in  de war ", "in de war").goed).toBe(true);
  });
  it("een echte spelfout blijft fout, en een naam houdt zijn hoofdletter", () => {
    expect(vergelijk("speling", "spelling").goed).toBe(false);
    expect(vergelijk("fotos", "foto's").goed).toBe(false);
    expect(vergelijk("amsterdam", "Amsterdam").goed).toBe(false);
  });
  it("andere goede schrijfwijze telt mee", () => {
    expect(vergelijk("spelling", "Spelling", ["Spelling"]).goed).toBe(true);
  });
});

describe("hoofdletterTeltNiet", () => {
  it("telefoon-hoofdletters: eerste regel of het grootste deel van de lijst", () => {
    expect(hoofdletterTeltNiet(["Spelling", "fiets"], 0)).toBe(true);
    expect(hoofdletterTeltNiet(["Fiets", "Spelling", "Boom"], 1)).toBe(true);
  });
  it("een losse naam tussen gewone woorden houdt zijn hoofdletter", () => {
    expect(hoofdletterTeltNiet(["fiets", "Amsterdam", "boom"], 1)).toBe(false);
    expect(hoofdletterTeltNiet(["fiets"], 0)).toBe(false);
  });
});
