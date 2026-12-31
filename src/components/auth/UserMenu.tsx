"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useAnalysis } from "@/context/AnalysisContext";

export function UserMenu() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { detachProject } = useAnalysis();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!user) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change font-label text-label-lg shrink-0"
      >
        <span>Sign in</span>
      </Link>
    );
  }

  const initials = (user.fullName || user.email || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  async function handleSignOut() {
    setOpen(false);
    await signOut();
    detachProject();
    router.push("/");
    router.refresh();
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Account menu"
        aria-expanded={open}
        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer"
      >
        {initials || "U"}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-60 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shadow-md py-1 z-40">
          <div className="px-3 py-2 border-b border-light-outline-variant dark:border-dark-outline-variant">
            {user.fullName && (
              <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                {user.fullName}
              </p>
            )}
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {user.email}
            </p>
          </div>
          <Link
            href="/projects"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              folder
            </span>
            <span>My Projects</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2 px-3 py-2 font-body text-body-sm text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
