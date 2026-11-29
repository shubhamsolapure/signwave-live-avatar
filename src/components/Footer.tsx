import { ExternalLink, Heart, ShieldAlert } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-16 border-t bg-card/60 text-muted-foreground transition-colors">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-lg text-primary-foreground">
                🤟
              </span>
              <span className="font-display text-lg font-bold text-foreground">SignWave Live Avatar</span>
            </div>
            <p className="text-sm max-w-md leading-relaxed">
              An interactive Indian Sign Language (ISL) learning prototype. Combining procedural 3D avatar animations, official ISLRTC video references, and AI gloss assistance to bridge communication.
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
              <ShieldAlert className="h-4 w-4 text-primary shrink-0" />
              <span>For educational & learning purposes. Critical communications should involve a certified ISL interpreter.</span>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground tracking-wide uppercase">Official Resources</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a
                  href="https://divyangjan.depwd.gov.in/islrtc/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <span>ISLRTC Official Portal</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.youtube.com/@islrtc"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <span>ISLRTC YouTube Channel</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://def.org.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <span>Deaf Enabled Foundation</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <a
                  href="https://def.org.in/def-isl-app/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <span>DEF-ISL Mobile App</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground tracking-wide uppercase">Quick Links</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="#workspace-section" className="hover:text-foreground transition-colors">
                  Text & Voice Translator
                </a>
              </li>
              <li>
                <a href="#phrases-section" className="hover:text-foreground transition-colors">
                  Everyday Phrase Library
                </a>
              </li>
              <li>
                <a href="#dictionary-section" className="hover:text-foreground transition-colors">
                  ISLRTC Dictionary Explorer
                </a>
              </li>
              <li>
                <a href="#quiz-section" className="hover:text-foreground transition-colors">
                  Interactive Sign Quiz
                </a>
              </li>
              <li>
                <a href="#grammar-section" className="hover:text-foreground transition-colors">
                  ISL Grammar & Rules Guide
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between border-t pt-8 text-xs gap-4">
          <p>© {new Date().getFullYear()} SignWave Live Avatar. Built with dedication to Indian Sign Language accessibility.</p>
          <div className="flex items-center gap-1 text-muted-foreground">
            <span>Made with</span>
            <Heart className="h-3.5 w-3.5 text-primary fill-primary" />
            <span>for Deaf inclusion & communication</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
