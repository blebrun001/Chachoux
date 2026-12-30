import { test } from "node:test";
import assert from "node:assert/strict";
import { summary, csv, local } from "../src/model.js";
const now = Date.parse("2026-03-29T22:30:00Z");
const event = (kind, h, extra) => ({
  body: { at: new Date(now - h * 3600000).toISOString(), kind, ...extra },
});
const events = [
  event("milk", 0.2, { ml: 90 }),
  event("vit", 1),
  event("milk", 2, { ml: 120 }),
  event("nappy", 15, { poo: true }),
  event("bath", 72),
];
test("Jours locaux et changement d’heure", () => {
  process.env.TZ = "Europe/Paris";
  assert.equal(local(now), "2026-03-30T00:30");
  const s = summary(events, { min: 100, hours: 14 }, now);
  assert.equal(s.total, 90);
  assert.equal(s.last, 720000);
  assert.equal(s.days, 4);
  assert.equal(s.stoolHint, "Délai dépassé");
  assert.equal(s.milkHint, "Sous le minimum");
  process.env.TZ = "America/New_York";
  const other = summary(events, { max: 200 }, now);
  assert.equal(other.total, 210);
  assert.equal(other.days, 3);
  assert.equal(other.milkHint, "Au-dessus du maximum");
  assert.equal(other.stoolHint, "Repère non configuré");
});
test("CSV complet, accents, guillemets, neutralisation de formules", () => {
  const data = csv(
    [event("med", 0, { name: "=1+1", dose: 'a;"b"' }), ...events],
    {},
  );
  assert.match(data, /'=1\+1/);
  assert.match(data, /a;""b""/);
  assert.match(data, /"Vitamine D"[^\r\n]*"Vitamine D"/);
  assert.equal(data.split("\r\n").length, 7);
});

test("Messages de connexion selon l’erreur", async () => {
  const { loginError } = await import("../src/model.js");
  assert.match(loginError({ code: "invalid_credentials", status: 400 }, true), /mot de passe incorrect/);
  assert.match(loginError({ status: 429 }, true), /Trop de tentatives/);
  assert.match(loginError({ status: 503 }, true), /service impossible/);
  assert.match(loginError(new TypeError("fetch failed"), true), /service impossible/);
  assert.match(loginError({}, false), /Hors connexion/);
});
