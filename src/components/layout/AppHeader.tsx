"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandLogo } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "@/components/auth/UserMenu";
import { useAnalysis } from "@/context/AnalysisContext";

interface NavItem {
  label: string;
  href: string;
  match: (pathname: string) => boolean;
}

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { startNewAnalysis, activeProjectId } = useAnalysis();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const base = activeProjectId ? `/projects/${activeProjectId}` : "";

  const navItems: NavItem[] = [
    {
      label: "Projects",
      href: "/projects",
      match: (p) => p === "/projects",
    },
    {
      label: "New Analysis",
      href: "/",
      match: (p) => p === "/",
    },
    {
      label: "Current Analysis",
      href: activeProjectId ? `${base}/analysis` : "/analysis",
      match: (p) => p === "/analysis" || /^\/projects\/[^/]+\/analysis/.test(p),
    },
    {
      label: "Draft Brief",
      href: activeProjectId ? `${base}/brief` : "/brief",
      match: (p) => p === "/brief" || /^\/projects\/[^/]+\/brief/.test(p),
    },
    {
      label: "Deliverables",
      href: activeProjectId ? `${base}/deliverables` : "/deliverables",
      match: (p) =>
        p === "/deliverables" || /^\/projects\/[^/]+\/deliverables/.test(p),
    },
    {
      label: "Client Questions",
      href: activeProjectId ? `${base}/questions` : "/questions",
      match: (p) => p === "/questions" || /^\/projects\/[^/]+\/questions/.test(p),
    },
  ];

  function handleNewAnalysisClick() {
    startNewAnalysis();
    setMobileOpen(false);
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-b border-light-outline-variant dark:border-dark-outline-variant">
      <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <BrandLogo />
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface leading-tight">
              Scoopy Clear
            </span>
            <span className="hidden sm:inline font-body text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Know what is agreed before you build.
            </span>
          </div>
        </Link>

        {/* Compact Desktop Navigation */}
        <nav aria-label="Workspace navigation" className="hidden xl:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = item.match(pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={
                  isActive
                    ? "px-3 py-1.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-lg"
                    : "px-3 py-1.5 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface font-label text-label-lg transition-colors duration-state-change"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Global Actions */}
        <div className="flex items-center gap-gutter-sm shrink-0">
          <ThemeToggle />
          <UserMenu />
          <button
            type="button"
            onClick={handleNewAnalysisClick}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 transition-opacity duration-state-change cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">New Analysis</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="xl:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {mobileOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Navigation */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest px-gutter-md py-3">
          <nav aria-label="Mobile workspace navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = item.match(pathname);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "px-3 py-2 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-lg"
                      : "px-3 py-2 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low font-label text-label-lg"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleNewAnalysisClick}
              className="mt-2 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span>New Analysis</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
