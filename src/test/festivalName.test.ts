import { describe, it, expect } from "vitest";
import { cleanFestivalName } from "@/lib/festivalName";

describe("cleanFestivalName", () => {
  it.each([
    ["Early Bird – Young Euro Classic 2027 | 23.07.2027", "Young Euro Classic 2027"],
    ["Early Bird – Young Euro Classic 2027 | 08.08.2027", "Young Euro Classic 2027"],
    ["Concert Music Festival", "Concert Music Festival"],
    ["Mad Cool Festival 2027", "Mad Cool Festival 2027"],
    ["Pinkpop - 19/06/2027", "Pinkpop"],
    ["Presale: Lowlands 2027", "Lowlands 2027"],
    ["Lola Índigo - Concert Music Festival", "Lola Índigo - Concert Music Festival"],
  ])("%s → %s", (a, b) => expect(cleanFestivalName(a)).toBe(b));
});

describe("cleanFestivalName con tramo de fecha", () => {
  it.each([
    ["Before Festival | Saturday, 19.06.2027", "Before Festival"],
    ["Before Festival | 2-day pass, 19-20.06.2027", "Before Festival"],
  ])("%s → %s", (a, b) => expect(cleanFestivalName(a)).toBe(b));
});

describe("cleanFestivalName días de la semana", () => {
  it("quita el día suelto del final", () => {
    expect(cleanFestivalName("Baudet'Stival 2027 | Thursday")).toBe("Baudet'Stival 2027");
    expect(cleanFestivalName("Baudet'Stival 2027 | Sunday")).toBe("Baudet'Stival 2027");
  });
});

describe("cleanFestivalName fechas escritas", () => {
  it("quita '9 juli 2027' y '5 - 7 augusti 2027'", () => {
    expect(cleanFestivalName("Åmåls Bluesfest 9 juli 2027")).toBe("Åmåls Bluesfest");
    expect(cleanFestivalName("Skogsröjet Festival 5 - 7 augusti 2027")).toBe("Skogsröjet Festival");
    expect(cleanFestivalName("Young Euro Classic 2027")).toBe("Young Euro Classic 2027");
  });
});

describe("cleanFestivalName recintos con nombre de festival", () => {
  it("Auditorio Starlite → Starlite Festival", () => {
    expect(cleanFestivalName("Auditorio Starlite")).toBe("Starlite Festival");
  });
});
