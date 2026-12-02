// Six seated neck and shoulder movements from Shivaliba's patient handout
// (25 November 2026). Wording follows the handout, which is the review date
// shown. Published on the owner's instruction, 26 November 2026.
import type { Exercise } from "@/lib/exercises";

const SEATED = "Sit on a firm chair with a back, with your feet resting comfortably on the floor.";
const STOP = "Stop and tell your physio if you get sharp or worsening pain, dizziness, or pins and needles in your arms.";

type Input = Pick<
  Exercise,
  "id" | "slug" | "title" | "bodyPart" | "clinicalArea" | "tags" | "condition" | "description" | "aka" | "steps" | "cues" | "mistakes" | "defaultDosage" | "equipment"
> &
  Partial<Pick<Exercise, "setup" | "stage">>;

const draft = (e: Input): Exercise => ({
  stage: "Early rehab",
  equipment: ["A firm chair with a back"],
  setup: SEATED,
  pose: null,
  ...e,
  mistakes: [...(e.mistakes ?? []), STOP],
  reviewedOn: "2026-11-25",
});

export const NECK_SHOULDER_2026_11_26: Exercise[] = [
  draft({
    id: "ex-188", slug: "seated-neck-bending", title: "Neck Bending Forward and Back",
    bodyPart: "Cervical spine", clinicalArea: "spine", tags: ["neck", "range-of-motion", "seated"],
    condition: "Neck stiffness", description: "Gently bending the neck forward and back while seated, within a comfortable range.",
    steps: ["Slowly lower your chin towards your chest.", "Come back up, then gently look up towards the ceiling.", "Return to the middle."],
    cues: ["Move slowly and keep breathing."], mistakes: ["Forcing the movement or moving quickly."],
    defaultDosage: { reps: 10, perDay: 2, perWeek: 7 },
  }),
  draft({
    id: "ex-189", slug: "pillow-lift", title: "Pillow Lift Forward and Up",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "mobility", "seated", "pillow"],
    condition: "Shoulder stiffness", description: "Lifting a pillow forwards and up with both hands while seated, then lowering it slowly.",
    equipment: ["A firm chair with a back", "A pillow"],
    steps: ["Hold one end of a pillow in each hand.", "Lift it forwards and up, only as far as is comfortable.", "Lower it slowly back to your lap."],
    cues: ["Lower slowly and keep breathing."], mistakes: ["Lifting higher than is comfortable."],
    defaultDosage: { reps: 10, perDay: 2, perWeek: 7 },
  }),
  draft({
    id: "ex-190", slug: "pillow-side-to-side", title: "Pillow Side to Side",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "mobility", "seated", "pillow"],
    condition: "Shoulder stiffness", description: "Moving a pillow out to each side and back across while seated.",
    equipment: ["A firm chair with a back", "A pillow"],
    steps: ["Hold the pillow in both hands in front of you.", "Move it slowly out to one side, back across, then to the other side.", "Keep your body still and facing forwards."],
    cues: ["Your body stays still; only your arms move."], mistakes: ["Twisting your body with the pillow."],
    defaultDosage: { reps: 10, perDay: 2, perWeek: 7, notes: "10 times each side." },
  }),
  draft({
    id: "ex-191", slug: "seated-chest-stretch", title: "Seated Chest Stretch",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["chest", "flexibility", "seated"],
    condition: "Tight chest and rounded shoulders", description: "Taking the elbows gently back with hands behind the head to open the chest.",
    aka: ["pectoral stretch", "chest stretch"],
    steps: ["Place your hands lightly behind your head. Do not pull on your neck.", "Gently take your elbows back and open your chest.", "Keep breathing normally."],
    cues: ["Your hands rest lightly."], mistakes: ["Pulling on your neck."],
    defaultDosage: { reps: 3, holdSeconds: 15, perDay: 2, perWeek: 7, notes: "Hold for 15 to 20 seconds." },
  }),
  draft({
    id: "ex-192", slug: "hook-grip-pull", title: "Hook Grip Pull",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "isometric", "strength", "seated"],
    condition: "Shoulder weakness", description: "Pulling hooked fingers apart without moving, to work the shoulder muscles.",
    aka: ["isometric shoulder pull"],
    steps: ["Hold your hands in front of your chest, elbows out.", "Hook the curled fingers of both hands together.", "Pull your hands apart without letting go. Then relax."],
    cues: ["Pull without moving."], mistakes: ["Holding your breath."],
    defaultDosage: { reps: 10, holdSeconds: 5, perDay: 2, perWeek: 7 },
  }),
  draft({
    id: "ex-193", slug: "fist-press", title: "Fist Press",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "isometric", "strength", "seated"],
    condition: "Shoulder weakness", description: "Pressing one fist down and the other up without moving, to work the chest and shoulder muscles.",
    aka: ["isometric fist press"],
    steps: ["Make two fists and place one on top of the other.", "Press the top fist down and the bottom fist up at the same time.", "Hold without moving, relax, then swap which hand is on top."],
    cues: ["Push without moving."], mistakes: ["Holding your breath."],
    defaultDosage: { reps: 10, holdSeconds: 5, perDay: 2, perWeek: 7 },
  }),
  draft({
    id: "ex-204", slug: "isometric-shoulder-flexion", title: "Isometric Shoulder Flexion (Press Forward into a Wall)",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "isometric", "strength", "standing"],
    condition: "Rotator cuff related shoulder pain", description: "Pushing your fist forward into a wall, with a folded towel in between, without moving, to wake up the muscles at the front of the shoulder gently.",
    aka: ["wall press shoulder", "press forward into wall"], equipment: ["A wall", "A folded towel"],
    setup: "Stand facing a wall, an arm's length away or a little closer, with your feet shoulder-width apart.",
    steps: ["Fold a towel and hold it between your fist and the wall at chest height. Bend your elbow to 90 degrees, with your upper arm hanging by your side.", "Push forward into the wall as if lifting your arm, but do not let it move. Build the push up gradually.", "Hold for 10 seconds, then relax. Repeat with the other arm."],
    cues: ["Your shoulder stays down and relaxed.", "The push is steady, not a jab."], mistakes: ["Shrugging your shoulder up.", "Holding your breath.", "Pushing so hard that it hurts."],
    defaultDosage: { holdSeconds: 10, notes: "Your physio will set how many times and how often." },
  }),
  draft({
    id: "ex-205", slug: "isometric-shoulder-abduction", title: "Isometric Shoulder Abduction (Press Out into a Wall)",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "isometric", "strength", "standing"],
    condition: "Rotator cuff related shoulder pain", description: "Pushing your arm out sideways into a wall, or into your other hand, without moving, to work the muscles on the side of the shoulder gently.",
    aka: ["side wall press", "press sideways into wall"], equipment: ["A wall", "A folded towel"],
    setup: "Stand side-on to a wall with your sore arm next to it, feet shoulder-width apart.",
    steps: ["Bend your elbow to 90 degrees and keep it close to your body, with a folded towel between the outside of your arm and the wall.", "Push out sideways into the wall as if lifting your arm out, but do not let it move. Build the push up gradually.", "Hold for 10 seconds, then relax. If you have no wall to hand, try the seated version, pressing into your other hand."],
    cues: ["Your elbow stays close to your side.", "Your shoulder stays down and relaxed."], mistakes: ["Leaning your body into the wall.", "Shrugging your shoulder up.", "Holding your breath."],
    defaultDosage: { holdSeconds: 10, notes: "Your physio will set how many times and how often." },
  }),
  draft({
    id: "ex-206", slug: "scapular-retraction-elbows-bent", title: "Shoulder Blade Squeeze with Elbows Bent",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "scapular", "posture", "seated"],
    condition: "Rotator cuff related shoulder pain", description: "Squeezing your shoulder blades back and together with your elbows bent by your sides, to build control of the shoulder blades.",
    aka: ["scapular retraction", "shoulder blade squeeze", "scapular setting with elbows bent"],
    steps: ["Bend both elbows to 90 degrees and keep your arms close to your body.", "Draw your shoulder blades back and down, squeezing them together, as if holding a pencil between them.", "Hold, then relax slowly."],
    cues: ["Your elbows stay bent and close to your sides.", "Your neck and shoulders stay relaxed."], mistakes: ["Shrugging your shoulders up.", "Arching your lower back.", "Letting your elbows drift away from your body."],
    defaultDosage: { holdSeconds: 5, notes: "Your physio will set how many times and how often." },
  }),
  draft({
    id: "ex-207", slug: "isometric-elbow-flexion", title: "Isometric Elbow Bend (Resisted by Your Other Hand)",
    bodyPart: "Elbow", clinicalArea: "upper_limb", tags: ["elbow", "isometric", "strength", "seated"],
    condition: "Arm strength after shoulder or neck pain", description: "Trying to bend your elbow against your other hand, without moving, to work the muscles at the front of the upper arm gently.",
    aka: ["biceps isometric", "self-resisted elbow flexion"],
    steps: ["Rest your elbow at your side, bent to 90 degrees, with your palm facing up.", "Place your other hand on top of your wrist or forearm.", "Try to bend your elbow up while your other hand holds it down, so nothing moves. Build the effort up gradually.", "Hold for 10 seconds, then relax. Repeat with the other arm."],
    cues: ["Your elbow stays tucked in at your side.", "The effort builds slowly and stays steady."], mistakes: ["Letting your shoulder lift or shrug.", "Holding your breath.", "Pushing so hard that it hurts."],
    defaultDosage: { holdSeconds: 10, notes: "Your physio will set how many times and how often." },
  }),
  draft({
    id: "ex-208", slug: "isometric-elbow-extension", title: "Isometric Elbow Straighten (Resisted by Your Other Hand)",
    bodyPart: "Elbow", clinicalArea: "upper_limb", tags: ["elbow", "isometric", "strength", "seated"],
    condition: "Arm strength after shoulder or neck pain", description: "Trying to straighten your elbow against your other hand, without moving, to work the muscles at the back of the upper arm gently.",
    aka: ["triceps isometric", "self-resisted elbow extension"],
    steps: ["Rest your elbow at your side, bent to 90 degrees, with your palm facing down.", "Cup your other hand under your wrist or forearm.", "Try to straighten your elbow down into your other hand, which holds it still, so nothing moves. Build the effort up gradually.", "Hold for 10 seconds, then relax. Repeat with the other arm."],
    cues: ["Your elbow stays tucked in at your side.", "The effort builds slowly and stays steady."], mistakes: ["Letting your shoulder lift or shrug.", "Holding your breath.", "Pushing so hard that it hurts."],
    defaultDosage: { holdSeconds: 10, notes: "Your physio will set how many times and how often." },
  }),
  draft({
    id: "ex-209", slug: "seated-shoulder-abduction-hold", title: "Seated Shoulder Abduction Hold (Resisted by Your Other Hand)",
    bodyPart: "Shoulder", clinicalArea: "upper_limb", tags: ["shoulder", "isometric", "strength", "seated"],
    condition: "Rotator cuff related shoulder pain", description: "Pushing your arm out sideways against your other hand, without moving, to work the muscles on the side of the shoulder gently while seated.",
    aka: ["seated isometric shoulder abduction", "self-resisted shoulder abduction"],
    steps: ["Sit tall with your sore arm by your side and your elbow bent to 90 degrees.", "Place the palm of your other hand flat against the outside of your upper arm, just above the elbow.", "Push your arm out sideways into your other hand, which holds it still, so nothing moves. Build the push up gradually.", "Hold for 10 seconds, then relax. Repeat with the other arm."],
    cues: ["Your elbow stays close to your side.", "Your shoulder stays down and relaxed."], mistakes: ["Lifting your arm away from your body.", "Shrugging your shoulder up.", "Holding your breath."],
    defaultDosage: { holdSeconds: 10, notes: "Your physio will set how many times and how often." },
  }),
];
