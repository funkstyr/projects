import { createFileRoute } from "@tanstack/react-router";

import { CrashProbe } from "@projects/game-shell/error-screen";
import { ProjectsGrid } from "@projects/game-shell/projects-grid";
import { useDocumentTitle } from "@projects/game-shell/use-document-title";

const SITE_LINKS = [
  { href: "https://funkstyr.me/resume", label: "Resume" },
  { href: "https://funkstyr.me/blog", label: "Blog" },
] as const;

const FOOTER_LINK_CLASS =
  "hover:text-foreground focus-visible:outline-ring inline-block rounded-sm py-1 underline-offset-4 pointer-coarse:py-3 transition-colors hover:underline focus-visible:outline-2";

export const Route = createFileRoute("/")({
  component: RouteComponent,
});

function RouteComponent() {
  useDocumentTitle("Projects");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 sm:pt-8">
      <header className="mb-6 sm:mb-8">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Projects</h1>

        <p className="text-muted-foreground mt-1 text-sm">
          Small games and tools that run entirely in your browser.
        </p>
      </header>

      <CrashProbe />

      <ProjectsGrid showWatchMode={import.meta.env.DEV} />

      <footer className="text-muted-foreground mt-12 flex flex-col gap-3 border-t pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <a href="https://funkstyr.me/" className={FOOTER_LINK_CLASS}>
          &larr; Back to funkstyr.me
        </a>

        <nav aria-label="Elsewhere" className="flex gap-x-4">
          {SITE_LINKS.map(({ href, label }) => (
            <a key={href} href={href} className={FOOTER_LINK_CLASS}>
              {label}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
