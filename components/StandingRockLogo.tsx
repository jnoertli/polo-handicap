import Image from "next/image";

/**
 * Offizielles Standing-Rock-Logo (positiv, 2-farbig, mit „POLO TEAM“) aus dem Corporate Design Manual, unverändert als Vektordatei.
 * Nur auf Weiss verwenden; um das Logo bleibt ein Schutzraum von mindestens der halben Logohöhe frei (Mindestbreite 20 mm).
 */
export default function StandingRockLogo({ className = "" }: { className?: string }) {
  return (
    <a href="https://standing-rock.com" target="_blank" rel="noopener noreferrer" aria-label="Standing Rock" className={`inline-block ${className}`}>
      <Image src="/standing-rock-logo.svg" alt="Standing Rock – Polo Team" width={263} height={198} unoptimized className="h-auto w-44 sm:w-52" priority />
    </a>
  );
}
