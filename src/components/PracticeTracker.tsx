import { useEffect, useState } from "react";
import { CheckCircle2, Flame, Award, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getLocalDateKey,
  getUpdatedPracticeStreak,
  isPracticeStreakActive,
} from "@/lib/practice-progress";

interface PracticeTrackerProps {
  currentWord?: string | null;
  onMarkPracticed?: (word: string) => void;
  onReset?: () => void;
}

interface DailyPractice {
  date: string;
  words: string[];
}

function readStringArray(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((value): value is string => typeof value === "string"))]
      : [];
  } catch {
    return [];
  }
}

function readDailyPractice(today: string): DailyPractice {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem("signwave_practiced_today") ?? "null");
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      "date" in parsed &&
      parsed.date === today &&
      "words" in parsed &&
      Array.isArray(parsed.words)
    ) {
      return {
        date: today,
        words: [...new Set(parsed.words.filter((value): value is string => typeof value === "string"))],
      };
    }
  } catch {
    // A damaged or unavailable localStorage entry should never break the tracker.
  }
  return { date: today, words: [] };
}

export default function PracticeTracker({ currentWord, onMarkPracticed, onReset }: PracticeTrackerProps) {
  const [practicedSigns, setPracticedSigns] = useState<string[]>([]);
  const [todayPractice, setTodayPractice] = useState<DailyPractice>(() => ({
    date: getLocalDateKey(),
    words: [],
  }));
  const [lastPracticeDay, setLastPracticeDay] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [justMarked, setJustMarked] = useState(false);

  useEffect(() => {
    try {
      const today = getLocalDateKey();
      const savedDay = localStorage.getItem("signwave_practice_last_day");
      const validSavedDay = savedDay && /^\\d{4}-\\d{2}-\\d{2}$/.test(savedDay) ? savedDay : null;
      const savedStreak = Number(localStorage.getItem("signwave_practice_streak") ?? 0);

      setPracticedSigns(readStringArray("signwave_practiced_signs"));
      setLastPracticeDay(validSavedDay);
      setStreak(
        isPracticeStreakActive(validSavedDay, today) && Number.isFinite(savedStreak)
          ? Math.max(1, savedStreak)
          : 0,
      );
      setTodayPractice(readDailyPractice(today));
    } catch {
      // localStorage may be unavailable in private browsing or restricted contexts.
    }
  }, []);

  const todayKey = getLocalDateKey();
  const cleanCurrentWord = currentWord?.trim() ?? "";
  const isCurrentPracticedToday =
    Boolean(cleanCurrentWord) &&
    todayPractice.date === todayKey &&
    todayPractice.words.includes(cleanCurrentWord);

  const handleMarkCurrent = () => {
    if (!cleanCurrentWord || isCurrentPracticedToday) return;

    const today = getLocalDateKey();
    const currentDaily =
      todayPractice.date === today ? todayPractice : { date: today, words: [] };
    const updatedDaily = {
      date: today,
      words: [...currentDaily.words, cleanCurrentWord],
    };
    setTodayPractice(updatedDaily);

    // Count one practice day, regardless of how many signs are marked that day.
    if (lastPracticeDay !== today) {
      const nextStreak = getUpdatedPracticeStreak(lastPracticeDay, streak, today);
      setLastPracticeDay(today);
      setStreak(nextStreak);
      try {
        localStorage.setItem("signwave_practice_streak", String(nextStreak));
        localStorage.setItem("signwave_practice_last_day", today);
      } catch {
        // Keep the in-memory tracker usable when persistence is blocked.
      }
    }

    try {
      localStorage.setItem("signwave_practiced_today", JSON.stringify(updatedDaily));
    } catch {
      // Keep the in-memory tracker usable when persistence is blocked.
    }

    if (!practicedSigns.includes(cleanCurrentWord)) {
      const updatedSigns = [...practicedSigns, cleanCurrentWord];
      setPracticedSigns(updatedSigns);
      try {
        localStorage.setItem("signwave_practiced_signs", JSON.stringify(updatedSigns));
      } catch {
        // Keep the in-memory tracker usable when persistence is blocked.
      }
      onMarkPracticed?.(cleanCurrentWord);
    }

    setJustMarked(true);
    window.setTimeout(() => setJustMarked(false), 2000);
  };

  const handleReset = () => {
    if (window.confirm("Reset all your saved practice progress?")) {
      setPracticedSigns([]);
      setTodayPractice({ date: getLocalDateKey(), words: [] });
      setLastPracticeDay(null);
      setStreak(0);
      setJustMarked(false);
      try {
        localStorage.removeItem("signwave_practiced_signs");
        localStorage.removeItem("signwave_practice_streak");
        localStorage.removeItem("signwave_practice_last_day");
        localStorage.removeItem("signwave_practiced_today");
      } catch {
        // The visible state is reset even if storage is unavailable.
      }
      onReset?.();
    }
  };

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
          <p className="text-xs font-medium text-muted-foreground mt-1">Signs Practiced</p>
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
            disabled={isCurrentPracticedToday}
            className={`rounded-xl gap-2 font-semibold transition-all ${
              isCurrentPracticedToday ? "bg-success/20 text-success border border-success/30 hover:bg-success/20 cursor-default" : "btn-primary"
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {isCurrentPracticedToday ? "Practiced Today ✓" : justMarked ? "Marked Today!" : "Mark Today's Practice"}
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
