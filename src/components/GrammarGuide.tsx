import { BookOpen, AlertCircle, CheckCircle, Lightbulb } from "lucide-react";

export default function GrammarGuide() {
  return (
    <section id="grammar-section" className="rounded-3xl border bg-card p-6 shadow-sm space-y-6 transition-colors">
      <div className="flex items-center gap-2.5 border-b pb-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BookOpen className="h-4 w-4" />
        </span>
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">Indian Sign Language (ISL) Grammar Guide</h2>
          <p className="text-xs text-muted-foreground">Understanding the linguistic principles and structural rules of ISL</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border bg-muted/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Lightbulb className="h-4 w-4" />
            <span>Time-Topic-Comment Structure</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            In ISL, time indicators (such as <em>Yesterday, Today, Tomorrow, Now</em>) and the main topic are signed at the beginning of the sentence before the action or description.
          </p>
          <div className="rounded-xl bg-card border p-2.5 text-xs font-mono space-y-1">
            <p className="text-muted-foreground"><span className="text-destructive">English:</span> "I went to school yesterday"</p>
            <p className="text-foreground font-semibold"><span className="text-success">ISL:</span> YESTERDAY SCHOOL I GO</p>
          </div>
        </div>

        <div className="rounded-2xl border bg-muted/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Lightbulb className="h-4 w-4" />
            <span>Subject-Object-Verb (SOV) Order</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Unlike English (which uses Subject-Verb-Object), ISL predominantly follows SOV word order. Verbs usually appear at the end of the sentence or clause.
          </p>
          <div className="rounded-xl bg-card border p-2.5 text-xs font-mono space-y-1">
            <p className="text-muted-foreground"><span className="text-destructive">English:</span> "I am eating an apple"</p>
            <p className="text-foreground font-semibold"><span className="text-success">ISL:</span> APPLE I EAT</p>
          </div>
        </div>

        <div className="rounded-2xl border bg-muted/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Lightbulb className="h-4 w-4" />
            <span>Non-Manual Markers (NMMs)</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Facial expressions, head movements, and body shifts are not optional gestures—they are essential grammatical components. For instance, raised eyebrows mark yes/no questions, while furrowed eyebrows indicate Wh-questions.
          </p>
          <div className="rounded-xl bg-card border p-2.5 text-xs text-muted-foreground">
            <p>• <strong>Yes/No questions:</strong> Raise eyebrows, tilt head forward slightly.</p>
            <p>• <strong>Wh-questions:</strong> Furrow eyebrows, tilt head to side.</p>
          </div>
        </div>

        <div className="rounded-2xl border bg-muted/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Lightbulb className="h-4 w-4" />
            <span>ISL is NOT ASL or BSL</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Indian Sign Language is an autonomous, natural visual-spatial language with its own rich vocabulary and syntax. It uses a distinct two-handed fingerspelling alphabet and indigenous signs recognized by ISLRTC.
          </p>
          <div className="flex items-center gap-1.5 text-xs text-success font-medium pt-1">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>Always refer to official ISLRTC clips for accurate handshapes and movements.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
