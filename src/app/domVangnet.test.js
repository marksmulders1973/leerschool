// @vitest-environment jsdom
// Het vangnet: een element weghalen dat door iets anders al is verplaatst mag het scherm niet omgooien.
import { describe, it, expect, vi } from "vitest";

vi.mock("../utils.js", () => ({ track: vi.fn() }));
import { track } from "../utils.js";
import { zetDomVangnet } from "./domVangnet.js";

describe("domVangnet", () => {
  it("zonder vangnet gooit de browser een fout, met vangnet niet", () => {
    const ouder = document.createElement("div");
    const vreemd = document.createElement("span");          // hangt niet onder 'ouder' (zoals na vertalen)
    expect(() => ouder.removeChild(vreemd)).toThrow();
    expect(zetDomVangnet()).toBe(true);
    expect(() => ouder.removeChild(vreemd)).not.toThrow();
    expect(() => ouder.insertBefore(document.createElement("b"), vreemd)).not.toThrow();
  });

  it("gewoon weghalen en invoegen blijft werken", () => {
    const ouder = document.createElement("div");
    const a = ouder.appendChild(document.createElement("i"));
    const b = ouder.insertBefore(document.createElement("b"), a);
    expect([...ouder.children]).toEqual([b, a]);
    ouder.removeChild(a);
    expect([...ouder.children]).toEqual([b]);
  });

  it("meldt het één keer en zet zich geen tweede keer", () => {
    expect(track).toHaveBeenCalledTimes(1);
    expect(track.mock.calls[0][0]).toBe("dom_hersteld");
    expect(zetDomVangnet()).toBe(false);
  });
});
