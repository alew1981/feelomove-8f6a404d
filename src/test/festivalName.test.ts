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
