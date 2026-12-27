"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { displayName, flag, formatHandicap, CATEGORY_LABEL } from "@/lib/text";
import type { SearchHit } from "@/lib/queries";

export default function SearchBox() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits(null);
      setError(false);
      return;
    }
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (mine === seq.current) {
          setHits(data.hits);
          setLocked(!!data.locked);
          setError(false);
          setActive(-1);
        }
      } catch {
        if (mine === seq.current) setError(true);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  function go(h: SearchHit) {
    router.push(`/player/${h.id}`);
  }

  function onKey(e: React.KeyboardEvent) {
    if (!hits?.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === "Enter") go(hits[active >= 0 ? active : 0]);
  }

  return (
    <div className="relative w-full">
      <form
        role="search"
        onSubmit={(e) => { e.preventDefault(); if (hits?.length) go(hits[active >= 0 ? active : 0]); }}
        className="flex items-center gap-3 rounded-full border border-black bg-white py-2 pl-5 pr-2 shadow-sm focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20"
      >
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0 text-black">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKey}
          placeholder="Search a player…"
          aria-label="Search a player"
          autoComplete="off"
          autoFocus
          className="min-w-0 flex-1 bg-transparent py-2 text-lg outline-none placeholder:text-black"
        />
        <button type="submit" className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-black">
          Search
        </button>
      </form>

      {(hits || error) && (
        <div className="absolute left-0 right-0 top-full z-10 mt-2 overflow-hidden rounded-2xl border border-black bg-white text-left shadow-lg">
          {error && <p className="px-5 py-4 text-black">Search is unavailable right now. Please try again.</p>}
          {hits && hits.length === 0 && <p className="px-5 py-4 text-black">No players found for “{q.trim()}”.</p>}
          <ul role="listbox">
            {hits?.map((h, i) => (
              <li key={h.id} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onClick={() => go(h)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex w-full items-center justify-between gap-3 px-5 py-3 text-left ${i === active ? "bg-white" : ""}`}
                >
                  <span>
                    <span className="block font-medium">{displayName(h.name)}</span>
                    {h.nationality && <span className="block text-sm text-black">{h.nationality}</span>}
                  </span>
                  <span className="flex flex-wrap justify-end gap-1.5">
                    {h.handicaps.map((x, k) => (
                      <span key={k} className="rounded-full border border-black px-2.5 py-0.5 text-sm text-black">
                        {flag(x.countryCode)} {x.committee}
                        {CATEGORY_LABEL[x.category] ? ` ${CATEGORY_LABEL[x.category]}` : ""}{" "}
                        <b className="text-black">{x.status ? x.status : x.value === null ? "🔒" : formatHandicap(x.value)}</b>
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {locked && hits && hits.length > 0 && (
            <p className="border-t border-black bg-white px-5 py-3 text-sm text-black">
              🔒 <a href="/register" className="font-semibold text-black underline">Sign up free</a> or <a href="/login" className="font-semibold text-black underline">log in</a> to see the handicaps.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
