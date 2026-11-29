import { useState } from "react";
import { Check, X, RotateCcw, Trophy, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: "In Indian Sign Language (ISL), how is the sign for 'Hello' performed?",
    options: [
      "Open palm near forehead, move it outward like a salute",
      "Clap flat palms together twice",
      "Two fingers draw a plus sign on the shoulder",
      "Index finger points down firmly"
    ],
    correctIndex: 0,
    explanation: "'Hello' is signed with an open palm near the forehead, moving outward in a respectful salute motion."
  },
  {
    id: 2,
    question: "How do you sign 'Water' in official ISLRTC Indian Sign Language?",
    options: [
      "Fist nods up and down",
      "Three fingers (W shape) tap the chin twice",
      "Hook index fingers together, then swap",
      "Flat palm placed flat on chest"
    ],
    correctIndex: 1,
    explanation: "'Water' is signed with three fingers forming a W handshape, tapping the chin twice."
  },
  {
    id: 3,
    question: "Which sign involves hooking index fingers together and then swapping them?",
    options: [
      "Doctor",
      "Family",
      "Friend",
      "Hospital"
    ],
    correctIndex: 2,
    explanation: "'Friend' in ISL is shown by interlocking/hooking the index fingers together and swapping them to show mutual bond."
  },
  {
    id: 4,
    question: "What is the official ISL sign movement for 'Hospital'?",
    options: [
      "Draw a plus / cross sign on the upper arm with two fingers",
      "Fingertips tap the inside of the wrist",
      "Both palms touch to form a roof shape",
      "Flat hand brushes up the chest twice"
    ],
    correctIndex: 0,
    explanation: "'Hospital' is signed by drawing a plus sign (the Red Cross symbol) on the upper arm with two fingers."
  },
  {
    id: 5,
    question: "How is 'Thank you' signed in ISL?",
    options: [
      "Thumbs-up held in front of the chest",
      "Flat hand touches chin, then moves forward and down",
      "Index finger near temple flicks upward",
      "Closed fist nods like a head nodding"
    ],
    correctIndex: 1,
    explanation: "'Thank you' is signed with a flat hand touching the chin, then moving forward and downward gracefully."
  },
  {
    id: 6,
    question: "What is the sign for 'Doctor' in ISL?",
    options: [
      "Hand salutes or touches cap brim",
      "Two fingers stand on open palm",
      "Fingertips tap the inside of the other wrist like checking a pulse",
      "Index finger taps temple"
    ],
    correctIndex: 2,
    explanation: "'Doctor' is signed by tapping the inside of the wrist with fingertips, mimicking a medical pulse check."
  },
  {
    id: 7,
    question: "How does Indian Sign Language (ISL) sentence structure typically differ from English?",
    options: [
      "ISL follows strict English S-V-O word order",
      "ISL places Time and Topic first, often using Subject-Object-Verb (SOV) order",
      "ISL spells out all words without full signs",
      "ISL does not use facial expressions or non-manual markers"
    ],
    correctIndex: 1,
    explanation: "ISL is an independent natural language with its own grammar, often using Time-Topic-Comment and SOV word order."
  }
];

export default function SignQuiz() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);

  const q = QUIZ_QUESTIONS[currentIndex];

  const handleSelect = (index: number) => {
    if (selectedOption !== null) return; // prevent changing
    setSelectedOption(index);
    if (index === q.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < QUIZ_QUESTIONS.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      setCompleted(true);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setCompleted(false);
  };

  return (
    <section id="quiz-section" className="rounded-3xl border bg-card p-6 shadow-sm space-y-6 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold text-foreground">Interactive ISL Quiz</h2>
            <p className="text-xs text-muted-foreground">Test your knowledge of official Indian Sign Language signs and grammar</p>
          </div>
        </div>

        {!completed && (
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
            Question {currentIndex + 1} of {QUIZ_QUESTIONS.length}
          </span>
        )}
      </div>

      {!completed ? (
        <div className="space-y-5">
          <p className="text-lg font-semibold text-foreground">{q.question}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((option, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === q.correctIndex;
              const isRevealed = selectedOption !== null;

              let btnStyle = "border-border bg-card hover:bg-muted/60 text-foreground";
              if (isRevealed) {
                if (isCorrect) {
                  btnStyle = "border-success bg-success/15 text-foreground ring-1 ring-success font-semibold";
                } else if (isSelected) {
                  btnStyle = "border-destructive bg-destructive/15 text-destructive ring-1 ring-destructive";
                } else {
                  btnStyle = "opacity-60 border-border bg-card text-muted-foreground";
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(idx)}
                  disabled={isRevealed}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${btnStyle}`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold">
                    {isRevealed && isCorrect ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : isRevealed && isSelected ? (
                      <X className="h-3.5 w-3.5 text-destructive" />
                    ) : (
                      String.fromCharCode(65 + idx)
                    )}
                  </span>
                  <span className="text-sm leading-relaxed">{option}</span>
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <div className={`rounded-2xl p-4 text-sm leading-relaxed ${
              selectedOption === q.correctIndex ? "bg-success/10 border border-success/30 text-foreground" : "bg-muted border text-foreground"
            }`}>
              <p className="font-semibold mb-1">
                {selectedOption === q.correctIndex ? "✓ Correct!" : "✗ Not quite"}
              </p>
              <p className="text-muted-foreground text-xs">{q.explanation}</p>
            </div>
          )}

          {selectedOption !== null && (
            <div className="flex justify-end pt-2">
              <Button onClick={handleNext} className="btn-primary rounded-xl gap-2">
                <span>{currentIndex === QUIZ_QUESTIONS.length - 1 ? "See Results" : "Next Question"}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="py-8 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <h3 className="font-display text-2xl font-bold text-foreground">Quiz Complete!</h3>
            <p className="text-muted-foreground text-sm mt-1">
              You scored <span className="font-bold text-primary">{score}</span> out of {QUIZ_QUESTIONS.length}
            </p>
          </div>
          <p className="max-w-md mx-auto text-xs text-muted-foreground">
            {score >= 6
              ? "Outstanding! You have a great grasp of official ISL signs and fundamentals."
              : score >= 4
              ? "Good job! Practice more signs from the phrase library and official ISLRTC clips."
              : "Keep practicing! Use the reference videos and 3D avatar to learn more signs."}
          </p>
          <div className="pt-2">
            <Button onClick={handleRestart} variant="outline" className="rounded-xl gap-2">
              <RotateCcw className="h-4 w-4" />
              Try Again
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
