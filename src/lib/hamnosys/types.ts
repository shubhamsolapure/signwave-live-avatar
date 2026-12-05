import type { Handshape, SigningPose } from "@/lib/sign-animations";

export type ResearchSide = "right" | "left";
export type ResearchLocation = "neutral" | "chest" | "chin" | "forehead" | "left" | "right";
export type ResearchMovement = "hold" | "tap" | "forward" | "circle";
export type HamNoSysResearchSign = {
  id: string;
  label: string;
  status: "experimental";
  provenance: string;
  notation: {
    handshape: keyof typeof import("@/lib/sign-animations").HANDSHAPES;
    location: ResearchLocation;
    movement: ResearchMovement;
    repetitions: 1 | 2;
    side: ResearchSide;
  };
};
export type ParsedResearchSign = HamNoSysResearchSign & {
  pose: SigningPose;
  validation: { valid: boolean; messages: string[] };
};
