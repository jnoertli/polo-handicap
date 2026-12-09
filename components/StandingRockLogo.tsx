import Image from "next/image";

/** Standing-Rock-Logo als Live-Text: STANDING ROCK in zwei Zeilen mit der Federn-Bildmarke rechts neben ROCK. */
export default function StandingRockLogo({ className = "" }: { className?: string }) {
  return (
    <a
      href="https://standing-rock.com"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Standing Rock"
      className={`inline-block text-center font-brand font-bold uppercase leading-[1.1] text-slate-950 ${className}`}
    >
      <span className="block">Standing</span>
      <span className="relative inline-block">
        Rock
        <Image src="/feathers.png" alt="" width={215} height={492} className="absolute h-auto" style={{ width: "0.72em", left: "calc(100% + 0.18em)", top: "0.06em" }} />
      </span>
    </a>
  );
}
