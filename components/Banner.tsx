/**
 * Gestaltungselement laut CI-Manual: schwarzer Hintergrund mit Abrisskante (unten) als Textunterlage.
 * Das Standing-Rock-Logo steht nie darauf (nur auf Weiss), der Block trägt nur Überschrift/Text in Weiss und Orange.
 */
const EDGE = "0% 0%,100% 0%,100% 94%,97% 98%,94% 93%,91% 99%,87% 94%,84% 100%,80% 95%,76% 99%,73% 93%,69% 98%,65% 94%,62% 100%,58% 95%,54% 99%,50% 93%,47% 98%,43% 94%,39% 100%,35% 95%,32% 99%,28% 93%,24% 98%,20% 94%,17% 100%,13% 95%,9% 99%,5% 93%,2% 98%,0% 94%";
export default function Banner({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-black px-5 pb-10 pt-6 text-white sm:px-8 ${className}`} style={{ clipPath: `polygon(${EDGE})` }}>
      {children}
    </div>
  );
}
