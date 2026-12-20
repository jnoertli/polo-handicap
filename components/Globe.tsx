"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { geoCentroid, geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import { COUNTRY_GEO } from "@/lib/countries";

export type GlobeMarker = {
  /** Optionale Kennung, wird bei Klick an onSelect zurückgegeben. */
  id?: string | number;
  code: string;
  flag: string;
  label: string;
  /** Handicap-Wert. Ohne Wert wird ein kleiner Marker gezeichnet (Verzeichnis). */
  value?: string;
  /** Aus Platzgründen werden Marker mit niedrigerem Rang bei Überlappung ausgeblendet. */
  rank?: number;
};

// Corporate Design Standing Rock: Schwarz, Weiß und Orange #ff5800.
// Meer wie auf dem Google-Maps-Globus: tiefes Blau, Flachwasser (helles Türkis) entlang der Küsten, weicher Glanz, Lufthülle am Rand.
const OCEAN_DEEP = "#123f7e";
const OCEAN = "#1d5ca3";
const OCEAN_EDGE = "#5aa5de";
const SHALLOW = "110,200,235";
// Drei Orange-Stufen: Kontinente (dunkel), Federn (mittel), Länder mit Handicap (knallig).
const LAND = "#ecdfc6"; // helles Sand: der Globus soll nicht zu dunkel wirken
const LAND_ACTIVE = "#ff5800";
const FEATHER_SIZE = 0.17; // Anteil der Kugelhöhe
const FEATHER_COLOR = LAND_ACTIVE; // volles Orange wie die hervorgehobenen Kontinente
const BORDER = "#b9a27a";

export default function Globe({
  markers,
  center,
  label,
  onSelect,
}: {
  markers: GlobeMarker[];
  /** Macht die Marker klickbar. */
  onSelect?: (m: GlobeMarker) => void;
  /** Startposition [Längengrad, Breitengrad]; ohne Angabe: Mitte der Marker. */
  center?: [number, number];
  label?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const markerEls = useRef<(HTMLDivElement | null)[]>([]);
  const [size, setSize] = useState(0);
  const [world, setWorld] = useState<FeatureCollection<Geometry> | null>(null);
  const rotation = useRef<[number, number]>([0, -15]);
  const dragging = useRef<{ x: number; y: number; r: [number, number] } | null>(null);

  const placed = useMemo(
    () => markers.filter((m) => COUNTRY_GEO[m.code.toUpperCase()]).map((m, i) => ({ m, i, geo: COUNTRY_GEO[m.code.toUpperCase()] })),
    [markers],
  );
  const activeIds = useMemo(() => new Set(placed.map((p) => p.geo.id)), [placed]);

  useEffect(() => {
    let alive = true;
    fetch("/world-110m.json")
      .then((r) => r.json())
      .then((t: Topology) => {
        if (alive) setWorld(feature(t, t.objects.countries) as unknown as FeatureCollection<Geometry>);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setSize(Math.min(520, Math.floor(e.contentRect.width))));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (center) { rotation.current = [-center[0], -center[1]]; return; }
    if (!placed.length) return;
    const c = geoCentroid({ type: "MultiPoint", coordinates: placed.map((p) => [p.geo.lon, p.geo.lat]) });
    rotation.current = [-c[0], Math.max(-35, Math.min(35, -c[1]))];
  }, [placed, center]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !size || !world) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = size * dpr;
    cv.height = size * dpr;
    ctx.scale(dpr, dpr);

    const radius = size / 2 - 4;
    const projection = geoOrthographic().translate([size / 2, size / 2]).scale(radius).clipAngle(90);
    const path = geoPath(projection, ctx);
    const grat = geoGraticule10();
    // Wasserzeichen (Traumfänger) wird auf der Leinwand gezeichnet: über Ozean und Kontinenten, unter den Ländern mit Handicap.
    const mark = new window.Image();
    mark.src = "/feathers.png";
    // Bildmarke einmal in volles Orange einfärben (Form aus dem PNG, Farbe #ff5800).
    let tinted: HTMLCanvasElement | null = null;
    function tint() {
      const c = document.createElement("canvas");
      c.width = mark.naturalWidth; c.height = mark.naturalHeight;
      const t = c.getContext("2d");
      if (!t) return mark as unknown as CanvasImageSource;
      t.drawImage(mark, 0, 0);
      t.globalCompositeOperation = "source-in";
      t.fillStyle = FEATHER_COLOR; t.fillRect(0, 0, c.width, c.height);
      tinted = c;
      return c;
    }
    const boundsPath = geoPath(projection);
    const byId = new Map(world.features.map((f) => [String(f.id), f]));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Wichtigste zuerst: bei Überlappung gewinnt der kleinere Rang.
    const order = [...placed].sort((a, b) => (a.m.rank ?? 99) - (b.m.rank ?? 99) || a.i - b.i);
    let raf = 0;
    let last = performance.now();

    function draw(now: number) {
      const dt = now - last;
      last = now;
      if (!reduce && !dragging.current) rotation.current = [rotation.current[0] + dt * 0.006, rotation.current[1]];
      projection.rotate([rotation.current[0], rotation.current[1]]);
      const g = ctx as CanvasRenderingContext2D;
      g.clearRect(0, 0, size, size);

      const sea = g.createRadialGradient(size * 0.45, size * 0.42, radius * 0.15, size / 2, size / 2, radius);
      sea.addColorStop(0, OCEAN); sea.addColorStop(0.45, OCEAN_DEEP); sea.addColorStop(0.8, OCEAN); sea.addColorStop(1, OCEAN_EDGE);
      g.beginPath(); path({ type: "Sphere" }); g.fillStyle = sea; g.fill();
      g.beginPath(); path(grat); g.strokeStyle = "rgba(255,255,255,0.08)"; g.lineWidth = 0.5; g.stroke();

      // Flachwasser: breite, weiche Küstenstreifen (mehrere Durchgänge), nur innerhalb der Kugel.
      g.save();
      g.beginPath(); path({ type: "Sphere" }); g.clip();
      g.beginPath(); for (const f of world!.features) path(f as Feature);
      g.lineJoin = "round";
      for (const [w, a] of [[14, 0.07], [9, 0.1], [5, 0.14], [2.5, 0.2]] as const) { g.lineWidth = w; g.strokeStyle = `rgba(${SHALLOW},${a})`; g.stroke(); }
      // Glanz der Sonne auf dem Wasser (Land wird danach darübergemalt).
      const spec = g.createRadialGradient(size * 0.36, size * 0.3, 0, size * 0.36, size * 0.3, radius * 0.75);
      spec.addColorStop(0, "rgba(255,255,255,0.28)"); spec.addColorStop(0.5, "rgba(190,225,255,0.09)"); spec.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = spec; g.fillRect(0, 0, size, size);
      g.restore();

      const active = world!.features.filter((f) => activeIds.has(String(f.id)));
      const draws = (fs: typeof active, fill: string) => {
        for (const f of fs) {
          g.beginPath(); path(f as Feature);
          g.fillStyle = fill; g.fill();
          g.strokeStyle = BORDER; g.lineWidth = 0.6; g.stroke();
        }
      };
      draws(world!.features.filter((f) => !activeIds.has(String(f.id))), LAND);
      if (mark.complete && mark.naturalWidth) {
        const mh = size * FEATHER_SIZE, mw = (mh * mark.naturalWidth) / mark.naturalHeight;
        g.drawImage(tinted ?? tint(), size / 2 - mw / 2, size / 2 - mh / 2, mw, mh);
      }
      draws(active, LAND_ACTIVE);

      // Lufthülle: schmaler blauer Schimmer außen um die Kugel.
      const halo = g.createRadialGradient(size / 2, size / 2, radius, size / 2, size / 2, size / 2);
      halo.addColorStop(0, "rgba(130,195,255,0.45)"); halo.addColorStop(1, "rgba(130,195,255,0)");
      g.fillStyle = halo; g.fillRect(0, 0, size, size);
      g.beginPath(); path({ type: "Sphere" }); g.strokeStyle = "rgba(255,88,0,0.7)"; g.lineWidth = 1.5; g.stroke();
      const shade = g.createRadialGradient(size * 0.38, size * 0.32, radius * 0.1, size / 2, size / 2, radius);
      shade.addColorStop(0, "rgba(255,255,255,0.10)"); shade.addColorStop(1, "rgba(0,0,0,0.12)");
      g.beginPath(); path({ type: "Sphere" }); g.fillStyle = shade; g.fill();

      // Marker direkt im DOM positionieren (kein React-Rendering pro Bild).
      const mid: [number, number] = [-rotation.current[0], -rotation.current[1]];
      const taken: { x: number; y: number; w: number; h: number }[] = [];
      const links: { pt: [number, number]; r: { x: number; y: number; w: number; h: number } }[] = [];
      for (const p of order) {
        const el = markerEls.current[p.i];
        if (!el) continue;
        const pt = projection([p.geo.lon, p.geo.lat]);
        const front = pt && geoDistance(mid, [p.geo.lon, p.geo.lat]) < Math.PI / 2 - 0.12;
        let show = !!front;
        if (show && pt) {
          const big = p.m.value !== undefined;
          let w = el.offsetWidth || (big ? 70 : 12 + (p.m.label.length + 3) * 6.5);
          let h = el.offsetHeight || (big ? 48 : 20);
          let r = { x: pt[0] - w / 2, y: pt[1] - h, w, h };
          let side = false;
          const overlaps = (c: { x: number; y: number }) => taken.some((t) => c.x < t.x + t.w + 2 && c.x + w + 2 > t.x && c.y < t.y + t.h + 2 && c.y + h + 2 > t.y);
          if (big) {
            // Blase neben das Land setzen, damit dessen Umriss frei bleibt: rechts, links, oben, unten.
            const feat = byId.get(p.geo.id);
            const bb = feat ? boundsPath.bounds(feat as Feature) : null;
            const ok = bb && [bb[0][0], bb[0][1], bb[1][0], bb[1][1]].every(Number.isFinite);
            const [x0, y0] = ok ? bb![0] : [pt[0] - 4, pt[1] - 4];
            const [x1, y1] = ok ? bb![1] : [pt[0] + 4, pt[1] + 4];
            const gap = 12, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
            const cands = [
              { x: x1 + gap, y: cy - h / 2 }, { x: x0 - gap - w, y: cy - h / 2 },
              { x: cx - w / 2, y: y0 - gap - h }, { x: cx - w / 2, y: y1 + gap },
            ];
            const lim = radius - 3;
            const inside = (c: { x: number; y: number }) =>
              [[c.x, c.y], [c.x + w, c.y], [c.x, c.y + h], [c.x + w, c.y + h]].every(([x, y]) => Math.hypot(x - size / 2, y - size / 2) <= lim);
            const pick = cands.find((c) => inside(c) && !overlaps(c));
            if (pick) { r = { ...pick, w, h }; side = true; links.push({ pt, r }); }
          }
          if (taken.some((t) => r.x < t.x + t.w + 2 && r.x + r.w + 2 > t.x && r.y < t.y + t.h + 2 && r.y + r.h + 2 > t.y)) { show = false; if (side) links.pop(); }
          else taken.push(r);
          el.style.transform = side ? `translate(${r.x}px, ${r.y}px)` : `translate(${pt[0]}px, ${pt[1]}px) translate(-50%, -100%)`;
        }
        el.style.visibility = show ? "visible" : "hidden";
      }
      // Verbindungslinie vom Land zur Blase.
      g.lineWidth = 1.5; g.strokeStyle = "#0f2a47"; g.fillStyle = "#0f2a47";
      for (const l of links) {
        const ex = Math.max(l.r.x, Math.min(l.pt[0], l.r.x + l.r.w)), ey = Math.max(l.r.y, Math.min(l.pt[1], l.r.y + l.r.h));
        g.beginPath(); g.moveTo(l.pt[0], l.pt[1]); g.lineTo(ex, ey); g.stroke();
        g.beginPath(); g.arc(l.pt[0], l.pt[1], 2.5, 0, Math.PI * 2); g.fill();
      }
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size, world, placed, activeIds]);

  function down(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest("[data-marker]")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragging.current = { x: e.clientX, y: e.clientY, r: [...rotation.current] as [number, number] };
  }
  function move(e: React.PointerEvent) {
    const d = dragging.current;
    if (!d) return;
    const k = 0.4;
    rotation.current = [d.r[0] + (e.clientX - d.x) * k, Math.max(-80, Math.min(80, d.r[1] - (e.clientY - d.y) * k))];
  }
  function up() { dragging.current = null; }

  return (
    <div ref={wrap} className="mx-auto w-full max-w-[520px]">
      <div
        className="relative mx-auto touch-pan-y select-none rounded-full shadow-[0_0_60px_rgba(255,88,0,0.25)] ring-[3px] ring-brand"
        style={{ width: size || "100%", height: size || undefined, aspectRatio: "1 / 1" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        role="img"
        aria-label={label ?? `Globe with handicaps: ${placed.map((p) => `${p.m.label} ${p.m.value ?? ""}`).join(", ")}`}
      >
        <canvas ref={canvas} style={{ width: size, height: size }} className="block rounded-full" />
        <div className="pointer-events-none absolute inset-0">
          {placed.map((p) =>
            p.m.value !== undefined ? (
              <div
                key={p.i}
                ref={(el) => { markerEls.current[p.i] = el; }}
                {...(onSelect ? {
                  "data-marker": true, role: "button", tabIndex: 0,
                  onClick: () => onSelect(p.m),
                  onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.m); } },
                } : {})}
                className={`absolute left-0 top-0 invisible rounded-xl border-2 border-brand bg-white px-2.5 py-1 text-center shadow-md${onSelect ? " pointer-events-auto cursor-pointer" : ""}`}
              >
                <div className="whitespace-nowrap text-xs font-semibold text-slate-600">{p.m.flag} {p.m.label}</div>
                <div className="text-xl font-extrabold leading-none text-brand">{p.m.value}</div>
              </div>
            ) : (
              <div
                key={p.i}
                ref={(el) => { markerEls.current[p.i] = el; }}
                {...(onSelect ? {
                  "data-marker": true, role: "button", tabIndex: 0,
                  onClick: () => onSelect(p.m),
                  onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.m); } },
                } : {})}
                aria-label={onSelect ? p.m.label : undefined}
                className={`absolute left-0 top-0 invisible whitespace-nowrap rounded-full border border-brand bg-white px-1.5 py-0.5 text-[10px] font-bold leading-none text-slate-800 shadow${onSelect ? " pointer-events-auto cursor-pointer hover:bg-brand hover:text-white" : ""}`}
              >
                {p.m.flag} {p.m.label}
              </div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
