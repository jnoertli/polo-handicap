export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-brand font-extrabold tracking-tight ${className}`}>
      Handic<span className="text-brand">APP</span>
    </span>
  );
}
