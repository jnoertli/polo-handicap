"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { geoCentroid, geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Topology } from "topojson-specification";
import { COUNTRY_GEO } from "@/lib/countries";

export type GlobeMarker = { code: string; flag: string; label: string; value: string };

// Corporate Design Standing Rock: Schwarz, Weiß und Orange #ff5800.
const OCEAN = "#0d0d0d";
const LAND = "#4a1d06";
const LAND_ACTIVE = "#ff5800";
const BORDER = "#0d0d0d";

type Pos = { m: GlobeMarker; x: number; y: number; visible: boolean };

export default function Globe({ markers }: { markers: GlobeMarker[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);
  const [world, setWorld] = useState<FeatureCollection<Geometry, { name?: string }> | null>(null);
  const [positions, setPositions] = useState<Pos[]>([]);
  const rotation = useRef<[number, number]>([0, -15]);
  const dragging = useRef<{ x: number; y: number; r: [number, number] } | null>(null);

  const placed = useMemo(
    () => markers.filter((m) => COUNTRY_GEO[m.code.toUpperCase()]),
    [markers],
  );
  const activeIds = useMemo(
    () => new Set(placed.map((m) => COUNTRY_GEO[m.code.toUpperCase()].id)),
    [placed],
  );

  useEffect(() => {
    let alive = true;
    fetch("/world-110m.json")
      .then((r) => r.json())
      .then((t: Topology) => {
        if (!alive) return;
        const fc = feature(t, t.objects.countries) as unknown as FeatureCollection<Geometry, { name?: string }>;
        setWorld(fc);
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

  // Startposition: Mitte der Marker, damit sie sichtbar sind.
  useEffect(() => {
    if (!placed.length) return;
    const c = geoCentroid({
      type: "MultiPoint",
      coordinates: placed.map((m) => [COUNTRY_GEO[m.code.toUpperCase()].lon, COUNTRY_GEO[m.code.toUpperCase()].lat]),
    });
    rotation.current = [-c[0], Math.max(-35, Math.min(35, -c[1]))];
  }, [placed]);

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
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();

    function draw(now: number) {
      const dt = now - last;
      last = now;
      if (!reduce && !dragging.current) rotation.current = [rotation.current[0] + dt * 0.006, rotation.current[1]];
      projection.rotate([rotation.current[0], rotation.current[1]]);
      const g = ctx as CanvasRenderingContext2D;
      g.clearRect(0, 0, size, size);

      // Kugel
      g.beginPath(); path({ type: "Sphere" }); g.fillStyle = OCEAN; g.fill();
      g.beginPath(); path(grat); g.strokeStyle = "rgba(255,255,255,0.06)"; g.lineWidth = 0.5; g.stroke();

      // Länder
      for (const f of world!.features) {
        g.beginPath(); path(f as Feature);
        g.fillStyle = activeIds.has(String(f.id)) ? LAND_ACTIVE : LAND;
        g.fill();
        g.strokeStyle = BORDER; g.lineWidth = 0.6; g.stroke();
      }

      // Rand und leichter Glanz
      g.beginPath(); path({ type: "Sphere" }); g.strokeStyle = "rgba(255,88,0,0.7)"; g.lineWidth = 1.5; g.stroke();
      const shade = g.createRadialGradient(size * 0.38, size * 0.32, radius * 0.1, size / 2, size / 2, radius);
      shade.addColorStop(0, "rgba(255,255,255,0.10)"); shade.addColorStop(1, "rgba(0,0,0,0.35)");
      g.beginPath(); path({ type: "Sphere" }); g.fillStyle = shade; g.fill();

      // Markerpositionen
      const center: [number, number] = [-rotation.current[0], -rotation.current[1]];
      setPositions(
        placed.map((m) => {
          const geo = COUNTRY_GEO[m.code.toUpperCase()];
          const p = projection([geo.lon, geo.lat]) ?? [0, 0];
          return { m, x: p[0], y: p[1], visible: geoDistance(center, [geo.lon, geo.lat]) < Math.PI / 2 - 0.12 };
        }),
      );
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size, world, placed, activeIds]);

  function down(e: React.PointerEvent) {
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
        className="relative mx-auto touch-pan-y select-none rounded-full shadow-[0_0_60px_rgba(255,88,0,0.25)]"
        style={{ width: size || "100%", height: size || undefined, aspectRatio: "1 / 1" }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        role="img"
        aria-label={`Globe with handicaps: ${placed.map((m) => `${m.label} ${m.value}`).join(", ")}`}
      >
        <canvas ref={canvas} style={{ width: size, height: size }} className="block rounded-full" />
        {positions.filter((p) => p.visible).map((p) => (
          <div
            key={p.m.code + p.m.label}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl border-2 border-brand bg-white px-2.5 py-1 text-center shadow-md"
            style={{ left: p.x, top: p.y }}
          >
            <div className="whitespace-nowrap text-xs font-semibold text-slate-600">{p.m.flag} {p.m.label}</div>
            <div className="text-xl font-extrabold leading-none text-brand">{p.m.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
