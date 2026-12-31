import { homeVisitPrices, HOME_VISIT_PRICE_NOTE } from "@/lib/home-visit-pricing";
import { CONDITION_PAGES_REVIEWED_ON } from "@/lib/clinical-signoff";

// Condition-area landing pages for Glasgow search intent. They sit beside the
// services in lib/site-data and do not change them or the booking options.
// Wording of the first four pages (falls, older adults, sports, long-term pain)
// was approved for production by the owner (2026-11-26). Keep to it:
// no promised outcomes, and no hands-on technique beyond the three confirmed on
// /manual-therapy-glasgow.
//
// CLINICAL REVIEW: the four condition pages added 2026-12-31 (FND, Parkinson's,
// stroke, post-operative). Almost every clinical sentence is reused from the
// video condition pages in lib/online-physio-pages and the services in
// lib/site-data (already signed off) and was re-checked against the NHS / NHS
// inform / NICE page it cites. Shivaliba Zala read the wording on 2026-12-31 and
// answered "OK as written" to all seven read-sheet questions, including the foot
// line "Reviewed by Shivaliba Zala (HCPC PH155757) on [date]", so those four
// pages (and only those) carry `reviewedOn`. Change their wording only with her
// say, then set a new date in lib/clinical-signoff.ts. Going live is the
// owner's separate yes.
export type SpecialtyPage = {
  path: string;
  name: string;
  imageAlt: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  lead: string;
  signs: string[];
  helps: string[];
  visit: { title: string; detail: string }[];
  urgent: string;
  faqs: { question: string; answer: string }[];
  related: { href: string; label: string }[];
  /** Optional longer sections, used by the condition pages added 2026-12-31. */
  about?: { heading: string; paragraphs: string[] };
  atHome?: { heading: string; points: string[] };
  /** Official pages the clinical sentences rest on (NHS, NHS inform, NICE, a published trial). */
  sources?: { label: string; url: string }[];
  /**
   * ISO date Shivaliba Zala read this page and approved it. When set, the foot of
   * the page says "Reviewed by Shivaliba Zala (HCPC PH155757) on <date>", the wording
   * she approved. Never set it for a page she has not read.
   */
  reviewedOn?: string;
};


const referralFaq = {
  question: "Do I need a GP referral?",
  answer:
    "No, you can book directly. If you have a neurological condition, your GP or specialist team must confirm it is safe for you to begin physiotherapy. After an operation, rehab starts once your surgical team says you are ready, and we follow any restrictions they give you."
};

const costFaq = {
  question: "How much does a home visit cost?",
  answer: `It is ${homeVisitPrices.initial} for the initial assessment and ${homeVisitPrices.followUp} for a follow-up. ${HOME_VISIT_PRICE_NOTE} Each home visit is 60 minutes.`
};

export const specialtyPages: SpecialtyPage[] = [
  {
    path: "/falls-prevention-physiotherapy-glasgow",
    name: "Falls prevention physiotherapy",
    imageAlt: "Illustration of an older man practising one-leg balance beside a kitchen worktop with a physiotherapist ready to help",
    metaTitle: "Falls Prevention Physio at Home, Glasgow | PhysioOnClick",
    metaDescription: `Falls prevention physiotherapy at home in Glasgow: balance and strength work where you actually move. HCPC physio. No GP referral needed.`,
    h1: "Falls prevention physiotherapy at home in Glasgow",
    lead: "Balance and strength work in your own home, on the stairs, chairs and floors you use every day, with an HCPC registered physiotherapist.",
    signs: [
      "A fall, trip or near miss in the last year",
      "Holding on to furniture to get around",
      "Finding it harder to get up from a chair, bed or toilet",
      "Avoiding stairs or going outside because you worry about falling"
    ],
    helps: [
      "Older adults who feel less steady than they used to",
      "People rebuilding confidence after a fall",
      "Families who want a relative to stay safer at home"
    ],
    visit: [
      { title: "Assessment", detail: "Your history, any falls, balance, leg strength, walking and the places at home you find difficult." },
      { title: "Balance and strength plan", detail: "Exercises matched to your level, set up safely with a worktop or sturdy chair for support." },
      { title: "Around the home", detail: "Practical advice on trip hazards, footwear and getting in and out of chairs, bed and stairs." },
      { title: "Review", detail: "Follow-ups to progress the exercises as you get steadier." }
    ],
    urgent:
      "If a fall caused a head knock, loss of consciousness, a suspected broken bone or you cannot get up or put weight on a leg, call 999. If falls come with fainting, dizziness or chest pain, see your GP first.",
    faqs: [
      { question: "Can physiotherapy stop me falling?", answer: "No one can promise you will never fall. Strength and balance exercise, done regularly, is a recommended way to lower the risk." },
      { question: "Can a family member join the visit?", answer: "Yes. Family members or carers are welcome and can learn how to support you between visits." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/gait-and-mobility-assessment", label: "Gait and mobility assessment" },
      { href: "/exercises/area/balance", label: "Balance exercises" }
    ]
  },
  {
    path: "/elderly-physiotherapy-glasgow",
    name: "Physiotherapy for older adults",
    imageAlt: "Illustration of an older woman standing up from an armchair with a physiotherapist beside her",
    metaTitle: "Elderly Physiotherapy at Home in Glasgow | PhysioOnClick",
    metaDescription: `Physiotherapy at home for older adults in Glasgow: strength, walking and everyday movement, family welcome. No GP referral needed.`,
    h1: "Physiotherapy for older adults, at home in Glasgow",
    lead: "Yes. PhysioOnClick provides physiotherapy at home for older people across Glasgow and about an hour around it, covering balance, falls prevention, walking, strength and recovery after hip or knee surgery. Shivaliba Zala, an HCPC-registered chartered physiotherapist, sets up an exercise plan for the space at home, and a family member or carer can join the visit to learn how to help.",
    signs: [
      "Walking less, or more slowly, than a few months ago",
      "Struggling with stairs, bathing or getting dressed",
      "Weakness after an illness or a hospital stay",
      "Stiff or painful joints that limit daily life"
    ],
    helps: [
      "Older people who find travelling to appointments hard",
      "People getting back on their feet after a hospital stay",
      "Families arranging care for a parent or relative"
    ],
    visit: [
      { title: "Assessment", detail: "How you move now, what you want to get back to, your health history and your home layout." },
      { title: "Goals that matter to you", detail: "For example, reaching the shops, managing the stairs or getting out of a chair unaided." },
      { title: "Exercise plan", detail: "A short, clear plan with pictures that fits your day and your space." },
      { title: "Review", detail: "Follow-ups to check progress and adjust the plan, with a written summary after each visit." }
    ],
    urgent:
      "Sudden weakness in the face, arm or leg, or sudden trouble speaking, needs a 999 call. New confusion, a suspected broken bone or sudden loss of mobility needs urgent medical care before physiotherapy.",
    faqs: [
      { question: "Can I book for my parent?", answer: "Yes, with their agreement. You can request a visit on their behalf and be there for it." },
      { question: "Is it suitable if they cannot exercise much?", answer: "The plan starts from what they can do now, which may be a few seated or supported movements." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/falls-prevention-physiotherapy-glasgow", label: "Falls prevention" },
      { href: "/physiotherapy-home-visits-glasgow", label: "Home visits and areas covered" }
    ]
  },
  {
    path: "/sports-injury-physiotherapy-glasgow",
    name: "Sports injury physiotherapy",
    imageAlt: "Illustration of a man doing a resistance band ankle exercise on a mat with a physiotherapist",
    metaTitle: "Sports Injury Physio at Home, Glasgow | PhysioOnClick",
    metaDescription: `Sports injury physiotherapy at home in Glasgow: assessment, rehab exercise and a graded return to your sport. No GP referral needed.`,
    h1: "Sports injury physiotherapy at home in Glasgow",
    lead: "Assessment, rehab exercise and a step-by-step return to your sport, at a time that suits you, including evenings and weekends.",
    signs: [
      "A strain or sprain that is not settling",
      "Pain that returns each time you train",
      "A joint that still feels weak or unsteady after an injury",
      "Not sure how much you can safely do"
    ],
    helps: [
      "Runners, gym-goers and team sport players",
      "Weekend and recreational athletes",
      "People returning to activity after time off"
    ],
    visit: [
      { title: "Assessment", detail: "How the injury happened, what aggravates it, movement, strength and your training load." },
      { title: "Settle it down", detail: "Advice on what to keep doing and what to ease off, with hands-on treatment where appropriate." },
      { title: "Rebuild", detail: "Progressive strength and control work for the injured area." },
      { title: "Return to sport", detail: "A graded plan back to running, lifting or play, reviewed as you go." }
    ],
    urgent:
      "A suspected fracture or dislocation, being unable to put weight on a leg, severe swelling straight after the injury or a head injury needs urgent care, not a home visit.",
    faqs: [
      { question: "How soon after an injury can I book?", answer: "You can book straight away once urgent problems have been ruled out." },
      { question: "Can you tell me when I can play again?", answer: "We agree milestones to reach before you return. Healing times differ, so we cannot promise a date." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/musculoskeletal-physiotherapy", label: "Musculoskeletal physiotherapy" },
      { href: "/manual-therapy-glasgow", label: "Hands-on treatment at home" }
    ]
  },
  {
    path: "/chronic-pain-physiotherapy-glasgow",
    name: "Chronic pain physiotherapy",
    imageAlt: "Illustration of a man doing a gentle seated back stretch with a physiotherapist guiding him",
    metaTitle: "Chronic Pain Physio at Home in Glasgow | PhysioOnClick",
    metaDescription: `Physiotherapy at home in Glasgow for long-term pain: understanding, pacing and gradual movement. HCPC physio. No GP referral needed.`,
    h1: "Physiotherapy for long-term pain, at home in Glasgow",
    lead: "Support to move and do more with pain that has lasted months, built around understanding, pacing and gradual exercise.",
    signs: [
      "Pain lasting more than three months",
      "Good days followed by flare-ups after doing too much",
      "Avoiding activities in case they make things worse",
      "Pain affecting sleep, work or daily tasks"
    ],
    helps: [
      "People with long-term back, neck or joint pain",
      "People who have lost confidence in moving",
      "People who find travelling to appointments tiring"
    ],
    visit: [
      { title: "Assessment", detail: "Your story, what you have tried, how pain affects your day and checks for anything needing a doctor." },
      { title: "Understanding pain", detail: "A plain explanation of why pain can persist and what tends to settle or stir it." },
      { title: "Pacing and movement", detail: "A steady starting level and small increases, so activity builds without repeated flare-ups." },
      { title: "Self-management", detail: "A written plan for flare-ups and for carrying on between visits." }
    ],
    urgent:
      "Numbness around the saddle area or new bladder or bowel problems need A&E now. Unexplained weight loss, fever, night pain that does not ease or worsening weakness need a prompt GP appointment.",
    faqs: [
      { question: "Will physiotherapy cure my pain?", answer: "We cannot promise that. The aim is to help you manage it and do more of what matters to you." },
      { question: "Will exercise make it worse?", answer: "We start gently and agree how much discomfort is acceptable. The plan is eased if it flares." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/musculoskeletal-physiotherapy", label: "Musculoskeletal physiotherapy" },
      { href: "/online-physiotherapy-for/low-back-pain", label: "Low back pain" }
    ]
  },
  // Condition pages added 2026-12-31, read and approved by Shivaliba Zala: see the clinical review note at the top of this file.
  {
    path: "/fnd-physiotherapy-glasgow",
    name: "FND physiotherapy",
    reviewedOn: CONDITION_PAGES_REVIEWED_ON,
    imageAlt: "Illustration of a physiotherapist beside a woman as she rests a hand on the banister to practise the first step on her stairs at home",
    metaTitle: "FND Physiotherapy at Home in Glasgow | PhysioOnClick",
    metaDescription: "FND physiotherapy at home in Glasgow for people with a neurologist's diagnosis: movement and activity at your own pace. HCPC physio. Video UK-wide.",
    h1: "FND physiotherapy at home in Glasgow",
    lead: "Physiotherapy at home in Glasgow for people with a neurologist's diagnosis of functional neurological disorder (FND). Shivaliba Zala, an HCPC registered physiotherapist, works on movement and everyday activity in your own rooms, at a pace you can manage.",
    signs: [
      "A diagnosis of FND from a neurologist",
      "Weakness, tremor, jerks or difficulty walking that get in the way of your day",
      "Walking, tiredness or daily tasks have become harder than they used to be",
      "You would rather practise at home than travel to a clinic"
    ],
    helps: [
      "Adults with an FND diagnosis who are medically stable",
      "People for whom travelling to clinic appointments is tiring or hard",
      "Family members and carers who want to know how to support practice at home"
    ],
    visit: [
      { title: "Before we start", detail: "We ask for your neurologist's diagnosis, and for confirmation from your GP or specialist team that it is safe to begin physiotherapy." },
      { title: "Assessment", detail: "What you want to be able to do, how your symptoms affect movement, walking, tiredness and daily tasks, what tends to make them better or worse, and what other care you are having." },
      { title: "A plan at your pace", detail: "Movement practice built around your goals, with a short routine to repeat between visits. We change it as you tell us what is working and what is not." },
      { title: "Review", detail: "Follow-ups look at what you notice in daily life. If a different kind of care, such as in-person therapy through your NHS team, would suit you better, we will say so." }
    ],
    about: {
      heading: "What FND is, and how physiotherapy can help",
      paragraphs: [
        "Functional neurological disorder (FND) is diagnosed by a neurologist. NHS inform explains that in FND there is no damage to the structure of the brain: the problem is with how it works. We do not diagnose FND, and we ask you to have a diagnosis from a neurologist before we start.",
        "NHS inform says that specialised physiotherapy can be useful in treating FND. It helps remind the body how it should move, and it can help you build up strength and stamina you may have lost. It also says outcomes vary: some people benefit a lot and may go into remission, while others continue to have symptoms despite treatment. We do not promise any outcome.",
        "NICE guidance on rehabilitation for chronic neurological disorders (NG252) recommends that people with FND are offered activities that encourage and enable recovery of movement and function, built around goals and purposeful movement, acknowledging the symptoms while redirecting attention away from them. It says a registered practitioner, such as a physiotherapist, should develop and oversee the exercise programme.",
        "Our physiotherapy is a separate private service. It does not replace care from your neurology team. Keep your GP or specialist team informed about your treatment."
      ]
    },
    atHome: {
      heading: "Why have physiotherapy at home?",
      points: [
        "Practice happens where your symptoms matter: your own rooms, stairs and the route to your front door.",
        "No travelling, parking or waiting rooms, which matters when tiredness or mobility is part of the problem.",
        "A family member or carer is welcome to join and learn how to support practice between visits.",
        "Living outside our home visit area? Sessions can be by video instead."
      ]
    },
    urgent:
      "Call 999 if you think you or someone with you is having a stroke: face drooping, arm weakness or slurred speech. Do not assume a sudden new symptom is part of FND. For other new or changing symptoms, speak to your GP or neurology team before a physiotherapy visit. If you have symptoms but no diagnosis, speak to your GP: FND is diagnosed by a neurologist.",
    faqs: [
      { question: "Can you diagnose FND?", answer: "No. FND is diagnosed by a neurologist. We ask for a diagnosis before we start, and if you do not have one, speak to your GP about seeing a neurologist." },
      { question: "Does physiotherapy work for FND?", answer: "NHS inform says specialised physiotherapy can be useful and that outcomes vary, with some people benefiting a lot and others continuing to have symptoms. The Physio4FMD trial did not find a difference in its main measure of physical functioning at 12 months, though more people given specialist physiotherapy rated their motor symptoms as improved, and the researchers said both the specialist and the usual community physiotherapy appeared safe and valued by the selected patients who had them. The trial abstract does not describe home visits, so it is not evidence about our service. We make no promise of any outcome." },
      { question: "Can a family member or carer join?", answer: "Yes. A family member or carer is welcome to join the visit and learn how to support your practice between visits." },
      { question: "Do you work with my neurology team?", answer: "No. We are a separate private service and we do not replace your neurology team. Keep your GP or specialist team informed about your treatment." },
      { question: "Can I have FND physiotherapy by video instead?", answer: "Yes, if you live outside our home visit area. Triage at booking confirms whether video suits you, and we tell you before you pay if it does not." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/neurological-rehabilitation", label: "Neurological rehabilitation" },
      { href: "/online-physiotherapy-for/functional-neurological-disorder", label: "FND physiotherapy by video" }
    ],
    sources: [
      { label: "NHS inform: Functional neurological disorder (FND)", url: "https://www.nhsinform.scot/illnesses-and-conditions/brain-nerves-and-spinal-cord/functional-neurological-disorder/" },
      { label: "NICE NG252: Rehabilitation for chronic neurological disorders including acquired brain injury", url: "https://www.nice.org.uk/guidance/ng252" },
      { label: "Physio4FMD trial, The Lancet Neurology (2024)", url: "https://doi.org/10.1016/S1474-4422(24)00135-2" },
      { label: "NHS: Stroke symptoms", url: "https://www.nhs.uk/conditions/stroke/symptoms/" }
    ]
  },
  {
    path: "/parkinsons-physiotherapy-glasgow",
    reviewedOn: CONDITION_PAGES_REVIEWED_ON,
    name: "Parkinson's physiotherapy",
    imageAlt: "Illustration of an older man walking tall along his hallway at home with a physiotherapist beside him, ready to help",
    metaTitle: "Parkinson's Physio at Home in Glasgow | PhysioOnClick",
    metaDescription: "Parkinson's physiotherapy at home in Glasgow: stiffness, walking, turning and balance, in the rooms you use. HCPC physio, family welcome. Video UK-wide.",
    h1: "Parkinson's physiotherapy at home in Glasgow",
    lead: "Physiotherapy at home in Glasgow for people with Parkinson's, working on stiffness, walking, turning, balance and getting up from a chair in the rooms where you need them. Shivaliba Zala, an HCPC registered physiotherapist, builds the plan around your goals, and a family member or carer is welcome to join.",
    signs: [
      "Stiffness that makes moving, dressing or turning over in bed harder",
      "Walking or turning that feels slower, hesitant or less steady",
      "Getting up from a chair or the floor is a struggle",
      "A fall or near miss, or worry about falling"
    ],
    helps: [
      "People with Parkinson's who are medically stable and want to keep moving well",
      "People who find it hard to get to clinic appointments",
      "Partners and carers who want to know how to help at home"
    ],
    visit: [
      { title: "Assessment", detail: "What you want to keep doing or get back to, how you walk and turn, how you get out of a chair, any falls or near-falls, and the advice you already have from your Parkinson's team." },
      { title: "A plan for your movement", detail: "A short routine for stiffness, walking and balance that you can repeat at home, set up safely with something solid nearby." },
      { title: "Around the home", detail: "We practise in the places you find hard: your chair, bed, bathroom, stairs and the route to your front door." },
      { title: "Review", detail: "Follow-ups adjust our plan as things change. The NHS says Parkinson's care needs regular reviews as the condition progresses, and your overall care plan stays with your Parkinson's team." }
    ],
    about: {
      heading: "How physiotherapy can help with Parkinson's",
      paragraphs: [
        "The NHS lists physiotherapy among the supportive therapies for Parkinson's. It says a physiotherapist can work with you to relieve muscle stiffness and joint pain through movement and exercise, with the aim of making moving easier and improving your walking, flexibility and fitness.",
        "NICE guidance on Parkinson's disease in adults (NG71) recommends Parkinson's-specific physiotherapy for people with balance or movement problems. NICE says nothing about our service.",
        "We do not claim that exercise changes the course of Parkinson's. Our aim is practical: movement, walking, balance and confidence in daily life. We cannot adjust medicines or assess how your Parkinson's is progressing; those stay with your Parkinson's team.",
        "If falls are a worry, we look at your balance and the way you walk. NICE falls guidance recommends offering a falls prevention exercise programme to people at higher risk who have fallen in the last year and have a walking or balance problem."
      ]
    },
    atHome: {
      heading: "Why have physiotherapy at home?",
      points: [
        "Practice happens on your own chair, bed and stairs and on the route to your front door, where the movements matter.",
        "No travelling to a clinic, parking or waiting rooms.",
        "A partner, family member or carer is welcome to join and learn how to help between visits.",
        "Living outside our home visit area? Sessions can be by video instead."
      ]
    },
    urgent:
      "Face drooping, arm weakness or slurred speech means a 999 call. If a fall caused a head knock, loss of consciousness, a suspected broken bone or you cannot get up or put weight on a leg, call 999. For worries about your medicines, new symptoms or your care plan, speak to your Parkinson's team or GP.",
    faqs: [
      { question: "Can physiotherapy help with Parkinson's?", answer: "The NHS lists physiotherapy among supportive therapies, with the aim of making moving easier and improving walking, flexibility and fitness. We do not claim it changes the course of the condition." },
      { question: "Do you work with my Parkinson's team?", answer: "No. We are a separate private service and we do not replace your Parkinson's team. Keep your GP or specialist team informed about your treatment." },
      { question: "Can you help with falls?", answer: "We look at balance and walking, and our gait and mobility assessment covers this in more detail. If you have fallen and are hurt, use the urgent advice on this page first." },
      { question: "Can my partner or carer join the visit?", answer: "Yes. A partner, family member or carer is welcome to join the visit." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/neurological-rehabilitation", label: "Neurological rehabilitation" },
      { href: "/online-physiotherapy-for/parkinsons", label: "Parkinson's physiotherapy by video" },
      { href: "/falls-prevention-physiotherapy-glasgow", label: "Falls prevention" },
      { href: "/services/gait-and-mobility-assessment", label: "Gait and mobility assessment" }
    ],
    sources: [
      { label: "NHS: Parkinson's disease treatment", url: "https://www.nhs.uk/conditions/parkinsons-disease/treatment/" },
      { label: "NICE NG71: Parkinson's disease in adults, recommendations", url: "https://www.nice.org.uk/guidance/ng71/chapter/Recommendations" },
      { label: "NICE NG249: Falls - assessment and prevention, recommendations", url: "https://www.nice.org.uk/guidance/ng249/chapter/Recommendations" },
      { label: "NHS: Stroke symptoms", url: "https://www.nhs.uk/conditions/stroke/symptoms/" }
    ]
  },
  {
    path: "/stroke-physiotherapy-glasgow",
    reviewedOn: CONDITION_PAGES_REVIEWED_ON,
    name: "Stroke physiotherapy",
    imageAlt: "Illustration of a physiotherapist steadying an older man's arm as he stands up from his armchair at home, a walking stick beside him",
    metaTitle: "Stroke Physiotherapy at Home in Glasgow | PhysioOnClick",
    metaDescription: "Stroke physiotherapy at home in Glasgow once you are medically stable: walking, balance and everyday tasks. HCPC physio, family welcome. Video UK-wide.",
    h1: "Stroke physiotherapy at home in Glasgow",
    lead: "Physiotherapy at home in Glasgow once you are medically stable after a stroke, working on walking, balance, getting up from a chair and using your affected arm in daily tasks. Shivaliba Zala, an HCPC registered physiotherapist, builds a practice routine around your goals, and family or carers are welcome to join.",
    signs: [
      "Weakness or changed feeling in an arm or leg since your stroke",
      "Walking, balance or stairs feel harder or less safe",
      "Getting up from a chair or using your arm in daily tasks is difficult",
      "You are home from hospital and want to carry on with rehabilitation"
    ],
    helps: [
      "People home after a stroke who are medically stable and whose hospital care has been arranged",
      "People who find travelling to appointments hard",
      "Families and carers who want to learn how to support practice"
    ],
    visit: [
      { title: "Before we start", detail: "We ask for confirmation from your GP or specialist team that it is safe to begin physiotherapy, and what your discharge letter said about exercise." },
      { title: "Assessment", detail: "The everyday activities that matter most to you, how you move around your home, and balance and strength in the arm and leg, checked through simple movements." },
      { title: "A plan around your goals", detail: "Goals you choose, such as getting around more easily or using your arm more in daily life, turned into a short routine to repeat at home. We change it as you progress." },
      { title: "Review", detail: "We review progress against what you wanted to do again, such as walking further or needing less support, with you and your carer." }
    ],
    about: {
      heading: "How physiotherapy can help after a stroke",
      paragraphs: [
        "The NHS says a stroke recovery plan may include physiotherapy and exercises to help with movement, and that recovery can take months or years. NICE guidance on stroke rehabilitation in adults (NG236) says to provide physiotherapy for people after stroke who have weakness in their trunk or limbs, sensory disturbance or balance difficulties that affect their movement.",
        "Stroke recovery looks different for each person, so we do not give a fixed timeline. We review progress with you against the things you want to do again.",
        "Our service is private and does not replace your NHS stroke team. The NHS says you should get a review of your progress after about 6 months, and we do not replace that review. Keep your GP or specialist team informed about your treatment."
      ]
    },
    atHome: {
      heading: "Why have physiotherapy at home?",
      points: [
        "You practise on the real thing: your own stairs, chair, kitchen and the route to your front door.",
        "A family member or carer can join, see the exercises and help you keep practising between visits.",
        "No travelling to a clinic, which matters when mobility or tiredness is part of the problem.",
        "Living outside our home visit area? Sessions can be by video instead."
      ]
    },
    urgent:
      "Call 999 now if you think you or someone with you is having a stroke: Face drooping, Arm weakness, Speech difficulty, Time to call 999. A sudden new symptom is not something to raise at a physiotherapy visit. For worries that are not an emergency, such as new low mood or ongoing swallowing or speech difficulties, contact your stroke team or GP.",
    faqs: [
      { question: "Can I have physiotherapy at home after a stroke?", answer: "Yes, as home visits in the Glasgow area or by video. Sessions focus on goals such as walking, balance, getting up from a chair and using your affected arm in daily tasks, with a home practice routine between visits. Rehab with us starts once you are medically stable and your GP or specialist team has confirmed it is safe for you to begin physiotherapy." },
      { question: "Does this replace my NHS stroke team?", answer: "No. We are a separate private service and we do not replace your NHS stroke team or any other therapists. Keep your GP or specialist team informed about your treatment." },
      { question: "Can my carer or family come to the visit?", answer: "Yes. A family member or carer can join, see the exercises and help you keep practising in between visits." },
      { question: "What should I do if I think I am having another stroke?", answer: "Call 999 straight away and do not drive yourself. Face drooping, arm weakness and speech difficulty are signs to act on at once." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/neurological-rehabilitation", label: "Neurological rehabilitation" },
      { href: "/online-physiotherapy-for/stroke-rehabilitation", label: "Stroke recovery by video" },
      { href: "/services/gait-and-mobility-assessment", label: "Gait and mobility assessment" },
      { href: "/falls-prevention-physiotherapy-glasgow", label: "Falls prevention" }
    ],
    sources: [
      { label: "NHS: Stroke recovery", url: "https://www.nhs.uk/conditions/stroke/recovery/" },
      { label: "NICE NG236: Stroke rehabilitation in adults, recommendations", url: "https://www.nice.org.uk/guidance/ng236/chapter/Recommendations" },
      { label: "NHS: Stroke symptoms", url: "https://www.nhs.uk/conditions/stroke/symptoms/" }
    ]
  },
  {
    path: "/post-operative-physiotherapy-glasgow",
    reviewedOn: CONDITION_PAGES_REVIEWED_ON,
    name: "Post-operative physiotherapy",
    imageAlt: "Illustration of a physiotherapist kneeling beside a woman who is straightening her wrapped knee on a chair at home, with crutches by the sofa",
    metaTitle: "Post-Operative Physio at Home in Glasgow | PhysioOnClick",
    metaDescription: "Post-operative physiotherapy at home in Glasgow after hip or knee replacement and other surgery, once your surgical team says you are ready. HCPC physio.",
    h1: "Post-operative physiotherapy at home in Glasgow",
    lead: "Physiotherapy at home in Glasgow after surgery such as a hip or knee replacement. Rehab with us starts once your surgical team has said you are ready for outpatient or community physiotherapy, and we follow any restrictions or precautions they give you.",
    signs: [
      "You have had a hip or knee replacement, ACL reconstruction, rotator cuff repair or surgery for a broken bone",
      "Getting in and out of bed or a chair, or managing stairs, is still hard",
      "You are walking with a stick, crutches or a frame and want to get steadier",
      "You are not sure how much to do between follow-ups with your surgical team"
    ],
    helps: [
      "People home from hospital whose surgical team has said they are ready for outpatient or community physiotherapy",
      "People who find travelling to a clinic hard while they recover",
      "Families helping with recovery at home"
    ],
    visit: [
      { title: "Before we start", detail: "We ask what restrictions or precautions your surgical team has set, and look at your discharge summary or exercise sheet if you have them." },
      { title: "Assessment", detail: "How you get on and off the bed, in and out of a chair and up and down stairs, how you walk and which aid you use, how the joint moves and how much it aches or swells after activity, and what you want to get back to." },
      { title: "A plan in steps", detail: "Built from the exercises your hospital team gave you and progressed in steps, always within the precautions your surgeon has set, with milestones for movement, strength and walking." },
      { title: "Review", detail: "At each follow-up we check progress. If something does not look right, such as a wound problem, a fall or a joint that is not progressing as expected, we will tell you to contact your surgical team." }
    ],
    about: {
      heading: "How physiotherapy fits after an operation",
      paragraphs: [
        "Rehab after a joint replacement starts in hospital. NICE guidance on joint replacement (NG157) says a physiotherapist or occupational therapist should offer rehabilitation on the day of surgery if possible, and the NHS says following your hospital exercises early on helps long-term strength and movement.",
        "Your surgical team decides when community physiotherapy can begin and sets any precautions, for example how far you may bend a new hip. We do not set or change them. Where our suggestions and your surgeon's advice differ, follow your surgeon.",
        "The NHS says it may take several months to recover from a hip replacement, and that this varies with your age and general health. We cannot give you a firm date: we review your walking, strength and everyday movement at each visit.",
        "Wound checks, stitch or staple removal and any complication stay with your surgical team."
      ]
    },
    atHome: {
      heading: "Why have physiotherapy at home?",
      points: [
        "We can look at the bed height, chair, toilet and stairs you actually use, and plan exercises and pacing around them.",
        "No travelling while you recover. If you still use crutches or a frame, sessions can be adapted to seated or supported positions.",
        "A home visit can include hands-on treatment (manual therapy) where appropriate.",
        "Living outside our home visit area? Sessions can be by video instead."
      ]
    },
    urgent:
      "Call 999 or go to A&E if you have pain and swelling in your hip or leg and difficulty breathing or chest pains: this could be a blood clot in the lungs. Ask for an urgent GP appointment or get help from NHS 111 if you have throbbing or cramping pain in your hip or leg, a high temperature or you feel hot, cold or shivery, oozing or pus from your wound, or redness, tenderness, swelling or pain that is not getting better or is getting worse: these can be signs of an infection or a blood clot. If you cannot walk or put weight on the leg, or have severe pain after a fall or injury, call 999 or go to A&E.",
    faqs: [
      { question: "When can physiotherapy start after surgery?", answer: "Rehab with us starts once your surgical team has said you are ready for outpatient or community physiotherapy, and we follow any restrictions or precautions they give you. Until then, follow the exercises and advice your hospital team gave you." },
      { question: "What precautions should I follow?", answer: "Follow your surgeon's advice. Precautions are set by your surgical team and can differ between surgeons, so we do not set or change them. Every exercise we give you stays within the precautions they set. If anything is unclear, ask your surgeon or ward team." },
      { question: "Can you check my wound?", answer: "No. Wound checks and any complication go back to your surgical team. If the wound is oozing, you feel hot or shivery, or the joint is more red or swollen, use the urgent advice on this page." },
      { question: "What if I am still on crutches or cannot stand for long?", answer: "Once your surgical team has said you are ready for outpatient or community physiotherapy, sessions can be adapted to seated or supported positions." },
      { question: "How long does recovery take?", answer: "The NHS says it may take several months to recover from a hip replacement. We cannot give you a firm date, and we review your progress with you at each visit." },
      { question: "Do you work with my surgeon or NHS physio team?", answer: "No. We are a separate private service and we do not coordinate your care with your surgical or NHS team. Keep your GP or specialist team informed about your treatment. Follow your surgeon's advice." },
      costFaq,
      referralFaq
    ],
    related: [
      { href: "/services/post-surgical-rehabilitation", label: "Post-surgical rehabilitation" },
      { href: "/online-physiotherapy-for/hip-replacement-rehab", label: "Hip replacement rehab by video" },
      { href: "/online-physiotherapy-for/knee-replacement-rehab", label: "Knee replacement rehab by video" }
    ],
    sources: [
      { label: "NHS: Recovering from a hip replacement", url: "https://www.nhs.uk/tests-and-treatments/hip-replacement/recovering-from-a-hip-replacement/" },
      { label: "NICE NG157: Joint replacement (primary): hip, knee and shoulder, recommendations", url: "https://www.nice.org.uk/guidance/ng157/chapter/Recommendations" },
      { label: "NHS: Complications of a hip replacement", url: "https://www.nhs.uk/tests-and-treatments/hip-replacement/complications-of-a-hip-replacement/" },
      { label: "NHS: DVT (deep vein thrombosis)", url: "https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/" },
      { label: "NHS: Pulmonary embolism", url: "https://www.nhs.uk/conditions/pulmonary-embolism/" },
      { label: "NHS: Hip pain", url: "https://www.nhs.uk/symptoms/hip-pain/" }
    ]
  }
];

export function specialtyImagePath(page: SpecialtyPage) {
  return `/images/service-covers/service-${page.path.slice(1)}.jpg`;
}

export function specialtyPage(path: string): SpecialtyPage {
  const page = specialtyPages.find((item) => item.path === path);
  if (!page) throw new Error(`Unknown specialty page: ${path}`);
  return page;
}

export const specialtyPaths = specialtyPages.map((page) => page.path);

