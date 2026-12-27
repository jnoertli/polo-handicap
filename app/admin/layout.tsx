/** Admin-Bereich: reine Arbeitsoberfläche, daher ohne Versalien-Überschriften (siehe globals.css). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div data-admin>{children}</div>;
}
