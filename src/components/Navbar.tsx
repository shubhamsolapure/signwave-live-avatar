import { useEffect, useState } from "react";
import { Moon, Sun, BookOpen, Sparkles, Award, ExternalLink, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  onNavigateSection?: (sectionId: string) => void;
  practicedCount?: number;
}

export default function Navbar({ onNavigateSection, practicedCount = 0 }: NavbarProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    // Check initial preference from localStorage or system
    const saved = localStorage.getItem("signwave_theme") as "light" | "dark" | null;
    if (saved) {
      setTheme(saved);
      if (saved === "dark") document.documentElement.classList.add("dark");
      else document.documentElement.classList.remove("dark");
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("signwave_theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    onNavigateSection?.(id);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 transition-colors">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <a href="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-foreground hover:opacity-90 transition-opacity">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-xl text-primary-foreground shadow-sm">
              🤟
            </span>
            <span className="flex items-baseline gap-1.5">
              <span>SignWave</span>
              <span className="hidden sm:inline-block whitespace-nowrap rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-sans font-semibold tracking-wider uppercase text-primary">
                Live Avatar
              </span>
            </span>
          </a>
        </div>

        <nav className="hidden md:flex items-center gap-1 whitespace-nowrap text-sm font-medium" aria-label="Quick navigation">
          <button
            onClick={() => scrollTo("workspace-section")}
            className="rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            Translate
          </button>
          <button
            onClick={() => scrollTo("phrases-section")}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            <BookOpen className="h-4 w-4" />
            Phrases
          </button>
          <button
            onClick={() => scrollTo("dictionary-section")}
            className="rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            Dictionary
          </button>
          <button
            onClick={() => scrollTo("quiz-section")}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            <Sparkles className="h-4 w-4 text-primary" />
            Quiz
          </button>
          <button
            onClick={() => scrollTo("grammar-section")}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          >
            <HelpCircle className="h-4 w-4" />
            ISL Guide
          </button>
        </nav>

        <div className="flex items-center gap-2">
          {practicedCount > 0 && (
            <button
              onClick={() => scrollTo("tracker-section")}
              className="hidden sm:flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
              title="Signs practiced in this session"
            >
              <Award className="h-3.5 w-3.5" />
              <span>{practicedCount} practiced</span>
            </button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            className="rounded-xl h-9 w-9 text-muted-foreground hover:text-foreground"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>

          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex rounded-xl gap-1.5 text-xs font-semibold h-9">
            <a href="https://divyangjan.depwd.gov.in/islrtc/" target="_blank" rel="noreferrer">
              <span>ISLRTC</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
          </Button>
        </div>
      </div>
    </header>
  );
}
