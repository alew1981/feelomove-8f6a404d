import { describe, it, expect } from "vitest";
import { isServiceOnly } from "../lib/serviceOnly";

describe("fichas solo de servicio (noindex y fuera del sitemap)", () => {
  it.each([
    "Jennifer Lopez | Parking ticket",
    "ADAM 30 | Fast Track",
    "Servicio de Autobús - Alejandro Sanz - Concert Music Festival",
    "Alex Sampson | PRIORITY BOARDING Upgrade (No Ticket)",
    "Alex Sampson - UPGRADE VIP (entrada no incluida)",
    "Clair Obscur | Vinyl Room Upgrade (TICKET NOT INCLUDED)",
    "Festival shuttle Madrid",
  ])("marca %s", (name) => expect(isServiceOnly({ name })).toBe(true));

  it("marca is_transport aunque el nombre no lo diga", () => {
    expect(isServiceOnly({ name: "Concert Music Festival", is_transport: true })).toBe(true);
  });

  it.each(["Karol G", "Paquetes VIP - Morat", "Premium Seats - Muse", "Bad Bunny | Box seat"])(
    "deja indexable %s (incluye entrada o pendiente de Datos)",
    (name) => expect(isServiceOnly({ name, is_transport: false })).toBe(false),
  );
});
