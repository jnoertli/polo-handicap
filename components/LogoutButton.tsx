"use client";

export default function LogoutButton() {
  return (
    <button
      onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/"; }}
      className="text-black hover:text-brand"
    >
      Log out
    </button>
  );
}
