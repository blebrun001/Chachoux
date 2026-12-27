import { useEffect, useRef, useState } from "react";
import { Minus, Plus, X, Trash2, Copy, Download } from "lucide-react";
import { labels, local, details, day, clock, csv } from "./model";
import { resolve, call } from "./store";

export function Sheet({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Fermer" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function Choice({ onClick, active, children }) {
  return (
    <button
      type="button"
      className="choice"
      aria-pressed={!!active}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export function Editor({ item, save, close }) {
  const [b, set] = useState(item.body);
  const [time, change] = useState(local(b.at));
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  const update = (fields) => set({ ...b, ...fields });
  const options = (key, values) => (
    <div className="line">
      {values.map((v) => (
        <Choice
          key={v}
          active={b[key] === v}
          onClick={() => update({ [key]: b[key] === v ? undefined : v })}
        >
          {v}
        </Choice>
      ))}
    </div>
  );
  async function submit(remove) {
    const t = new Date(time);
    if (!remove && (!isFinite(+t) || local(t) !== time || +t > Date.now()))
      return warn("Vérifiez la date et l’heure du soin.");
    if (!remove && b.kind === "med" && (!b.dose?.trim() || !b.name?.trim()))
      return warn("Indiquez le nom et la dose.");
    lock(true);
    try {
      await save(item, remove ? null : { ...b, at: t.toISOString() });
    } catch (e) {
      warn(
        e.message === "changed"
          ? "Une autre saisie est en attente. Rouvrez ce soin."
          : "Échec du stockage sur cet appareil. Rien n’a été enregistré.",
      );
      lock(false);
    }
  }
  return (
    <Sheet title={labels[b.kind]} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        {b.kind === "milk" && (
          <label>
            Quantité bue (ml)
            <span className="line amount">
              <button
                aria-label="Retirer 30 ml"
                type="button"
                onClick={() => update({ ml: Math.max(1, b.ml - 30) })}
                disabled={b.ml <= 30}
              >
                <Minus />
              </button>
              <input
                aria-label="Quantité bue"
                type="number"
                inputMode="numeric"
                min="1"
                max="2147483647"
                required
                value={b.ml}
                onChange={(e) =>
                  update({ ml: e.target.value === "" ? "" : +e.target.value })
                }
              />
              <button
                aria-label="Ajouter 30 ml"
                type="button"
                onClick={() => update({ ml: +b.ml + 30 })}
              >
                <Plus />
              </button>
            </span>
          </label>
        )}
        {b.kind === "med" && (
          <>
            {[
              ["name", "Nom du médicament"],
              ["dose", "Dose donnée et unité"],
            ].map(([key, title]) => (
              <label key={key}>
                {title}
                <input
                  required
                  maxLength={120}
                  value={b[key] || ""}
                  onChange={(e) => update({ [key]: e.target.value })}
                />
              </label>
            ))}
          </>
        )}
        {b.kind === "vit" && <p>Vitamine D · ancienne prise</p>}
        {b.kind === "nappy" && (
          <>
            <div className="line">
              {[
                [true, false, "Pipi"],
                [false, true, "Caca"],
                [true, true, "Les deux"],
              ].map(([pee, poo, label]) => (
                <Choice
                  key={label}
                  active={pee === b.pee && poo === b.poo}
                  onClick={() =>
                    update({
                      pee,
                      poo,
                      size: pee ? b.size : undefined,
                      texture: poo ? b.texture : undefined,
                    })
                  }
                >
                  {label}
                </Choice>
              ))}
            </div>
            {b.pee && (
              <div>Pipi · facultatif{options("size", ["Petit", "Gros"])}</div>
            )}
            {b.poo && (
              <div>
                Selles · facultatif
                {options("texture", ["Liquides", "Dures", "Abondantes"])}
              </div>
            )}
            <label>
              Note facultative
              <textarea
                maxLength={500}
                value={b.note || ""}
                onChange={(e) => update({ note: e.target.value })}
              />
            </label>
          </>
        )}
        <label>
          Date et heure
          <input
            type="datetime-local"
            value={time}
            onChange={(e) => change(e.target.value)}
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {item.version ? "Enregistrer les modifications" : "Enregistrer"}
        </button>
        {!!item.version && (
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() => confirm("Supprimer ce soin ?") && submit(true)}
          >
            <Trash2 />
            Supprimer
          </button>
        )}
      </form>
    </Sheet>
  );
}
export function Export({ events, members }) {
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv(events, members)], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "chachoux.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  return (
    <button className="outline" onClick={download}>
      <Download />
      Exporter le CSV
    </button>
  );
}
export function Settings({ remote, uid, refresh, logout, pending }) {
  const [code, setCode] = useState("");
  const [msg, say] = useState("");
  const [busy, lock] = useState(false);
  const [base, setBase] = useState(remote.settings);
  const [s, update] = useState(remote.settings);
  async function run(action) {
    lock(true);
    say("");
    try {
      const result = await call(uid, action, {
        family: remote.family,
        before: base,
        body: s,
      });
      if (!result) throw Error();
      if (action === "invite") setCode(result);
      else {
        setBase(s);
        say("Réglages enregistrés.");
        refresh();
      }
    } catch (e) {
      say(
        e.message === "conflict"
          ? "Les réglages ont changé. Rouvrez cet écran avant de les modifier."
          : "Échec de la demande. Vérifiez la connexion et les valeurs.",
      );
    } finally {
      lock(false);
    }
  }
  const field = (key, label) => (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={key === "min" ? 0 : 1}
        max="2147483647"
        required={key === "ml"}
        value={s[key] ?? ""}
        onChange={(e) =>
          update({
            ...s,
            [key]: e.target.value === "" ? null : +e.target.value,
          })
        }
      />
    </label>
  );
  return (
    <>
      <h1>Réglages</h1>
      <section className="panel">
        <h2>Espace familial</h2>
        <p>Connecté · {String(remote.members[uid])}</p>
        {Object.keys(remote.members).length === 1 ? (
          <>
            <button
              className="outline"
              disabled={busy}
              onClick={() => run("invite")}
            >
              {code ? "Remplacer le code" : "Inviter l’autre parent"}
            </button>
            {code && (
              <>
                <button
                  className="code"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(code);
                      say("Code copié.");
                    } catch {
                      say("Recopiez le code affiché.");
                    }
                  }}
                >
                  {code}
                  <Copy />
                </button>
                <small>
                  À transmettre en privé. Une utilisation, valable 24 h.
                </small>
              </>
            )}
          </>
        ) : (
          <p>
            Partagé avec{" "}
            {String(
              Object.entries(remote.members).find(([id]) => id !== uid)[1],
            )}
          </p>
        )}
      </section>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (s.min != null && s.max != null && s.min > s.max)
            return say("Le minimum dépasse le maximum.");
          run("settings");
        }}
      >
        <h2>Réglages partagés</h2>
        {field("ml", "Biberon par défaut (ml)")}
        <div>
          <h3>Repères facultatifs</h3>
          <small>
            À définir avec un professionnel de santé. Ces comparaisons ne
            constituent pas un diagnostic. Laissez vide pour désactiver un
            repère.
          </small>
        </div>
        <div className="line">
          {field("min", "Lait min. (ml/j)")}
          {field("max", "Lait max. (ml/j)")}
        </div>
        {field("hours", "Délai maximal entre les selles (h)")}
        <button className="primary" disabled={busy}>
          Enregistrer
        </button>
      </form>
      {msg && (
        <button className="toast" role="status" onClick={() => say("")}>
          {msg}
          <X />
        </button>
      )}
      <section className="panel">
        <h2>Sur ce téléphone</h2>
        <p>
          Dans le menu du navigateur, choisissez « Ajouter à l’écran d’accueil
          ». Sur iPhone, ouvrez d’abord le menu Partager.
        </p>
        <small>
          La déconnexion efface le carnet local. Pour supprimer les données
          familiales, contactez le propriétaire du projet Chachoux.
        </small>
        <button className="outline" disabled={pending} onClick={logout}>
          Se déconnecter
        </button>
        {pending && (
          <small>Synchronisez les soins en attente avant de quitter.</small>
        )}
      </section>
    </>
  );
}
export function Conflicts({ queue, commit, refresh }) {
  const describe = (b) =>
    b
      ? [labels[b.kind], details(b), day(b.at), clock(b.at)]
          .filter(Boolean)
          .join(" · ")
      : "Suppression";
  return queue
    .filter((q) => q.conflict)
    .map((q) => (
      <section className="panel" key={q.id}>
        <h2>Corrections en conflit</h2>
        <p>Choisissez la version à conserver.</p>
        {[true, false].map((mine) => (
          <button
            key={String(mine)}
            className="outline"
            onClick={async () => {
              try {
                await commit((s) => resolve(s, q.id, mine));
                refresh();
              } catch {
                alert("Choix non enregistré. Actualisez le carnet.");
              }
            }}
          >
            {mine ? "Cet appareil" : "Espace partagé"} ·{" "}
            {describe(
              mine
                ? queue.findLast((t) => t.id === q.id).body
                : q.conflict.body,
            )}
          </button>
        ))}
      </section>
    ));
}
