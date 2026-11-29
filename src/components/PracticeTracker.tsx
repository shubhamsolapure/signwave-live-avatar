import { useState, useEffect } from "react";
import { CheckCircle2, Flame, Award, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PracticeTrackerProps {
  currentWord?: string | null;
  onMarkPracticed?: (word: string) => void;
}

export default function PracticeTracker({ currentWord, onMarkPracticed }: PracticeTrackerProps) {
  const [practicedSigns, setPracticedSigns] = useState<string[]>([]);
  const [streak, setStreak] = useState(1);
  const [justMarked, setJustMarked] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("signwave_practiced_signs");
      if (saved) {
        setPracticedSigns(JSON.parse(saved));
      }
      const savedStreak = localStorage.getItem("signwave_practice_streak");
      if (savedStreak) {
        setStreak(parseInt(savedStreak, 10) || 1);
      }
    } catch {
      // localStorage may fail in private mode
    }
  }, []);

  const handleMarkCurrent = () => {
    if (!currentWord) return;
    const wordClean = currentWord.trim();
    if (!wordClean) return;

    if (!practicedSigns.includes(wordClean)) {
      const updated = [...practicedSigns, wordClean];
      setPracticedSigns(updated);
      try {
        localStorage.setItem("signwave_practiced_signs", JSON.stringify(updated));
      } catch {}
      onMarkPracticed?.(wordClean);
    }

    setJustMarked(true);
    setTimeout(() => setJustMarked(false), 2000);
  };

  const handleReset = () => {
    if (window.confirm("Reset your practice progress for this session?")) {
      setPracticedSigns([]);
      try {
        localStorage.removeItem("signwave_practiced_signs");
      } catch {}
    }
  };

  const isCurrentPracticed = currentWord && practicedSigns.includes(currentWord.trim());

  return (
    <section id="tracker-section" className="rounded-3xl border bg-card p-6 shadow-sm space-y-5 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <h2 className="font-display text-xl font-bold text-foreground">Learning Progress Tracker</h2>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track signs you have practiced and build your Indian Sign Language vocabulary.
          </p>
        </div>

        {practicedSigns.length > 0 && (
          <Button variant="ghost" size="sm" onClick={handleReset} className="h-8 text-xs text-muted-foreground hover:text-destructive gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Progress
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border bg-muted/40 p-4 text-center">
          <p className="text-2xl font-bold font-display text-primary">{practicedSigns.length}</p>
          <p className="text-xs font-medium text-muted-foreground mt-1">Signs Mastered</p>
        </div>

        <div className="rounded-2xl border bg-muted/40 p-4 text-center">
          <div className="flex items-center justify-center gap-1">
            <Flame className="h-5 w-5 text-amber-500 fill-amber-500" />
            <span className="text-2xl font-bold font-display text-foreground">{streak}</span>
          </div>
          <p className="text-xs font-medium text-muted-foreground mt-1">Day Streak</p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl border bg-muted/40 p-4 text-center">
          <p className="text-2xl font-bold font-display text-foreground">
            {Math.min(100, Math.round((practicedSigns.length / 30) * 100))}%
          </p>
          <p className="text-xs font-medium text-muted-foreground mt-1">Foundational Goal</p>
        </div>
      </div>

      {currentWord && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Current Active Sign</p>
            <p className="text-base font-bold text-foreground">{currentWord}</p>
          </div>

          <Button
            size="sm"
            onClick={handleMarkCurrent}
            disabled={isCurrentPracticed}
            className={`rounded-xl gap-2 font-semibold transition-all ${
              isCurrentPracticed ? "bg-success/20 text-success border border-success/30 hover:bg-success/20 cursor-default" : "btn-primary"
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {isCurrentPracticed ? "Practiced & Saved ✓" : justMarked ? "Marked Done!" : "Mark as Practiced"}
          </Button>
        </div>
      )}

      {practicedSigns.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recently Practiced</p>
          <div className="flex flex-wrap gap-1.5">
            {practicedSigns.slice(-15).reverse().map((sign) => (
              <span key={sign} className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1 text-xs font-medium text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {sign}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
