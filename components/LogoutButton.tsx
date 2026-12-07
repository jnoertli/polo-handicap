"use client";

export default function LogoutButton() {
  return (
    <button
      onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}
      className="text-slate-700 hover:text-brand-dark"
    >
      Log out
    </button>
  );
}
