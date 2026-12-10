import { describe, it, expect } from "vitest";
import { cityLabel } from "@/lib/cityNames";

describe("cityLabel", () => {
  it("pone en español las ciudades europeas", () => {
    expect(cityLabel("Berlin", "es")).toBe("Berlín");
    expect(cityLabel("Prague", "es")).toBe("Praga");
    expect(cityLabel("Den Haag", "es")).toBe("La Haya");
    expect(cityLabel("Nürnberg", "es")).toBe("Núremberg");
    expect(cityLabel("Frankfurt am Main", "es")).toBe("Fráncfort");
  });
  it("deja igual las demás y el inglés", () => {
    expect(cityLabel("Madrid", "es")).toBe("Madrid");
    expect(cityLabel("Berlin", "en")).toBe("Berlin");
    expect(cityLabel(null, "es")).toBe("");
  });
});
