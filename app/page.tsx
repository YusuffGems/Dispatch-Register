import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* ══════════════ HEADER ══════════════ */}
      <header className="sticky top-0 z-30 border-b border-brass/20 bg-leather/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full seal-ring">
              <span className="font-display text-sm italic foil">DR</span>
            </span>
            <span className="font-display text-lg italic text-cream">The Dispatch Register</span>
          </Link>
          <Link href="/register" className="rounded-sm bg-brass px-5 py-2 font-body text-[13px] font-semibold tracking-wide text-leather transition hover:bg-brasshi">
            Open the register
          </Link>
        </div>
      </header>

      {/* ══════════════ HERO — the register's cover ══════════════ */}
      <section className="leather-grain text-cream px-6 py-20 md:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-center justify-between gap-4 rise">
            <span className="eyebrow text-brass/90">Est. for the record</span>
            <span className="eyebrow text-brass/60 hidden sm:block">Personal &middot; Confidential</span>
          </div>

          <div className="mt-16 md:mt-24 text-center">
            {/* embossed brass seal */}
            <div className="rise mx-auto mb-10 flex h-24 w-24 items-center justify-center rounded-full seal-ring">
              <span className="font-display text-4xl italic foil">DR</span>
            </div>

            <p className="rise rise-2 eyebrow text-brass mb-6">The Dispatch Register</p>
            <h1 className="rise rise-2 font-display font-light leading-[1.02] tracking-tight text-5xl md:text-7xl">
              Every document you send,
              <br />
              <span className="italic foil">accounted for.</span>
            </h1>

            <p className="rise rise-3 mx-auto mt-8 max-w-xl font-body text-base md:text-lg text-cream/70 leading-relaxed">
              A leather-bound ledger for the reports and papers you submit to
              officials — its version, the day it went, the hand it passed
              through, and where the final copy now rests.
            </p>

            <div className="rise rise-4 mt-11 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link
                href="/register"
                className="w-full sm:w-auto rounded-sm bg-brass px-9 py-4 font-body text-sm font-semibold tracking-wide text-leather transition hover:bg-brasshi"
              >
                Open the register
              </Link>
              <Link
                href="#how"
                className="w-full sm:w-auto rounded-sm border border-brass/40 px-9 py-4 font-body text-sm font-medium tracking-wide text-cream/90 transition hover:border-brass hover:text-cream"
              >
                How it keeps the record
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════ THE LEDGER LINE — what each entry holds ══════════════ */}
      <section className="bg-cream px-6 py-20 md:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-baseline justify-between gap-6 border-b-2 border-ink pb-5">
            <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-ink">
              One line, the whole account
            </h2>
            <span className="eyebrow text-soft hidden md:block">Per submission</span>
          </div>

          <div className="mt-12 grid gap-x-12 gap-y-11 md:grid-cols-2">
            {LEDGER.map((it, i) => (
              <div key={it.t} className="flex gap-5">
                <span className="font-mono text-sm font-semibold text-brass pt-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-xl font-medium text-ink">{it.t}</h3>
                  <p className="mt-1.5 font-body text-[15px] leading-relaxed text-soft">{it.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════ VERSION SPINE — the signature idea ══════════════ */}
      <section className="leather-grain text-cream px-6 py-20 md:py-28">
        <div className="mx-auto max-w-4xl">
          <p className="eyebrow text-brass text-center mb-4">The spine</p>
          <h2 className="text-center font-display text-3xl md:text-5xl font-light leading-tight">
            A document is not one paper.
            <br />
            <span className="italic foil">It is its whole history.</span>
          </h2>
          <p className="mx-auto mt-7 max-w-xl text-center font-body text-cream/70 leading-relaxed">
            A report goes out, comes back for a correction, goes out again. The
            register keeps every version on a single spine — so when an official
            asks for the copy you sent in May, you know which one, and where it is.
          </p>

          <div className="mt-14 mx-auto max-w-lg">
            {SPINE.map((v, i) => (
              <div
                key={v.v}
                className="relative border-l pl-7 pb-8 last:pb-0"
                style={{ borderColor: i === SPINE.length - 1 ? "transparent" : "rgba(176,141,87,0.35)" }}
              >
                <span
                  className="absolute -left-[6px] top-1.5 h-3 w-3 rounded-full"
                  style={{ background: v.now ? "#B08D57" : v.ack ? "#4C6152" : "#6F6353" }}
                />
                <div className="font-mono text-sm font-semibold tracking-wide">
                  {v.v} {v.now && <span className="text-brass">· current</span>}
                </div>
                <div className="mt-1 font-mono text-[13px] text-cream/60">{v.line}</div>
                {v.note && <div className="mt-2 border-l-2 border-brass/30 pl-3 font-body text-sm text-cream/80">{v.note}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════ HOW — local, git, vercel, drive ══════════════ */}
      <section id="how" className="bg-cream px-6 py-20 md:py-28">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-baseline justify-between gap-6 border-b-2 border-ink pb-5">
            <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-ink">
              Yours, and kept safe
            </h2>
            <span className="eyebrow text-soft hidden md:block">Where it lives</span>
          </div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {KEEP.map((k) => (
              <div key={k.t} className="border border-creamdim bg-white/40 p-7">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-brass/50">
                  <span className="font-display text-lg italic text-brass">{k.i}</span>
                </div>
                <h3 className="font-display text-xl font-medium text-ink">{k.t}</h3>
                <p className="mt-2 font-body text-[15px] leading-relaxed text-soft">{k.d}</p>
              </div>
            ))}
          </div>

          <div className="rule-brass my-16" />

          <div className="text-center">
            <h3 className="font-display text-2xl md:text-3xl font-medium text-ink">
              Sign your Drive once. It backs up on its own.
            </h3>
            <p className="mx-auto mt-4 max-w-xl font-body text-soft leading-relaxed">
              Connect your Google account and the register keeps a copy in your
              own Drive. No account here, no server holding your records — the
              ledger sits with you.
            </p>
            <Link
              href="/register"
              className="mt-9 inline-block rounded-sm bg-ink px-9 py-4 font-body text-sm font-semibold tracking-wide text-cream transition hover:bg-leather"
            >
              Open the register
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════ COLOPHON ══════════════ */}
      <footer className="leather-grain text-cream/60 px-6 py-12">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 sm:flex-row">
          <span className="font-display italic text-cream/80">The Dispatch Register</span>
          <span className="eyebrow text-brass/60">A private record · not for circulation</span>
        </div>
      </footer>
    </main>
  );
}

const LEDGER = [
  { t: "The document & its version", d: "Named by category — a report, a curriculum, an SOP — and stamped V1, V2, V3 as it is revised." },
  { t: "Its form", d: "Word, PDF, Excel, PowerPoint, text or a scanned copy — recorded so the right file is never in doubt." },
  { t: "The official", d: "To whom it was submitted, and their office — the name auto-fills once entered." },
  { t: "Day, date & hour", d: "The exact moment it left your hands; the day of the week fills in for you." },
  { t: "Mode of transfer", d: "WhatsApp, e-mail, a printed copy by hand, courier or post — how it actually travelled." },
  { t: "Where the final copy rests", d: "Drive, a pen drive, a physical file with its number — so the master is always findable." },
];

const SPINE = [
  { v: "Version 3", now: true, ack: true, line: "18 Jul 2026 · Thursday · to Head — Operations · via printed copy", note: "Annexure II corrected; trainee count updated to 30. Acknowledged." },
  { v: "Version 2", now: false, ack: false, line: "09 Jul 2026 · Wednesday · to Programme Manager · via e-mail", note: "Figures revised after review." },
  { v: "Version 1", now: false, ack: false, line: "01 Jul 2026 · Tuesday · to Master Trainer · via WhatsApp", note: "First submission." },
];

const KEEP = [
  { i: "i", t: "Runs on your machine", d: "Open it in a browser and record entries. Everything saves locally, with no internet needed after the first load." },
  { i: "ii", t: "Backed up to your Drive", d: "One tap sends an encrypted-in-transit copy to your own Google Drive, kept as a single tidy file you control." },
  { i: "iii", t: "Exports for the file", d: "Draw a clean CSV for any month — one row per submission — to print, e-mail, or lodge with your records." },
];
