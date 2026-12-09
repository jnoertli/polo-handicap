import Image from "next/image";

/**
 * Logo-Lockup „HandicAPP by Standing Rock“ nach dem CI-Vorbild, als Live-Text:
 * schwarzes abgerundetes Quadrat, HandicAPP (APP orange), „by“, STANDING ROCK mit der Federn-Bildmarke.
 * Schriften: Quicksand (Ersatz für Buenos Aires) und Roboto Slab (Ersatz für Adelle).
 * Alle Größen skalieren mit der Breite des Kastens (cqw).
 */
export default function BrandLockup({ className = "" }: { className?: string }) {
  const sans = { fontFamily: '"Buenos Aires", "Quicksand", system-ui, sans-serif' };
  const slab = { fontFamily: '"Adelle", "Roboto Slab", Rockwell, Georgia, serif' };
  return (
    <div
      role="img"
      aria-label="HandicAPP by Standing Rock"
      className={`@container relative aspect-square overflow-hidden rounded-[13%] bg-black text-white ${className}`}
      style={{ containerType: "inline-size" }}
    >
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <p className="font-bold leading-none tracking-tight" style={{ ...sans, fontSize: "16.5cqw" }}>
          Handic<span className="text-[#ff5800]">APP</span>
        </p>
        <p className="font-bold leading-none" style={{ ...sans, fontSize: "9cqw", marginTop: "9cqw" }}>by</p>
        <div className="relative text-center font-bold uppercase leading-[1.12]" style={{ ...slab, fontSize: "9.5cqw", marginTop: "8cqw" }}>
          <p>Standing</p>
          <p className="relative inline-block">
            Rock
            <Image
              src="/feathers.png"
              alt=""
              width={215}
              height={492}
              className="absolute h-auto"
              style={{ width: "6.8cqw", left: "calc(100% + 1.8cqw)", top: "0.6cqw" }}
            />
          </p>
        </div>
      </div>
    </div>
  );
}
