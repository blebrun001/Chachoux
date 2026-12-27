import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Milk,
  Bath,
  Pill,
  House,
  History,
  Settings2,
  ChevronRight,
  CloudOff,
  ArrowRight,
  LockKeyhole,
  RefreshCw,
  Droplets,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { supa, url, call, transaction, sync, visible, enqueue } from "./store";
import { labels, clock, day, details, summary, date } from "./model";
import { Editor, Settings, Export, Conflicts } from "./forms";
import { Timer } from "./art";

const icons = { milk: Milk, nappy: Droplets, bath: Bath, med: Pill, vit: Pill };
const pages = ["Accueil", "Historique", "Réglages"];
const linkError = location.hash.includes("error=");
function Brand() {
  return <div className="identity"><div className="wordmark">CHACHOUX<span>••</span></div><div className="identity-caption">Le carnet du quotidien</div></div>;
}
function Gate({ uid, refresh, logout }) {
  const [joining, join] = useState(false);
  const [busy, lock] = useState(false);
  const [pasteLink, setPasteLink] = useState(false);
  const [msg, say] = useState(
    linkError ? "Lien expiré ou invalide. Demandez un nouveau lien." : "",
  );
  async function submit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    lock(true);
    say("");
    try {
      if (!uid) {
        if (pasteLink) {
          let link;
          try {
            link = new URL(values.link.trim());
          } catch {
            throw Error("link");
          }
          const token = link.searchParams.get("token");
          const type = link.searchParams.get("type");
          if (
            link.origin !== url ||
            link.pathname !== "/auth/v1/verify" ||
            !token ||
            !["magiclink", "signup", "email"].includes(type)
          )
            throw Error("link");
          const { error } = await supa.auth.verifyOtp({
            token_hash: token,
            type,
          });
          if (error) throw error;
          return;
        }
        const { error } = await supa.auth.signInWithOtp({
          email: values.email.trim(),
          options: {
            emailRedirectTo: new URL(import.meta.env.BASE_URL, location.origin)
              .href,
          },
        });
        if (error) throw error;
        say(
          "Lien demandé. Consultez votre boîte de réception et vos courriers indésirables.",
        );
      } else {
        if (!values.label.trim()) throw Error("label");
        await call(uid, joining ? "join" : "create", values);
        refresh();
      }
    } catch (err) {
      say(
        !navigator.onLine
          ? "Hors connexion. Réessayez en ligne."
          : pasteLink
            ? "Lien invalide, expiré ou déjà utilisé. Demandez un nouveau lien et copiez-le sans l’ouvrir."
            : err.message === "invalid_code"
              ? "Code invalide, expiré ou déjà utilisé."
              : err.status === 429
                ? "Trop de demandes. Patientez avant de réessayer."
                : uid
                  ? "Impossible d’ouvrir cet espace. Vérifiez le prénom et la connexion."
                  : "Envoi impossible. Vérifiez votre adresse ou contactez le propriétaire du carnet.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <main className="gate">
      <Brand />
      <section className="panel">
        <form onSubmit={submit}>
          <div>
            <p>
              {uid
                ? "Créez le carnet ou utilisez le code de l’autre parent."
                : "Retrouvez les soins du quotidien dans un carnet privé, partagé à deux."}
            </p>
          </div>
          {uid ? (
            <>
              <div className="line">
                {["Créer", "Rejoindre"].map((v, i) => (
                  <button
                    key={v}
                    type="button"
                    className="choice"
                    aria-pressed={joining === !!i}
                    onClick={() => {
                      join(!!i);
                      say("");
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <label>
                Votre prénom
                <input name="label" required maxLength={32} />
              </label>
              {joining && (
                <label>
                  Code d’invitation
                  <input name="code" autoCapitalize="characters" required />
                </label>
              )}
            </>
          ) : pasteLink ? (
            <label>
              Lien reçu par e-mail
              <input name="link" type="url" autoComplete="off" required />
            </label>
          ) : (
            <label>
              Adresse e-mail
              <input
                name="email"
                placeholder="vous@exemple.fr"
                type="email"
                autoComplete="email"
                required
              />
            </label>
          )}
          <button disabled={busy} className="primary">
            {busy
              ? "Un instant…"
              : uid
                ? joining
                  ? "Rejoindre le carnet"
                  : "Créer le carnet"
                : pasteLink
                  ? "Ouvrir le carnet"
                  : "Recevoir mon lien"}
            <ArrowRight />
          </button>
          {msg && <p role="status">{msg}</p>}
          {!uid && (
            <button
              type="button"
              onClick={() => {
                setPasteLink(!pasteLink);
                say("");
              }}
            >
              {pasteLink ? "Demander un lien" : "J’ai reçu un lien"}
            </button>
          )}
          {!uid && pasteLink && (
            <small>
              Dans votre e-mail, maintenez le doigt sur le lien de connexion,
              choisissez Copier le lien, puis collez-le ici sans l’ouvrir.
            </small>
          )}
          {uid ? (
            <button type="button" onClick={logout}>
              Se déconnecter
            </button>
          ) : (
            <small className="center">
              <LockKeyhole size={15} />
              Connexion par lien, sans mot de passe
            </small>
          )}
        </form>
      </section>
    </main>
  );
}

function Home({ events, settings, add, now }) {
  const s = summary(events, settings, now);
  const medication = events.find(
    (event) =>
      event.body.kind === "vit" &&
      Date.parse(event.body.at) <= now,
  )?.body;
  const cards = [
    {
      kind: "milk",
      title: "Lait du jour",
      value: s.total + " ml",
      hint: s.milkHint,
    },
    {
      kind: "nappy",
      title: "Dernières selles",
      value: s.stool,
      hint: s.stoolHint,
    },
    {
      kind: "bath",
      title: "Dernier bain",
      value: s.bath,
      hint:
        s.days == null
          ? "À enregistrer"
          : s.days === 0
            ? "Aujourd’hui"
            : s.days === 1
              ? "Hier"
              : "Il y a " + s.days + " jours",
      danger: s.days > 3,
    },
    {
      kind: "vit",
      title: "Dernière prise",
      value: medication ? details(medication) : "Aucune",
      hint: medication
        ? day(medication.at) + " · " + clock(medication.at)
        : "À enregistrer",
    },
  ];
  return (
    <>
      <div className="section-label">Aujourd’hui <span>{day(now)}</span></div>
      <section className="milk-overview" aria-label="Temps écoulé depuis le dernier biberon">
        <div className="overview-icon"><Milk /></div>
        <div className="overview-content">
          <div className="eyebrow">Depuis le dernier biberon</div>
          <Timer ms={s.last} />
          <small>{s.last == null ? "Aucun biberon enregistré" : "heures · minutes"}</small>
        </div>
      </section>
      <div className="care-grid">
        {cards.map(({ kind, title, value, hint, danger }) => {
          const Icon = icons[kind];
          return (
            <button
              className="care-card"
              key={kind}
              onClick={() => add(kind)}
              aria-label={labels[kind]}
            >
              <span className="care-heading">
                <Icon />
                {labels[kind]}
              </span>
              <span className="care-summary">{title}</span>
              <strong>{value}</strong>
              <small className={danger ? "danger" : ""}>
                {danger ? "● " : ""}
                {hint}
              </small>
            </button>
          );
        })}
      </div>
    </>
  );
}
function List({ events, members, open }) {
  return (
    <div className="list">
      {!events.length && <p>Les premiers soins apparaîtront ici.</p>}
      {events.map((e, i) => {
        const b = e.body,
          Icon = icons[b.kind] || (b.kind === "vit" ? Pill : undefined);
        return (
          <React.Fragment key={e.id}>
            {(!i || date(events[i - 1].body.at) !== date(b.at)) && (
              <h3>{day(b.at)}</h3>
            )}
            <button className="row" onClick={() => open(e)}>
              <Icon />
              <div>
                <strong>{labels[b.kind]}</strong> {b.kind !== "vit" && details(b)}
                <small>
                  {members[e.author]}
                  {e.pending ? " · En attente" : ""}
                </small>
              </div>
              <time>{clock(b.at)}</time>
              <ChevronRight size={17} />
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}
function Book({ uid }) {
  const [state, set] = useState({ queue: [] }),
    [status, mark] = useState("Chargement…"),
    [page, go] = useState(0),
    [item, edit] = useState(),
    [now, tick] = useState(Date.now),
    [notice, show] = useState();
  const { remote, queue } = state;
  const busy = useRef(false),
    again = useRef(false),
    alive = useRef(true);
  async function commit(fn) {
    const result = await transaction(uid, fn);
    if (alive.current) set(result);
    return result;
  }
  async function refresh() {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    try {
      await commit();
      if (!navigator.onLine) {
        mark("Hors connexion");
        return;
      }
      if (!(await supa.auth.getSession()).data.session) {
        if (navigator.onLine) mark("Reconnectez-vous");
        return;
      }
      mark((prev) => (prev === "Bienvenue" ? prev : "Synchronisation…"));
      const result = await sync(uid, commit);
      mark(
        result.failed
          ? "Échec de synchronisation"
          : result.joined
            ? "Synchronisé"
            : "Bienvenue",
      );
    } catch (e) {
      mark(
        navigator.onLine
          ? e.code === "PGRST301" || e.message === "account"
            ? "Reconnectez-vous"
            : "Synchronisation impossible"
          : "Hors connexion",
      );
    } finally {
      busy.current = false;
      if (again.current && alive.current) {
        again.current = false;
        refresh();
      }
    }
  }
  useEffect(() => {
    const update = () => {
      tick(Date.now());
      if (!document.hidden) refresh();
    };
    const offline = () => mark("Hors connexion");
    window.addEventListener("online", update);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", update);
    const id = setInterval(update, 15000);
    update();
    return () => {
      alive.current = false;
      clearInterval(id);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    const id = setTimeout(() => show(null), 9000);
    return () => clearTimeout(id);
  }, [notice]);
  async function logout() {
    if (busy.current)
      return alert("Synchronisation en cours. Réessayez dans un instant.");
    try {
      await transaction(uid, (s) => {
        if (s.queue.length) throw Error();
        return "purge";
      });
      localStorage.removeItem("chachoux-offline");
      const { error } = await supa.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      alert(
        "Déconnexion impossible. Vérifiez votre connexion et les soins en attente.",
      );
    }
  }
  if (status === "Reconnectez-vous")
    return (
      <>
        <p className="center" role="alert">
          Session expirée. Reconnectez-vous au même compte pour synchroniser les
          soins en attente.
        </p>
        <Gate />
      </>
    );
  if (!remote)
    return status === "Bienvenue" ? (
      <Gate uid={uid} logout={logout} refresh={refresh} />
    ) : (
      <main className="gate">
        <button onClick={refresh}>
          <RefreshCw />
          {status}
        </button>
        {!busy.current && <button onClick={logout}>Se déconnecter</button>}
      </main>
    );
  const events = visible(state);
  const syncProblem = [
    "Hors connexion",
    "Échec de synchronisation",
    "Synchronisation impossible",
  ].includes(status);
  function add(kind) {
    edit({
      id: crypto.randomUUID(),
      author: uid,
      version: 0,
      body: {
        kind,
        at: new Date().toISOString(),
        ...(kind === "milk"
          ? { ml: remote.settings.ml }
          : kind === "nappy"
            ? { pee: true, poo: false }
            : {}),
      },
    });
  }
  async function save(e, body) {
    const saved = await commit((s) =>
      enqueue(
        s,
        { id: e.id, author: e.author, version: e.version, body },
        e.operation,
      ),
    );
    tick(Date.now());
    edit(null);
    show({
      text: !body
        ? "Suppression enregistrée"
        : e.version
          ? "Correction enregistrée"
          : "Ajout enregistré",
      undo: !e.version && {
        ...e,
        version: 1,
        operation: saved.queue.findLast((q) => q.id === e.id)?.operation,
      },
    });
    refresh();
  }
  function navigate(i) {
    go(i);
    window.scrollTo(0, 0);
  }
  return (
    <main>
      <Brand />
      {syncProblem && !queue.length && (
        <button
          className="status"
          onClick={refresh}
          title="Actualiser"
          role="status"
        >
          <CloudOff />
          {status} · Réessayer
        </button>
      )}
      {!!queue.length && (
        <section className="panel pending" role="status">
          <b>
            {status === "Synchronisé" ? "Modifications locales" : status} · Non
            confirmé sur l’autre appareil
          </b>
          {queue.map((q) => (
            <small key={q.operation}>
              {q.failed ? "Échec · " : ""}
              {q.body
                ? labels[q.body.kind] +
                  " " +
                  details(q.body) +
                  " · " +
                  clock(q.body.at)
                : "Suppression en attente"}
            </small>
          ))}
          <button onClick={refresh}>
            <RefreshCw />
            Réessayer
          </button>
        </section>
      )}
      <Conflicts queue={queue} commit={commit} refresh={refresh} />
      {page === 2 ? (
        <Settings
          {...{ remote, uid, refresh, logout, pending: !!queue.length }}
        />
      ) : (
        <>
          {page === 0 ? (
            <Home {...{ events, now, add, settings: remote.settings }} />
          ) : (
            <>
              <header>
                <h1>Historique</h1>
                <Export events={events} members={remote.members} />
              </header>
              <List events={events} members={remote.members} open={edit} />
            </>
          )}
        </>
      )}
      <nav>
        {[House, History, Settings2].map((Icon, i) => (
          <button
            key={i}
            aria-current={page === i ? "page" : undefined}
            onClick={() => navigate(i)}
          >
            <Icon />
            {pages[i]}
          </button>
        ))}
      </nav>
      {item && <Editor item={item} save={save} close={() => edit(null)} />}
      {notice && (
        <div role="status" className="toast">
          {notice.text}
          {notice.undo && (
            <button
              onClick={() =>
                save(notice.undo, null).catch(() =>
                  alert("Annulation impossible. Vérifiez le carnet."),
                )
              }
            >
              Annuler
            </button>
          )}
        </div>
      )}
    </main>
  );
}
function App() {
  const [uid, set] = useState(() =>
    !navigator.onLine
      ? localStorage.getItem("chachoux-offline") || undefined
      : undefined,
  );
  useEffect(() => {
    const { data } = supa.auth.onAuthStateChange((event, session) => {
      if (session?.user.id)
        localStorage.setItem("chachoux-offline", session.user.id);
      set(
        session?.user.id ??
          (!navigator.onLine ? localStorage.getItem("chachoux-offline") : null),
      );
      if (location.hash) history.replaceState(null, "", location.pathname);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (uid === undefined) return <main className="gate" />;
  return uid ? (
    <Book uid={uid} key={uid} />
  ) : (
    <>
      {localStorage.getItem("chachoux-offline") && (
        <p className="center" role="alert">
          Session expirée. Reconnectez-vous au même compte pour retrouver les
          saisies locales.
        </p>
      )}
      <Gate />
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() =>
      alert(
        "Installation hors ligne impossible. Vérifiez le stockage du navigateur.",
      ),
    );
