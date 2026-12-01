// lib/exercise-anatomy/entries/expansion-2026-11-24.ts
// Anatomy for ex-194..ex-203, approved with the exercises on 2026-12-01.

import type { ExerciseAnatomy } from "@/lib/exercise-anatomy/types";

export const EXPANSION_2026_11_24_ANATOMY: Readonly<Record<string, ExerciseAnatomy>> = {
  "assisted-shoulder-external-rotation-stick": { main: ["rotator-cuff"], helpers: ["shoulder-joint"], howItHelps: "Your other arm guides the shoulder outwards while it stays relaxed. Practising this within a comfortable range may help with reaching and dressing.", tissue: "joint-ligament", status: "approved" },
  "wrist-radial-ulnar-deviation": { main: ["wrist-joint"], helpers: ["wrist-extensors", "wrist-flexors"], howItHelps: "Moving the hand from side to side takes the wrist through a direction that bending up and down does not. This may help with tasks such as pouring.", tissue: "joint-ligament", status: "approved" },
  "thumb-extension-table": { main: ["thumb-extensors"], helpers: [], howItHelps: "Moving the thumb out to the side uses the muscles that straighten the thumb. Keeping this movement may help with holding larger objects.", tissue: "joint-ligament", status: "approved" },
  "isolated-finger-dip-flexion-extension": { main: ["finger-flexors"], helpers: ["finger-extensors"], howItHelps: "Holding the finger still below the end joint lets that joint move on its own. This may help ease stiffness at the fingertip.", tissue: "muscle-tendon", status: "approved" },
  "piriformis-crossed-leg-stretch": { main: ["deep-hip-rotators"], helpers: [], howItHelps: "Drawing the crossed knee across the body lengthens the muscles deep in the buttock. This may make sitting and moving the hip feel easier.", tissue: "muscle-tendon", status: "approved" },
  "standing-adductor-stretch": { main: ["adductors"], helpers: [], howItHelps: "Shifting your weight to one side lengthens the inner-thigh muscles of the straight leg. This may help sideways steps feel easier.", tissue: "muscle-tendon", status: "approved" },
  "supine-knee-rolls": { main: ["lumbar-spine"], helpers: ["external-oblique"], howItHelps: "Rolling the knees gently turns the lower back while your body is supported. Easy movement like this may help a stiff back feel less guarded.", tissue: "joint-ligament", status: "approved" },
  "standing-trunk-side-flexion": { main: ["external-oblique"], helpers: ["lumbar-spine", "erector-spinae", "quadratus-lumborum"], howItHelps: "Bending sideways moves the spine and lengthens the muscles along the opposite side of your waist. This may help with everyday reaching.", tissue: "joint-ligament", view: "front", status: "approved" },
  "heel-prop-knee-extension": { main: ["hamstrings"], helpers: ["gastrocnemius"], howItHelps: "With the heel raised and the leg relaxed, gravity gently straightens the knee. A straighter knee can make standing and walking easier.", tissue: "joint-ligament", status: "approved" },
  "jaw-lateral-movement": { main: ["jaw-muscles"], helpers: [], howItHelps: "Moving the jaw gently to each side practises a direction used in chewing. Small, comfortable movements may help a stiff jaw.", tissue: "joint-ligament", status: "approved" },
};
