"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";

/* ─────────────────────────── model ─────────────────────────── */
type Version = {
  v: number;
  person: string; desig: string;
  date: string; day: string; time: string;
  mode: string; place: string;
  kept: string; path: string;
  fileLink: string;
  note: string;
  ack: boolean; ackOn: string;
  stamp: number;
};
type Doc = { id: string; cat: string; title: string; fileType: string; versions: Version[] };
type Person = { n: string; d: string; folder?: string };
type DB = { docs: Doc[]; people: Person[]; cats: string[]; driveFolder?: string };

const KEY = "dispatch-register:v1";
const TYPES = ["PDF", "Word", "Excel", "PowerPoint", "Text", "Image", "Scanned copy", "Other"];
const MODES = ["WhatsApp", "Email", "Printed copy — hand delivered", "Printed copy — by post", "Printed copy — by courier", "Google Drive link", "Telegram", "USB / pen drive", "Submitted in person", "Other"];
const PLACES = ["Laptop / desktop", "Google Drive", "Pen drive / USB", "External hard disk", "Email — sent items", "WhatsApp — sent", "Physical file / hard copy", "Office server", "Not yet filed", "Other"];
const SEED_PEOPLE: Person[] = [
  { n: "Mr. Vimalathithan", d: "Head — Operations" },
  { n: "Mr. Sevanthan", d: "Programme Manager" },
  { n: "Mr. Elangovan", d: "Master Trainer" },
  { n: "Mr. C.B. Ciril", d: "Project Officer" },
];
const SEED_CATS = [
  "Minutes of the Meeting", "Work Report — Mogana Priya", "Attendance of Trainees",
  "Monthly Activity Report — Training", "Inventory Management", "Procurement List",
  "Curriculum — ID", "Curriculum — Dependent", "Curriculum — Independent", "Curriculum — Parents", "SOP",
];

/* ─────────────────────────── helpers ─────────────────────────── */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const dayOf = (d: string) => { if (!d) return ""; const x = new Date(d + "T00:00:00"); return isNaN(+x) ? "" : x.toLocaleDateString("en-IN", { weekday: "long" }); };
const fmtDate = (d: string) => { if (!d) return "—"; const x = new Date(d + "T00:00:00"); return isNaN(+x) ? d : x.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
const fmtTime = (t: string) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); const ap = h >= 12 ? "PM" : "AM"; return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ap}`; };
const latest = (d: Doc) => d.versions[d.versions.length - 1];
const emptyDB = (): DB => ({ docs: [], people: [...SEED_PEOPLE], cats: [...SEED_CATS] });

/** Turn any Google Drive file link into an embeddable /preview URL. Returns null if not parseable. */
function drivePreview(link: string): string | null {
  if (!link) return null;
  const byPath = link.match(/\/d\/([A-Za-z0-9_-]+)/);
  const byQuery = link.match(/[?&]id=([A-Za-z0-9_-]+)/);
  const id = byPath?.[1] || byQuery?.[1];
  return id ? `https://drive.google.com/file/d/${id}/preview` : null;
}

/** Extract the folder id from a pasted Drive folder link (…/folders/ID or ?id=ID). */
function driveFolderId(link: string): string | null {
  if (!link) return null;
  const byPath = link.match(/\/folders\/([A-Za-z0-9_-]+)/);
  const byQuery = link.match(/[?&]id=([A-Za-z0-9_-]+)/);
  return byPath?.[1] || byQuery?.[1] || null;
}

/** Direct-download URL for a Drive file link. */
function driveDownload(link: string): string | null {
  if (!link) return null;
  const id = link.match(/\/d\/([A-Za-z0-9_-]+)/)?.[1] || link.match(/[?&]id=([A-Za-z0-9_-]+)/)?.[1];
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : null;
}

function download(name: string, text: string, mime: string) {
  const b = new Blob([text], { type: mime });
  const u = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1500);
}

/* blank version prefilled from an optional source */
function blankVersion(src?: Partial<Version>): Partial<Version> {
  return {
    person: src?.person ?? SEED_PEOPLE[0].n, desig: src?.desig ?? SEED_PEOPLE[0].d,
    date: todayISO(), time: nowHM(),
    mode: src?.mode ?? "WhatsApp", place: src?.place ?? "",
    kept: src?.kept ?? "Google Drive", path: src?.path ?? "",
    fileLink: "",
    note: "", ack: false,
  };
}

/* ═══════════════════════════ component ═══════════════════════════ */
export default function Register() {
  const [db, setDb] = useState<DB>(emptyDB());
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [fCat, setFCat] = useState(""); const [fPerson, setFPerson] = useState("");
  const [fType, setFType] = useState(""); const [fMode, setFMode] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<null | { kind: "doc"; id?: string; pre?: Partial<Version> & { cat?: string; fileType?: string } } | { kind: "ver"; docId: string; vNo?: number }>(null);
  const [drive, setDrive] = useState<{ connected: boolean; busy: boolean; last: string }>({ connected: false, busy: false, last: "" });
  const [preview, setPreview] = useState<null | { title: string; link: string }>(null);
  const [officials, setOfficials] = useState(false);

  const flash = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); }, []);

  /* ---- load from localStorage ---- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        setDb({ docs: p.docs || [], people: p.people?.length ? p.people : [...SEED_PEOPLE], cats: [...new Set([...SEED_CATS, ...(p.cats || [])])] as string[], driveFolder: p.driveFolder || "" });
      }
    } catch { /* first run */ }
    setLoaded(true);
  }, []);

  /* ---- persist to localStorage ---- */
  useEffect(() => { if (loaded) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* quota */ } }, [db, loaded]);

  /* ---- Drive connection status + return-from-oauth banner ---- */
  useEffect(() => {
    fetch("/api/drive/status").then(r => r.json()).then(d => setDrive(s => ({ ...s, connected: !!d.connected }))).catch(() => {});
    const p = new URLSearchParams(window.location.search);
    if (p.get("drive") === "connected") { flash("Google Drive connected"); window.history.replaceState({}, "", "/register"); }
    if (p.get("drive") === "error") { flash("Could not connect Drive — check the setup in README."); window.history.replaceState({}, "", "/register"); }
  }, [flash]);

  /* ---- mutations ---- */
  const mutate = (fn: (d: DB) => void) => setDb(prev => { const next: DB = JSON.parse(JSON.stringify(prev)); fn(next); return next; });
  const rememberPerson = (d: DB, n: string, desig: string, folder?: string) => {
    n = n.trim(); if (!n) return;
    const i = d.people.findIndex(p => p.n.toLowerCase() === n.toLowerCase());
    if (i < 0) d.people.push({ n, d: desig.trim(), folder: (folder || "").trim() || undefined });
    else { if (desig.trim()) d.people[i].d = desig.trim(); if (folder !== undefined) d.people[i].folder = folder.trim() || undefined; }
  };
  const folderOf = (name: string) => db.people.find(p => p.n === name)?.folder || "";

  const toggle = (id: string) => setOpen(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  /* ---- filtering ---- */
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.docs.filter(d => {
      if (fCat && d.cat !== fCat) return false;
      if (fType && d.fileType !== fType) return false;
      if (fPerson && !d.versions.some(v => v.person === fPerson)) return false;
      if (fMode && !d.versions.some(v => v.mode === fMode)) return false;
      if (fStatus === "pending" && latest(d).ack) return false;
      if (fStatus === "ack" && !latest(d).ack) return false;
      if (term) {
        const hay = (d.title + " " + d.cat + " " + d.fileType + " " + d.versions.map(v => [v.person, v.desig, v.place, v.mode, v.kept, v.path, v.note].join(" ")).join(" ")).toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    }).sort((a, b) => (latest(b).stamp || 0) - (latest(a).stamp || 0));
  }, [db.docs, q, fCat, fPerson, fType, fMode, fStatus]);

  const tally = useMemo(() => {
    const subs = db.docs.reduce((s, d) => s + d.versions.length, 0);
    const due = db.docs.filter(d => !latest(d).ack).length;
    const revised = db.docs.filter(d => d.versions.length > 1).length;
    return { docs: db.docs.length, subs, due, revised };
  }, [db.docs]);

  const people = useMemo(() => [...new Set(db.docs.flatMap(d => d.versions.map(v => v.person)).filter(Boolean))].sort(), [db.docs]);
  const usedCats = useMemo(() => [...new Set(db.docs.map(d => d.cat).filter(Boolean))].sort(), [db.docs]);
  const usedModes = useMemo(() => [...new Set(db.docs.flatMap(d => d.versions.map(v => v.mode)).filter(Boolean))].sort(), [db.docs]);

  /* ---- version actions ---- */
  const toggleAck = (docId: string, vNo: number) => mutate(d => {
    const v = d.docs.find(x => x.id === docId)!.versions.find(x => x.v === vNo)!;
    v.ack = !v.ack; v.ackOn = v.ack ? todayISO() : "";
  });
  const delVersion = (docId: string, vNo: number) => {
    const doc = db.docs.find(x => x.id === docId)!;
    if (doc.versions.length === 1) { flash("This is the only version — delete the whole entry instead."); return; }
    if (!confirm(`Delete version ${vNo} of "${doc.title}"? This cannot be undone.`)) return;
    mutate(d => { const x = d.docs.find(y => y.id === docId)!; x.versions = x.versions.filter(v => v.v !== vNo); });
    flash("Version deleted");
  };
  const delDoc = (id: string) => {
    const doc = db.docs.find(x => x.id === id)!;
    if (!confirm(`Delete "${doc.title}" and all ${doc.versions.length} versions? This cannot be undone.`)) return;
    mutate(d => { d.docs = d.docs.filter(x => x.id !== id); });
    setOpen(s => { const n = new Set(s); n.delete(id); return n; });
    flash("Entry deleted");
  };

  /* ---- CSV ---- */
  const exportCSV = () => {
    if (!db.docs.length) { flash("Nothing to export yet."); return; }
    const head = ["Sl.No", "Category", "Document", "File type", "Version", "Date", "Day", "Time", "Submitted to", "Designation", "Mode of transfer", "Place", "Final document kept in", "Folder / file no.", "Drive file link", "Acknowledged", "Notes"];
    const out: (string | number)[][] = []; let n = 0;
    [...db.docs].sort((a, b) => (latest(b).stamp || 0) - (latest(a).stamp || 0)).forEach(d =>
      d.versions.forEach(v => { n++; out.push([n, d.cat, d.title, d.fileType, "V" + v.v, fmtDate(v.date), v.day, fmtTime(v.time), v.person, v.desig, v.mode, v.place, v.kept || "", v.path || "", v.fileLink || "", v.ack ? "Yes" : "No", v.note]); }));
    const q = (c: string | number) => `"${String(c ?? "").replace(/"/g, '""')}"`;
    download(`dispatch-register-${todayISO()}.csv`, [head, ...out].map(r => r.map(q).join(",")).join("\r\n"), "text/csv");
  };
  const backup = () => download(`dispatch-register-backup-${todayISO()}.json`, JSON.stringify(db, null, 2), "application/json");
  const restore = (file: File) => {
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const p = JSON.parse(String(rd.result));
        if (!Array.isArray(p.docs)) throw 0;
        if (!confirm(`Restore will replace the current register with ${p.docs.length} entries. Continue?`)) return;
        setDb({ docs: p.docs, people: p.people?.length ? p.people : [...SEED_PEOPLE], cats: [...new Set([...SEED_CATS, ...(p.cats || [])])] as string[], driveFolder: p.driveFolder || "" });
        flash("Register restored");
      } catch { flash("That file is not a valid backup."); }
    };
    rd.readAsText(file);
  };

  /* ---- Google Drive sync ---- */
  const driveSave = async () => {
    if (!drive.connected) { window.location.href = "/api/drive/auth"; return; }
    setDrive(s => ({ ...s, busy: true }));
    try {
      const r = await fetch("/api/drive/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(db) });
      if (r.status === 401) { window.location.href = "/api/drive/auth"; return; }
      if (!r.ok) throw 0;
      setDrive(s => ({ ...s, last: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) }));
      flash("Backed up to your Google Drive");
    } catch { flash("Drive backup failed — try again."); }
    finally { setDrive(s => ({ ...s, busy: false })); }
  };
  const driveLoad = async () => {
    setDrive(s => ({ ...s, busy: true }));
    try {
      const r = await fetch("/api/drive/load");
      if (r.status === 401) { window.location.href = "/api/drive/auth"; return; }
      const j = await r.json();
      if (j.empty) { flash("No backup in Drive yet."); return; }
      if (!j.ok) throw 0;
      if (!confirm("Replace the register on this device with the copy from Google Drive?")) return;
      const p = j.data;
      setDb({ docs: p.docs || [], people: p.people?.length ? p.people : [...SEED_PEOPLE], cats: [...new Set([...SEED_CATS, ...(p.cats || [])])] as string[], driveFolder: p.driveFolder || "" });
      flash("Loaded from Google Drive");
    } catch { flash("Could not load from Drive."); }
    finally { setDrive(s => ({ ...s, busy: false })); }
  };
  const driveDisconnect = async () => {
    await fetch("/api/drive/disconnect", { method: "POST" });
    setDrive({ connected: false, busy: false, last: "" });
    flash("Drive disconnected");
  };

  /* ─────────────────────────── render ─────────────────────────── */
  return (
    <div className="min-h-screen bg-cream">
      {/* sticky header */}
      <div className="sticky top-0 z-30 border-b border-brass/25 leather-grain text-cream">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link href="/" className="flex h-8 w-8 items-center justify-center rounded-full seal-ring shrink-0">
            <span className="font-display text-sm italic foil">DR</span>
          </Link>
          <span className="font-display text-lg italic text-cream/90">The Dispatch Register</span>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setOfficials(true)} className="rounded-sm border border-brass/40 px-3 py-1.5 font-body text-[13px] text-cream/90 transition hover:border-brass hover:text-cream">
              Officials &amp; folders
            </button>
            <button onClick={() => setModal({ kind: "doc" })} className="rounded-sm bg-brass px-3.5 py-1.5 font-body text-[13px] font-semibold text-leather transition hover:bg-brasshi">
              Record
            </button>
          </div>
        </div>
      </div>

      {/* masthead */}
      <header className="leather-grain text-cream">
        <div className="mx-auto max-w-5xl px-5 py-8">
          <span className="eyebrow text-brass/60 block text-right hidden sm:block">Personal · Confidential</span>
          <h1 className="mt-2 font-display text-4xl md:text-5xl font-light tracking-tight">The Dispatch Register</h1>
          <p className="mt-2 max-w-xl font-body text-cream/65 text-[15px]">Every document sent to an official — its version, the day it went, the mode it travelled by, and where the final copy rests.</p>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-24">
        {/* tally */}
        <div className="flex flex-wrap gap-y-3 border-b border-creamdim py-6">
          {[["Documents", tally.docs], ["Submissions", tally.subs], ["Revised", tally.revised]].map(([l, n]) => (
            <Tally key={l as string} label={l as string} n={n as number} />
          ))}
          <Tally label="Awaiting ack." n={tally.due} due />
        </div>

        {/* drive bar */}
        <div className="mt-6 rounded-sm border border-creamdim bg-white/50 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display italic text-ink text-lg mr-1">Google Drive</span>
            {drive.connected
              ? <span className="eyebrow text-seal">Connected{drive.last && ` · saved ${drive.last}`}</span>
              : <span className="eyebrow text-soft">Not connected</span>}
            <div className="ml-auto flex flex-wrap gap-2">
              <button onClick={driveSave} disabled={drive.busy} className="rounded-sm bg-ink px-4 py-2 font-body text-[13px] font-medium text-cream transition hover:bg-leather disabled:opacity-50">
                {drive.busy ? "Working…" : drive.connected ? "Back up now" : "Connect & back up"}
              </button>
              {drive.connected && <>
                <GhostBtn onClick={driveLoad} disabled={drive.busy}>Load from Drive</GhostBtn>
                <GhostBtn onClick={driveDisconnect}>Disconnect</GhostBtn>
              </>}
            </div>
          </div>

          {/* per-official folders live in the Officials & folders manager */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-creamdim pt-3">
            <span className="font-mono text-[10px] uppercase tracking-widest text-soft">Drive folders</span>
            <span className="font-body text-[13px] text-soft">Each official has their own folder link.</span>
            <button onClick={() => setOfficials(true)} className="rounded-sm border border-seal px-3 py-1.5 font-body text-[13px] font-medium text-seal transition hover:bg-seal hover:text-cream">Officials &amp; folders →</button>
          </div>
        </div>


        {/* toolbar */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button onClick={() => setModal({ kind: "doc" })} className="rounded-sm bg-brass px-5 py-2.5 font-body text-sm font-semibold text-leather transition hover:bg-brasshi">
            Record a submission
          </button>
          <input value={q} onChange={e => setQ(e.target.value)} type="search" placeholder="Search title, official, place, note…" aria-label="Search"
            className="min-w-[150px] flex-1 rounded-sm border border-creamdim bg-white/60 px-3 py-2.5 font-body text-sm outline-none focus:border-ink" />
          <Select value={fCat} onChange={setFCat} first="All categories" opts={usedCats} />
          <Select value={fPerson} onChange={setFPerson} first="All officials" opts={people} />
          <Select value={fType} onChange={setFType} first="All file types" opts={[...new Set(db.docs.map(d => d.fileType))].sort()} />
          <Select value={fMode} onChange={setFMode} first="All modes" opts={usedModes} />
          <Select value={fStatus} onChange={setFStatus} first="Any status" opts={[["pending", "Awaiting ack."], ["ack", "Acknowledged"]]} />
          <GhostBtn onClick={exportCSV}>Export CSV</GhostBtn>
          <GhostBtn onClick={backup}>Backup</GhostBtn>
          <label className="cursor-pointer rounded-sm border border-creamdim px-3 py-2 font-body text-[13px] text-soft transition hover:border-ink hover:text-ink">
            Restore
            <input type="file" accept="application/json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
          </label>
        </div>

        {/* list */}
        <div className="mt-6">
          {!loaded ? <div className="py-16 text-center font-mono text-xs uppercase tracking-widest text-soft">Opening the register…</div>
            : !db.docs.length ? <Empty onNew={() => setModal({ kind: "doc" })} title="The register is empty" body="Record the first document you sent to an official — you can add later versions to the same entry." />
              : !rows.length ? <Empty title="No entries match" body="Clear the search or change the filters above." />
                : rows.map((d, i) => (
                  <Entry key={d.id} d={d} i={i} isOpen={open.has(d.id)} onToggle={() => toggle(d.id)} folderOf={folderOf} onView={(title, link) => setPreview({ title, link })}
                    onAck={toggleAck} onDelVer={delVersion} onDelDoc={delDoc}
                    onAddVer={() => setModal({ kind: "ver", docId: d.id })}
                    onEditVer={(vNo) => setModal({ kind: "ver", docId: d.id, vNo })}
                    onEditDoc={() => setModal({ kind: "doc", id: d.id })}
                    onRepeat={() => { const v = latest(d); setModal({ kind: "doc", pre: { cat: d.cat, fileType: d.fileType, person: v.person, desig: v.desig, place: v.place, mode: v.mode, kept: v.kept, path: v.path } }); }} />
                ))}
        </div>

        <div className="mt-10 border-t border-creamdim pt-4 font-mono text-[10px] uppercase tracking-widest text-soft">
          {db.docs.length ? `${db.docs.length} entries · ` : ""}Saved on this device{drive.connected ? " · backed up to your Drive" : ""}
        </div>
      </main>

      {/* modals */}
      {modal?.kind === "doc" && (
        <DocModal db={db} doc={modal.id ? db.docs.find(x => x.id === modal.id) : undefined} pre={modal.pre}
          onClose={() => setModal(null)}
          onSave={(payload) => {
            mutate(d => {
              if (!d.cats.includes(payload.cat)) d.cats.push(payload.cat);
              if (payload.id) { const doc = d.docs.find(x => x.id === payload.id)!; doc.cat = payload.cat; doc.title = payload.title; doc.fileType = payload.fileType; }
              else {
                rememberPerson(d, payload.version!.person, payload.version!.desig, payload.folder);
                d.docs.push({ id: uid(), cat: payload.cat, title: payload.title, fileType: payload.fileType, versions: [{ ...payload.version!, v: 1 }] });
              }
            });
            setModal(null); flash(modal.id ? "Entry updated" : "Added to the register");
          }} />
      )}
      {modal?.kind === "ver" && (
        <VerModal db={db} doc={db.docs.find(x => x.id === modal.docId)!} vNo={modal.vNo}
          onClose={() => setModal(null)}
          onSave={(ver, folder) => {
            mutate(d => {
              const doc = d.docs.find(x => x.id === modal.docId)!;
              rememberPerson(d, ver.person, ver.desig, folder);
              if (modal.vNo) { const i = doc.versions.findIndex(x => x.v === modal.vNo); doc.versions[i] = { ...doc.versions[i], ...ver }; }
              else doc.versions.push({ ...ver, v: Math.max(...doc.versions.map(x => x.v)) + 1 });
              doc.versions.sort((a, b) => a.v - b.v);
            });
            setOpen(s => new Set(s).add(modal.docId));
            setModal(null); flash(modal.vNo ? "Version updated" : "Version logged");
          }} />
      )}

      {officials && (
        <OfficialsModal db={db} onClose={() => setOfficials(false)}
          onSave={(name, desig, folder) => mutate(d => rememberPerson2(d, name, desig, folder))}
          onDelete={(name) => mutate(d => { d.people = d.people.filter(p => p.n !== name); })} />
      )}

      {preview && <PreviewModal title={preview.title} link={preview.link} onClose={() => setPreview(null)} />}

      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-sm bg-ink px-5 py-3 font-mono text-xs tracking-wide text-cream shadow-lg z-50">{toast}</div>}
    </div>
  );
}

/* used by the officials manager (component-scope version of rememberPerson) */
function rememberPerson2(d: DB, n: string, desig: string, folder: string) {
  n = n.trim(); if (!n) return;
  const i = d.people.findIndex(p => p.n.toLowerCase() === n.toLowerCase());
  if (i < 0) d.people.push({ n, d: desig.trim(), folder: folder.trim() || undefined });
  else { d.people[i].d = desig.trim(); d.people[i].folder = folder.trim() || undefined; }
}

/* ─────────────────────────── small pieces ─────────────────────────── */
function Tally({ label, n, due }: { label: string; n: number; due?: boolean }) {
  return (
    <div className="mr-6 border-r border-creamdim pr-6 last:border-r-0">
      <div className={`font-mono text-2xl font-semibold leading-none ${due ? "text-leather" : "text-ink"}`}>{n}</div>
      <div className="mt-1.5 font-mono text-[10px] uppercase tracking-widest text-soft">{label}</div>
    </div>
  );
}
function GhostBtn({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return <button onClick={onClick} disabled={disabled} className="rounded-sm border border-creamdim px-3 py-2 font-body text-[13px] text-soft transition hover:border-ink hover:text-ink disabled:opacity-50">{children}</button>;
}
function Select({ value, onChange, first, opts }: { value: string; onChange: (v: string) => void; first: string; opts: (string | [string, string])[] }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className="rounded-sm border border-creamdim bg-white/60 px-2.5 py-2.5 font-body text-sm outline-none focus:border-ink cursor-pointer max-w-[170px]">
      <option value="">{first}</option>
      {opts.map(o => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
function Empty({ title, body, onNew }: { title: string; body: string; onNew?: () => void }) {
  return (
    <div className="rounded-sm border border-dashed border-creamdim bg-white/40 px-6 py-14 text-center">
      <h2 className="font-display text-2xl font-medium text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md font-body text-soft">{body}</p>
      {onNew && <button onClick={onNew} className="mt-6 rounded-sm bg-brass px-6 py-3 font-body text-sm font-semibold text-leather transition hover:bg-brasshi">Record a submission</button>}
    </div>
  );
}

/* ─────────────────────────── entry row + spine ─────────────────────────── */
/* "Filed in …" — links to the saved Drive folder when the copy is in Drive */
function Filed({ kept, path, driveFolder, className }: { kept: string; path: string; driveFolder?: string; className?: string }) {
  if (!kept) return null;
  const label = `Filed in ${kept}${path ? ` · ${path}` : ""}`;
  const linkable = driveFolder && /google drive|drive link/i.test(kept);
  if (linkable) {
    return (
      <div className={className}>
        <a href={driveFolder} target="_blank" rel="noopener noreferrer" className="text-seal underline decoration-seal/40 underline-offset-2 hover:decoration-seal" onClick={e => e.stopPropagation()}>
          {label} ↗
        </a>
      </div>
    );
  }
  return <div className={`text-seal ${className || ""}`}>{label}</div>;
}

function Entry({ d, i, isOpen, onToggle, folderOf, onView, onAck, onDelVer, onDelDoc, onAddVer, onEditVer, onEditDoc, onRepeat }: {
  d: Doc; i: number; isOpen: boolean; onToggle: () => void;
  folderOf: (name: string) => string; onView: (title: string, link: string) => void;
  onAck: (id: string, v: number) => void; onDelVer: (id: string, v: number) => void; onDelDoc: (id: string) => void;
  onAddVer: () => void; onEditVer: (v: number) => void; onEditDoc: () => void; onRepeat: () => void;
}) {
  const v = latest(d);
  return (
    <div className="mb-2.5 overflow-hidden rounded-sm border border-creamdim bg-white/60 shadow-sm">
      <div role="button" tabIndex={0} onClick={onToggle} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(); } }}
        className="flex cursor-pointer flex-wrap gap-x-3.5 gap-y-2 p-4 hover:bg-cream/60">
        <div className="min-w-[34px] pt-1 font-mono text-[11px] font-semibold text-soft">{String(i + 1).padStart(3, "0")}</div>
        <div className="min-w-0 flex-1">
          {d.cat && <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-leather">{d.cat}</div>}
          <h3 className="mt-0.5 break-words font-display text-lg font-medium leading-tight text-ink">{d.title}</h3>
          <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 font-mono text-[11.5px] text-soft">
            <span className="rounded-sm border border-creamdim px-1.5 py-0.5 text-[9.5px] uppercase tracking-widest">{d.fileType}</span>
            <span>To <i className="not-italic text-ink/70">{v.person}</i>{v.desig && `, ${v.desig}`}</span>
            <span>·</span><span>via {v.mode}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-2.5 font-mono text-[11.5px] text-soft">
            <span>{fmtDate(v.date)}</span><span>·</span><span>{v.day}</span>
            {v.time && <><span>·</span><span>{fmtTime(v.time)}</span></>}
            {v.place && <><span>·</span><span>{v.place}</span></>}
          </div>
          <Filed kept={v.kept} path={v.path} driveFolder={folderOf(v.person)} className="mt-1 font-mono text-[11.5px]" />
          <div className="mt-2 flex flex-wrap gap-2" onClick={e => e.stopPropagation()}>
            {v.fileLink && <button onClick={() => onView(`${d.title} — V${v.v}`, v.fileLink)} className="rounded-sm bg-ink px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-cream transition hover:bg-leather">View file</button>}
            {v.fileLink && driveDownload(v.fileLink) && <a href={driveDownload(v.fileLink)!} className="rounded-sm border border-ink/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-ink transition hover:border-ink">Download</a>}
            {folderOf(v.person) && <a href={folderOf(v.person)} target="_blank" rel="noopener noreferrer" className="rounded-sm border border-seal/50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-seal transition hover:border-seal">Open folder ↗</a>}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="inline-block -rotate-3 rounded-sm border-2 border-leather px-2 py-0.5 font-mono text-[12px] font-semibold text-leather">V{v.v}</span>
          {v.ack
            ? <span className="rotate-2 rounded-sm border border-seal px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest text-seal">Acknowledged</span>
            : <span className="font-mono text-[9.5px] uppercase tracking-widest text-leather">Awaiting ack.</span>}
          <span className="font-mono text-[11px] text-soft">{isOpen ? "▲ close" : `▼ ${d.versions.length} entr${d.versions.length > 1 ? "ies" : "y"}`}</span>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-creamdim bg-cream/60 px-4 py-3 pl-[54px]">
          {[...d.versions].reverse().map((ver, idx) => (
            <div key={ver.v} className="relative border-l pl-5 pb-3" style={{ borderColor: idx === d.versions.length - 1 ? "transparent" : "#E4D9C2" }}>
              <span className="absolute -left-[4.5px] top-4 h-2 w-2 rounded-full" style={{ background: ver.ack ? "#4C6152" : idx === 0 ? "#3A1C17" : "#6F6353" }} />
              <div className="pt-2.5 font-mono text-[11px] font-semibold tracking-wide text-ink">Version {ver.v}{idx === 0 && " · current"}</div>
              <div className="font-mono text-[11.5px] leading-relaxed text-soft">{fmtDate(ver.date)} · {ver.day}{ver.time && ` · ${fmtTime(ver.time)}`}</div>
              <div className="font-mono text-[11.5px] leading-relaxed text-soft">To {ver.person}{ver.desig && `, ${ver.desig}`} · via {ver.mode}{ver.place && ` · ${ver.place}`}</div>
              <Filed kept={ver.kept} path={ver.path} driveFolder={folderOf(ver.person)} className="font-mono text-[11.5px]" />
              {ver.ack && <div className="font-mono text-[11.5px] text-seal">Acknowledged{ver.ackOn && ` on ${fmtDate(ver.ackOn)}`}</div>}
              {ver.note && <div className="mt-1.5 max-w-[62ch] whitespace-pre-wrap border-l-2 border-creamdim pl-2.5 font-body text-[13px] text-ink">{ver.note}</div>}
              <div className="mt-2 flex flex-wrap gap-3.5">
                {ver.fileLink && <LinkBtn onClick={() => onView(`${d.title} — V${ver.v}`, ver.fileLink)}>View file</LinkBtn>}
                {ver.fileLink && driveDownload(ver.fileLink) && <a href={driveDownload(ver.fileLink)!} className="font-mono text-[11px] uppercase tracking-widest text-soft transition hover:text-ink">Download</a>}
                <LinkBtn onClick={() => onAck(d.id, ver.v)}>{ver.ack ? "Mark not acknowledged" : "Mark acknowledged"}</LinkBtn>
                <LinkBtn onClick={() => onEditVer(ver.v)}>Edit</LinkBtn>
                <LinkBtn danger onClick={() => onDelVer(d.id, ver.v)}>Delete version</LinkBtn>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-3.5 pt-2">
            <LinkBtn onClick={onAddVer}>+ Add a new version</LinkBtn>
            <LinkBtn onClick={onRepeat}>+ Repeat for a new period</LinkBtn>
            <LinkBtn onClick={onEditDoc}>Edit category / title / file type</LinkBtn>
            <LinkBtn danger onClick={() => onDelDoc(d.id)}>Delete whole entry</LinkBtn>
          </div>
        </div>
      )}
    </div>
  );
}
function LinkBtn({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`font-mono text-[11px] uppercase tracking-widest transition ${danger ? "text-soft hover:text-leather" : "text-soft hover:text-ink"}`}>{children}</button>;
}

/* ─────────────────────────── modals ─────────────────────────── */
function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <label className="font-mono text-[10px] uppercase tracking-widest text-soft">{label}</label>
      {children}
    </div>
  );
}
const inputCls = "w-full rounded-sm border border-creamdim bg-white px-2.5 py-2 font-body text-[15px] outline-none focus:border-ink";

function UploadToDrive({ folder, onUploaded }: { folder: string; onUploaded: (link: string, name: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const folderId = driveFolderId(folder);

  const pick = async (file: File) => {
    if (!folderId) { setMsg("Paste this official's Drive folder link first."); return; }
    setBusy(true); setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folderId", folderId);
      const r = await fetch("/api/drive/upload", { method: "POST", body: fd });
      if (r.status === 401) { window.location.href = "/api/drive/auth"; return; }
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "upload_failed");
      onUploaded(j.link, j.name);
      setMsg(`Uploaded “${j.name}” to the folder.`);
    } catch (e) {
      setMsg(e instanceof Error && e.message === "no_folder" ? "That folder link isn't valid." : "Upload failed — is Drive connected?");
    } finally { setBusy(false); }
  };

  return (
    <div className="mt-1.5">
      <label className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border border-seal px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest transition ${busy ? "opacity-60" : "text-seal hover:bg-seal hover:text-cream"}`}>
        {busy ? "Uploading…" : "⬆ Upload file to this folder"}
        <input type="file" hidden disabled={busy} onChange={e => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = ""; }} />
      </label>
      {msg && <span className="ml-2 font-mono text-[11px] text-soft">{msg}</span>}
      {!folderId && <span className="ml-2 font-mono text-[10px] text-soft">Needs the folder link above.</span>}
    </div>
  );
}

function VersionFields({ db, val, set, folder, onFolder }: { db: DB; val: Partial<Version>; set: (patch: Partial<Version>) => void; folder: string; onFolder: (link: string) => void }) {
  const [addNew, setAddNew] = useState(!db.people.some(p => p.n === val.person));
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      <Field label="Submitted to">
        <select className={inputCls} value={addNew ? "__new" : val.person}
          onChange={e => {
            if (e.target.value === "__new") { setAddNew(true); set({ person: "" }); }
            else { setAddNew(false); const p = db.people.find(x => x.n === e.target.value); set({ person: e.target.value, desig: p?.d || val.desig }); }
          }}>
          {db.people.map(p => <option key={p.n} value={p.n}>{p.n}{p.d && ` — ${p.d}`}</option>)}
          <option value="__new">+ Someone else…</option>
        </select>
      </Field>
      <Field label="Designation"><input className={inputCls} value={val.desig || ""} onChange={e => set({ desig: e.target.value })} placeholder="e.g. Head — Operations" /></Field>
      {addNew && <Field label="Name of the official" wide><input className={inputCls} value={val.person || ""} onChange={e => set({ person: e.target.value })} placeholder="Full name" autoFocus /></Field>}

      <Field label="Google Drive folder for this official" wide>
        <input className={inputCls} value={folder} onChange={e => onFolder(e.target.value)} placeholder="Paste this official's Drive folder link — saved for every entry to them" />
        {folder && <a href={folder} target="_blank" rel="noopener noreferrer" className="font-mono text-[11px] text-seal underline">Open folder ↗</a>}
      </Field>

      <Field label="Drive link to this file (view here)" wide>
        <input className={inputCls} value={val.fileLink || ""} onChange={e => set({ fileLink: e.target.value })} placeholder="Paste a Drive link, or upload a file below" />
        <UploadToDrive folder={folder} onUploaded={(link, name) => set({ fileLink: link, path: val.path || name })} />
      </Field>

      <Field label="Date of submission">
        <input type="date" className={inputCls} value={val.date || todayISO()} onChange={e => set({ date: e.target.value, day: dayOf(e.target.value) })} />
        <span className="font-mono text-[11px] text-leather">{val.date ? dayOf(val.date) : ""}</span>
      </Field>
      <Field label="Time"><input type="time" className={inputCls} value={val.time || ""} onChange={e => set({ time: e.target.value })} /></Field>

      <Field label="Mode of transfer"><select className={inputCls} value={val.mode} onChange={e => set({ mode: e.target.value })}>{MODES.map(m => <option key={m}>{m}</option>)}</select></Field>
      <Field label="Place / office"><input className={inputCls} value={val.place || ""} onChange={e => set({ place: e.target.value })} placeholder="e.g. GIID, Tambaram Sanatorium" /></Field>

      <Field label="What changed in this version" wide><textarea className={`${inputCls} min-h-[64px] resize-y`} value={val.note || ""} onChange={e => set({ note: e.target.value })} placeholder="e.g. Annexure II corrected, trainee count updated to 30" /></Field>

      <Field label="Final document kept in"><select className={inputCls} value={val.kept} onChange={e => set({ kept: e.target.value })}>{PLACES.map(p => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Folder / file name / file no."><input className={inputCls} value={val.path || ""} onChange={e => set({ path: e.target.value })} placeholder="e.g. LSSC\Reports\July 2026" /></Field>

      <label className="flex items-center gap-2.5 sm:col-span-2">
        <input type="checkbox" checked={!!val.ack} onChange={e => set({ ack: e.target.checked })} />
        <span className="font-mono text-[12px] tracking-wide text-ink">Acknowledged by the official</span>
      </label>
    </div>
  );
}
function finishVersion(v: Partial<Version>): Version {
  const date = v.date || todayISO(); const time = v.time || "00:00";
  return {
    v: 0, person: (v.person || "").trim(), desig: (v.desig || "").trim(),
    date, day: dayOf(date), time,
    mode: v.mode || "WhatsApp", place: (v.place || "").trim(),
    kept: v.kept || "", path: (v.path || "").trim(),
    fileLink: (v.fileLink || "").trim(),
    note: (v.note || "").trim(), ack: !!v.ack, ackOn: v.ack ? todayISO() : "",
    stamp: new Date(`${date}T${time}`).getTime() || Date.now(),
  };
}

function Shell({ eyebrow, title, children, footer, onClose }: { eyebrow: string; title: string; children: React.ReactNode; footer: React.ReactNode; onClose: () => void }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-ink/40 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-xl rounded-sm border border-creamdim bg-cream shadow-2xl">
        <div className="border-b-2 border-ink px-5 py-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-soft">{eyebrow}</div>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink">{title}</h2>
        </div>
        <div className="px-5 py-5">{children}</div>
        <div className="flex flex-wrap justify-end gap-2.5 px-5 pb-5">{footer}</div>
      </div>
    </div>
  );
}

function DocModal({ db, doc, pre, onClose, onSave }: {
  db: DB; doc?: Doc; pre?: Partial<Version> & { cat?: string; fileType?: string };
  onClose: () => void; onSave: (p: { id?: string; cat: string; title: string; fileType: string; version?: Version; folder: string }) => void;
}) {
  const isNew = !doc;
  const [cat, setCat] = useState(doc?.cat ?? pre?.cat ?? db.cats[0]);
  const [newCat, setNewCat] = useState("");
  const [title, setTitle] = useState(doc?.title ?? "");
  const [fileType, setFileType] = useState(doc?.fileType ?? pre?.fileType ?? "PDF");
  const [ver, setVer] = useState<Partial<Version>>(blankVersion(pre));
  const [folder, setFolder] = useState(db.people.find(p => p.n === (pre?.person ?? SEED_PEOPLE[0].n))?.folder || "");
  const [err, setErr] = useState("");

  // keep folder box in sync when the chosen official changes
  useEffect(() => { setFolder(db.people.find(p => p.n === ver.person)?.folder || ""); }, [ver.person, db.people]);

  const submit = () => {
    const finalCat = cat === "__new" ? newCat.trim() : cat;
    if (!finalCat) return setErr("Pick or name a category.");
    if (!title.trim()) return setErr("Add a title or period, e.g. July 2026.");
    if (isNew && !ver.person?.trim()) return setErr("Name the official this went to.");
    onSave({ id: doc?.id, cat: finalCat, title: title.trim(), fileType, version: isNew ? finishVersion(ver) : undefined, folder });
  };

  return (
    <Shell eyebrow={isNew ? "New entry" : "Entry details"} title={isNew ? "Record a submission" : "Edit the document"} onClose={onClose}
      footer={<>
        {err && <span className="mr-auto self-center font-mono text-[11.5px] text-leather">{err}</span>}
        <GhostBtn onClick={onClose}>Cancel</GhostBtn>
        <button onClick={submit} className="rounded-sm bg-ink px-5 py-2.5 font-body text-sm font-semibold text-cream transition hover:bg-leather">{isNew ? "Add to register" : "Save changes"}</button>
      </>}>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Category" wide>
          <select className={inputCls} value={cat} onChange={e => setCat(e.target.value)}>
            {db.cats.map(c => <option key={c}>{c}</option>)}
            <option value="__new">+ Another category…</option>
          </select>
        </Field>
        {cat === "__new" && <Field label="Name the category" wide><input className={inputCls} value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="e.g. Stock Verification Statement" autoFocus /></Field>}
        <Field label="Title / period"><input className={inputCls} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. July 2026" /></Field>
        <Field label="File type"><select className={inputCls} value={fileType} onChange={e => setFileType(e.target.value)}>{TYPES.map(t => <option key={t}>{t}</option>)}</select></Field>
      </div>
      {isNew && <>
        <div className="my-4 border-t border-creamdim pt-4 font-mono text-[10px] uppercase tracking-widest text-soft">First submission</div>
        <VersionFields db={db} val={ver} set={patch => setVer(v => ({ ...v, ...patch }))} folder={folder} onFolder={setFolder} />
      </>}
    </Shell>
  );
}

function VerModal({ db, doc, vNo, onClose, onSave }: { db: DB; doc: Doc; vNo?: number; onClose: () => void; onSave: (v: Version, folder: string) => void }) {
  const existing = vNo ? doc.versions.find(x => x.v === vNo) : undefined;
  const src = existing || latest(doc);
  const [ver, setVer] = useState<Partial<Version>>(existing ? { ...existing } : blankVersion({ person: src.person, desig: src.desig, place: src.place, mode: src.mode, kept: src.kept, path: src.path }));
  const [folder, setFolder] = useState(db.people.find(p => p.n === src.person)?.folder || "");
  const [err, setErr] = useState("");
  const nextNo = existing ? vNo : Math.max(...doc.versions.map(x => x.v)) + 1;

  useEffect(() => { setFolder(db.people.find(p => p.n === ver.person)?.folder || ""); }, [ver.person, db.people]);

  const submit = () => {
    if (!ver.person?.trim()) return setErr("Name the official this went to.");
    if (!ver.date) return setErr("Pick the date of submission.");
    const fin = finishVersion(ver); fin.v = nextNo!;
    onSave(fin, folder);
  };

  return (
    <Shell eyebrow={doc.title} title={existing ? `Edit version ${vNo}` : `Version ${nextNo}`} onClose={onClose}
      footer={<>
        {err && <span className="mr-auto self-center font-mono text-[11.5px] text-leather">{err}</span>}
        <GhostBtn onClick={onClose}>Cancel</GhostBtn>
        <button onClick={submit} className="rounded-sm bg-ink px-5 py-2.5 font-body text-sm font-semibold text-cream transition hover:bg-leather">{existing ? "Save changes" : "Log this version"}</button>
      </>}>
      <VersionFields db={db} val={ver} set={patch => setVer(v => ({ ...v, ...patch }))} folder={folder} onFolder={setFolder} />
    </Shell>
  );
}

/* ─────────────────────────── officials & folders manager ─────────────────────────── */
function OfficialsModal({ db, onClose, onSave, onDelete }: {
  db: DB; onClose: () => void;
  onSave: (name: string, desig: string, folder: string) => void;
  onDelete: (name: string) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState(""); const [desig, setDesig] = useState(""); const [folder, setFolder] = useState("");

  const startNew = () => { setEditing("__new"); setName(""); setDesig(""); setFolder(""); };
  const startEdit = (p: Person) => { setEditing(p.n); setName(p.n); setDesig(p.d); setFolder(p.folder || ""); };
  const commit = () => { if (!name.trim()) return; onSave(name, desig, folder); setEditing(null); };

  return (
    <Shell eyebrow="Directory" title="Officials & Drive folders" onClose={onClose}
      footer={<button onClick={onClose} className="rounded-sm bg-ink px-5 py-2.5 font-body text-sm font-semibold text-cream transition hover:bg-leather">Done</button>}>
      <p className="mb-4 font-body text-[13px] text-soft">
        Give each official their own Google Drive folder link. Paste it once here and every entry to that person shows an{" "}
        <span className="text-seal">Open folder</span> button. To share view-only, open the folder in Drive and set it to
        “Anyone with the link — Viewer”.
      </p>

      <div className="space-y-2">
        {db.people.map(p => (
          <div key={p.n} className="rounded-sm border border-creamdim bg-white/60 p-3">
            {editing === p.n ? (
              <EditRow name={name} desig={desig} folder={folder} setName={setName} setDesig={setDesig} setFolder={setFolder} onSave={commit} onCancel={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[15px] font-medium text-ink">{p.n}{p.d && <span className="font-body text-[12px] text-soft"> — {p.d}</span>}</div>
                  {p.folder
                    ? <a href={p.folder} target="_blank" rel="noopener noreferrer" className="font-mono text-[11px] text-seal underline break-all">{p.folder} ↗</a>
                    : <span className="font-mono text-[11px] text-soft">No folder link yet</span>}
                </div>
                <button onClick={() => startEdit(p)} className="font-mono text-[10px] uppercase tracking-widest text-soft hover:text-ink">Edit</button>
                <button onClick={() => { if (confirm(`Remove ${p.n} from the directory? Existing entries keep their recorded details.`)) onDelete(p.n); }} className="font-mono text-[10px] uppercase tracking-widest text-soft hover:text-leather">Remove</button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editing === "__new"
        ? <div className="mt-3 rounded-sm border border-brass/40 bg-white/60 p-3">
            <EditRow name={name} desig={desig} folder={folder} setName={setName} setDesig={setDesig} setFolder={setFolder} onSave={commit} onCancel={() => setEditing(null)} isNew />
          </div>
        : <button onClick={startNew} className="mt-3 font-mono text-[11px] uppercase tracking-widest text-soft hover:text-ink">+ Add an official</button>}
    </Shell>
  );
}
function EditRow({ name, desig, folder, setName, setDesig, setFolder, onSave, onCancel, isNew }: {
  name: string; desig: string; folder: string;
  setName: (s: string) => void; setDesig: (s: string) => void; setFolder: (s: string) => void;
  onSave: () => void; onCancel: () => void; isNew?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input className={inputCls} value={name} onChange={e => setName(e.target.value)} placeholder="Name of official" autoFocus={isNew} />
        <input className={inputCls} value={desig} onChange={e => setDesig(e.target.value)} placeholder="Designation" />
      </div>
      <input className={inputCls} value={folder} onChange={e => setFolder(e.target.value)} placeholder="Google Drive folder link for this official" />
      <div className="flex gap-3">
        <button onClick={onSave} className="rounded-sm bg-ink px-4 py-1.5 font-body text-[13px] font-medium text-cream hover:bg-leather">Save</button>
        <button onClick={onCancel} className="font-mono text-[11px] uppercase tracking-widest text-soft hover:text-ink">Cancel</button>
      </div>
    </div>
  );
}

/* ─────────────────────────── file preview (view-only) ─────────────────────────── */
function PreviewModal({ title, link, onClose }: { title: string; link: string; onClose: () => void }) {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  const embed = drivePreview(link);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-3xl rounded-sm border border-creamdim bg-cream shadow-2xl">
        <div className="flex items-center justify-between border-b-2 border-ink px-5 py-3">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-widest text-soft">Viewing</div>
            <h2 className="truncate font-display text-lg font-medium text-ink">{title}</h2>
          </div>
          <div className="flex items-center gap-3">
            <a href={link} target="_blank" rel="noopener noreferrer" className="font-mono text-[11px] uppercase tracking-widest text-seal hover:text-ink">Open in Drive ↗</a>
            <button onClick={onClose} className="font-mono text-[11px] uppercase tracking-widest text-soft hover:text-ink">Close</button>
          </div>
        </div>
        <div className="p-4">
          {embed
            ? <iframe src={embed} title={title} className="h-[70vh] w-full rounded-sm border border-creamdim bg-white" allow="autoplay" />
            : <div className="rounded-sm border border-dashed border-creamdim bg-white/50 p-8 text-center">
                <p className="font-body text-soft">This link can’t be previewed inline.</p>
                <a href={link} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-sm bg-ink px-4 py-2 font-body text-sm font-semibold text-cream hover:bg-leather">Open the file ↗</a>
              </div>}
          <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-soft">
            Preview needs the file shared as “Anyone with the link — Viewer” in Drive.
          </p>
        </div>
      </div>
    </div>
  );
}
