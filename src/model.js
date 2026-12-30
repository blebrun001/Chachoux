export function loginError(error, online) {
  if (!online) return "Hors connexion. Réessayez en ligne.";
  if (error?.status === 429) return "Trop de tentatives. Patientez avant de réessayer.";
  if (error?.code === "invalid_credentials") return "Adresse e-mail ou mot de passe incorrect.";
  return "Connexion au service impossible. Réessayez dans quelques instants.";
}

export const labels = {
  milk: "Biberon",
  nappy: "Couche",
  vit: "Vitamine D",
  bath: "Bain",
  med: "Médicament",
};
const pad = (n) => String(n).padStart(2, "0");
export function local(time) {
  const d = new Date(time);
  return (
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-") +
    "T" +
    pad(d.getHours()) +
    ":" +
    pad(d.getMinutes())
  );
}
export const date = (time) => local(time).slice(0, 10);
export const day = (time) =>
  new Date(time).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export const clock = (time) => local(time).slice(-5);
export function elapsed(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + pad(m % 60);
}
export function summary(events, settings, now) {
  const bodies = events
    .map((e) => e.body)
    .filter((e) => Date.parse(e.at) <= now);
  const today = bodies.filter((e) => date(e.at) === date(now));
  const total = today.reduce((n, b) => n + (b.kind === "milk" ? b.ml : 0), 0);
  const milk = bodies.find((b) => b.kind === "milk");
  const stool = bodies.find((b) => b.kind === "nappy" && b.poo);
  const bath = bodies.find((b) => b.kind === "bath");
  const days = bath
    ? (Date.parse(date(now)) - Date.parse(date(bath.at))) / 86400000
    : null;
  const { min, max, hours } = settings;
  const none = "Repère non configuré";
  const since = (b) => now - Date.parse(b.at);
  return {
    total,
    days,
    last: milk ? since(milk) : null,
    stool: stool ? elapsed(since(stool)) : "Aucune",
    milkHint:
      min == null && max == null
        ? none
        : min != null && total < min
          ? "Sous le minimum"
          : max != null && total > max
            ? "Au-dessus du maximum"
            : "Dans les repères",
    stoolHint: !hours
      ? none
      : !stool
        ? "Délai inconnu"
        : since(stool) > hours * 3600000
          ? "Délai dépassé"
          : "Dans le délai",
    bath: bath
      ? new Date(bath.at).toLocaleDateString("fr-FR", {
          day: "numeric",
          month: "short",
        })
      : "Aucun",
  };
}
export function details(b) {
  if (!b) return "Suppression";
  switch (b.kind) {
    case "milk":
      return b.ml + " ml";
    case "med":
      return b.name + " · " + b.dose;
    case "nappy":
      return [
        b.pee && (b.size ? b.size + " pipi" : "Pipi"),
        b.poo && "Caca" + (b.texture ? " · " + b.texture : ""),
        b.note,
      ]
        .filter(Boolean)
        .join(" · ");
    case "vit":
      return "Vitamine D";
    default:
      return "";
  }
}
export function csv(events, members) {
  const cell = (value) =>
    '"' +
    String(value ?? "")
      .replace(/^(?=\s*[=+@-]|[\t\r\n])/, "'")
      .replaceAll('"', '""') +
    '"';
  const rows = events.map(({ body: b, author, pending }) => [
    date(b.at),
    clock(b.at),
    b.at,
    labels[b.kind],
    members[author],
    b.ml,
    b.kind === "vit" ? "Vitamine D" : b.name,
    b.dose,
    b.pee ? "Oui" : "",
    b.size,
    b.poo ? "Oui" : "",
    b.texture,
    b.note,
    pending ? "En attente" : "Confirmé",
  ]);
  return (
    "\uFEFF" +
    [
      [
        "Date",
        "Heure",
        "Instant UTC",
        "Soin",
        "Parent",
        "Lait (ml)",
        "Médicament",
        "Dose",
        "Pipi",
        "Taille",
        "Selles",
        "Aspect",
        "Note",
        "État",
      ],
      ...rows,
    ]
      .map((r) => r.map(cell).join(";"))
      .join("\r\n")
  );
}
