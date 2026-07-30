export interface Routine {
  id: string;
  name: string;
  steps: string[];
}

export const WARMUP_ROUTINE: Routine = {
  id: "warmup",
  name: "Pre-Queue Warmup",
  steps: [
    "Wrist circles — 10 reps each direction",
    "Finger stretch — spread wide, hold 5s, repeat 5×",
    "Neck rolls — slow, 5 reps each side",
    "60s aim warmup — flick drill on aim trainer",
    "4-7-8 breath — inhale 4s, hold 7s, exhale 8s (tilt reset)",
  ],
};

export const WORKOUT_ROUTINES: Routine[] = [
  {
    id: "forearm",
    name: "Forearm Strength",
    steps: [
      "Wrist curls — 3×15 with light dumbbell",
      "Reverse wrist curls — 3×15",
      "Grip squeezes — 3×20 with stress ball",
    ],
  },
  {
    id: "wrist-mobility",
    name: "Wrist Mobility",
    steps: [
      "Prayer stretch — hands together, hold 30s",
      "Reverse prayer stretch — 30s",
      "Wrist rotations — 10 each direction, both hands",
    ],
  },
  {
    id: "neck-posture",
    name: "Neck & Posture",
    steps: [
      "Chin tucks — 3×10, hold 2s each",
      "Shoulder rolls — 10 forward, 10 backward",
      "Thoracic extension over chair — 30s",
      "Doorway chest stretch — 30s each side",
    ],
  },
];
