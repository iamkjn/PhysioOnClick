// Town pages for home visits (/physiotherapy-home-visits/<slug>).
//
// Why these exist: rivals with a page per town (e.g. "Home Physiotherapy in
// Paisley") reach page 1 for "physio home visits <town>", while every town
// search of ours landed on the one Glasgow hub at position 30-100 (Search
// Console, Aug-Nov 2026). Competitor review 2026-11-23.
//
// Rules for this file, so the pages stay genuinely useful rather than
// swap-the-town-name doorway pages:
//   - Only towns inside HOME_VISIT_DISTRICTS (a test enforces it). Add a town
//     only when there is something true and local to say about it.
//   - Every fact must be checkable: postcode districts, neighbourhoods,
//     councils, NHS boards and hospitals. No travel times beyond "a short
//     drive", no claims about how many patients we see anywhere.
//   - No health-board claim for Rutherglen/Cambuslang: sources disagree on
//     whether NHS Greater Glasgow and Clyde or NHS Lanarkshire covers them.
//   - Prices, hours and the clinical-clearance sentences are NOT written here;
//     the page derives them from lib/home-visit-pricing, lib/appointment-hours
//     and the signed-off wording, so they can't drift.

export interface HomeVisitTownFaq {
  question: string;
  answer: string;
}

export interface HomeVisitTown {
  slug: string;
  /** Full name used in headings and body copy. */
  name: string;
  /** Shorter form for the <title> and description where needed. */
  shortName?: string;
  council: string;
  /** Postcode districts that make up the town itself (all must be covered). */
  districts: string[];
  /** Nearby places, each inside the home-visit area. */
  nearby: string[];
  /** Opening paragraph, specific to the town. */
  intro: string;
  /** A second, practical paragraph about visiting in this town. */
  localNote: string;
  hospital?: {
    name: string;
    board: string;
    note: string;
  };
  /** Set for towns in NHS Greater Glasgow and Clyde, whose MSK self-referral
   *  form can't take anyone who needs a home visit (checked 2026-11-20). */
  nhsggcSelfReferralNote?: boolean;
  faqs: HomeVisitTownFaq[];
}

export const homeVisitTowns: HomeVisitTown[] = [
  {
    slug: "paisley",
    name: "Paisley",
    council: "Renfrewshire",
    districts: ["PA1", "PA2", "PA3"],
    nearby: ["Renfrew", "Johnstone", "Linwood", "Elderslie", "Ralston", "Erskine"],
    intro:
      "We visit homes across Paisley, from the town centre and Ferguslie Park to Glenburn, Foxbar, Gallowhill and Ralston, and in the towns around it.",
    localNote:
      "Much of central Paisley is tenement flats with shared closes and stairs. If getting up and down yours is the problem, a home visit means we practise on those exact stairs rather than on a clinic step.",
    hospital: {
      name: "the Royal Alexandra Hospital",
      board: "NHS Greater Glasgow and Clyde",
      note: "If you've come home from the Royal Alexandra Hospital after a fall, a fracture or an operation, we can carry on your rehab in the house you actually have to manage: your stairs, your bathroom, your front step.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you cover Renfrew, Johnstone and Erskine as well as Paisley?",
        answer:
          "Yes. Renfrewshire and Inverclyde are inside our home-visit area, including Renfrew, Johnstone, Linwood, Bridge of Weir, Erskine, Bishopton, Greenock and Gourock.",
      },
    ],
  },
  {
    slug: "east-kilbride",
    name: "East Kilbride",
    council: "South Lanarkshire",
    districts: ["G74", "G75"],
    nearby: ["Thorntonhall", "Jackton", "Eaglesham", "Busby", "Carmunnock", "Strathaven"],
    intro:
      "Every part of East Kilbride is inside our home-visit area: the Village, Calderwood, The Murray, Westwood, Greenhills, St Leonards, Stewartfield and Lindsayfield, plus Thorntonhall and Jackton on the edge of town.",
    localNote:
      "Whether you live in one of Scotland's first new-town neighbourhoods or on a newer estate like Jackton, a home visit lets us work on the steps, kerbs and slopes you deal with every day rather than on a clinic floor.",
    hospital: {
      name: "University Hospital Hairmyres",
      board: "NHS Lanarkshire",
      note: "University Hospital Hairmyres sits on the western edge of East Kilbride. If you've been discharged from Hairmyres, we can pick up your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Eaglesham, Busby and Strathaven?",
        answer:
          "Yes. Eaglesham and Busby (G76) and Strathaven (ML10) are inside our home-visit area.",
      },
    ],
  },
  {
    slug: "hamilton",
    name: "Hamilton",
    council: "South Lanarkshire",
    districts: ["ML3"],
    nearby: ["Blantyre", "Bothwell", "Uddingston", "Larkhall", "Quarter", "Ferniegair"],
    intro:
      "We visit homes all over Hamilton, including Burnbank, Hillhouse, Fairhill, Low Waters, Eddlewood and Whitehill, and the villages and towns around it.",
    localNote:
      "Hamilton sits between Glasgow and the rest of Lanarkshire, so it's well within reach for a visit before or after work. Bothwell, Uddingston and Blantyre are covered too, all at one price.",
    hospital: {
      name: "University Hospital Hairmyres and University Hospital Wishaw",
      board: "NHS Lanarkshire",
      note: "NHS Lanarkshire's nearest acute hospitals to Hamilton are University Hospital Hairmyres and University Hospital Wishaw. Whichever one you were in, we can continue your rehab at home once you've been told you're ready for it.",
    },
    faqs: [
      {
        question: "Do you visit Bothwell, Uddingston and Blantyre?",
        answer:
          "Yes. Bothwell and Uddingston (G71), Blantyre (G72) and Larkhall (ML9) are all inside our home-visit area.",
      },
    ],
  },
  {
    slug: "motherwell-wishaw",
    name: "Motherwell and Wishaw",
    shortName: "Motherwell & Wishaw",
    council: "North Lanarkshire",
    districts: ["ML1", "ML2"],
    nearby: ["Bellshill", "Newarthill", "Carfin", "New Stevenston", "Overtown", "Newmains"],
    intro:
      "Home visits cover Motherwell and Wishaw and the places in between, from Newarthill, Carfin and New Stevenston to Overtown, Newmains and Bellshill.",
    localNote:
      "Newmains and the villages around Wishaw are covered too, with evening and weekend visits.",
    hospital: {
      name: "University Hospital Wishaw",
      board: "NHS Lanarkshire",
      note: "University Hospital Wishaw serves Motherwell and Wishaw. If you've come home from Wishaw after a stroke, a fall or an operation, we can carry on your rehab in your own home once your team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Bellshill, Coatbridge and Airdrie too?",
        answer:
          "Yes. Bellshill (ML4), Coatbridge (ML5) and Airdrie (ML6) are inside our home-visit area, along with Shotts, Carluke and Lanark.",
      },
    ],
  },
  {
    slug: "clydebank",
    name: "Clydebank",
    council: "West Dunbartonshire",
    districts: ["G81"],
    nearby: ["Dalmuir", "Duntocher", "Hardgate", "Faifley", "Old Kilpatrick", "Dumbarton"],
    intro:
      "We visit homes across Clydebank, including Dalmuir, Drumry, Whitecrook, Linnvale, Duntocher, Hardgate and Faifley, and along the river to Old Kilpatrick, Bowling and Dumbarton.",
    localNote:
      "Clydebank is home to the Golden Jubilee University National Hospital, which NHS Golden Jubilee reported as the UK's largest hip and knee replacement centre in 2024/25. If you had your joint replaced there and live in our area, we can do your rehab at home.",
    hospital: {
      name: "the Golden Jubilee",
      board: "NHS Golden Jubilee",
      note: "The Golden Jubilee treats patients from all over Scotland. If you live outside our home-visit area, video sessions work anywhere in the UK, so you can still have follow-ups with us after a joint replacement there.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "I had my knee or hip replaced at the Golden Jubilee. Can you help at home?",
        answer:
          "Yes, if you live in our home-visit area; if not, by video. After an operation, rehab with us starts once your surgical team has said you are ready for outpatient or community physiotherapy, and we follow any restrictions or precautions they give you. Bring your discharge letter and any exercise sheet you were given to the first visit.",
      },
    ],
  },
  {
    slug: "rutherglen-cambuslang",
    name: "Rutherglen and Cambuslang",
    shortName: "Rutherglen & Cambuslang",
    council: "South Lanarkshire",
    districts: ["G73", "G72"],
    nearby: ["Burnside", "Fernhill", "Spittal", "Halfway", "Newton", "Blantyre"],
    intro:
      "Rutherglen and Cambuslang are a short drive from our base in Glasgow's East End, just across the Clyde. We visit Burnside, Fernhill, Spittal and Bankhead in Rutherglen, and Halfway, Westburn, Flemington and Newton in Cambuslang.",
    localNote:
      "Because the two towns are so close to us, they're among the easiest places to fit a visit around your day, any day from 9am to 9pm.",
    faqs: [
      {
        question: "Do you visit Blantyre and King's Park?",
        answer:
          "Yes. Blantyre (G72) and the Southside of Glasgow, including King's Park and Croftfoot (G44), are inside our home-visit area.",
      },
    ],
  },
  {
    slug: "kilmarnock",
    name: "Kilmarnock",
    council: "East Ayrshire",
    districts: ["KA1", "KA2", "KA3"],
    nearby: ["Kilmaurs", "Stewarton", "Hurlford", "Crosshouse", "Fenwick", "Galston"],
    intro:
      "Kilmarnock and the villages around it are inside our home-visit area, down the M77 from Glasgow: Kilmaurs, Stewarton, Fenwick, Hurlford, Crosshouse and Galston included.",
    localNote:
      "We cover Kilmarnock and the villages around it, with evening and weekend visits.",
    hospital: {
      name: "University Hospital Crosshouse",
      board: "NHS Ayrshire & Arran",
      note: "University Hospital Crosshouse is just outside Kilmarnock. If you've been discharged from Crosshouse, we can continue your rehab at home once your team says you're ready.",
    },
    faqs: [
      {
        question: "Do you also visit Ayr, Troon and Irvine?",
        answer:
          "Yes. Ayr, Prestwick, Troon, Irvine, Kilwinning and Largs are inside our home-visit area too.",
      },
    ],
  },
  {
    slug: "bearsden-milngavie",
    name: "Bearsden and Milngavie",
    shortName: "Bearsden & Milngavie",
    council: "East Dunbartonshire",
    districts: ["G61", "G62"],
    nearby: ["Westerton", "Hillfoot", "Strathblane", "Torrance", "Bishopbriggs", "Drumchapel"],
    intro:
      "We visit homes all over Bearsden and Milngavie: Westerton, Canniesburn, Kessington, Baljaffray, Castlehill and Killermont in Bearsden, and Clober, Craigton, Barloch and Mugdock in Milngavie.",
    localNote:
      "Milngavie is where the West Highland Way starts and Mugdock Country Park is on the doorstep, so plenty of people here want to get back to walking. A home visit lets us build your rehab around the hills, steps and paths you actually use.",
    hospital: {
      name: "Gartnavel General Hospital and the Queen Elizabeth University Hospital",
      board: "NHS Greater Glasgow and Clyde",
      note: "If you've come home from Gartnavel, the Queen Elizabeth or the Golden Jubilee after an operation or a fall, we can carry on your rehab at home once your team says you're ready.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Strathblane, Torrance and Bishopbriggs too?",
        answer:
          "Yes. Strathblane (G63), Torrance and Bishopbriggs (G64) and Kirkintilloch and Lenzie (G66) are inside our home-visit area.",
      },
    ],
  },
  {
    slug: "newton-mearns-giffnock-clarkston",
    name: "Newton Mearns, Giffnock and Clarkston",
    shortName: "Newton Mearns & Giffnock",
    council: "East Renfrewshire",
    districts: ["G77", "G46", "G76"],
    nearby: ["Thornliebank", "Busby", "Eaglesham", "Netherlee", "Whitecraigs", "Barrhead"],
    intro:
      "Home visits cover all of Newton Mearns, Giffnock and Clarkston, from Mearnskirk and Broom to Whitecraigs, Williamwood, Netherlee and Busby, plus Eaglesham and Thornliebank.",
    localNote:
      "East Renfrewshire is mostly family houses with stairs, gardens and driveways. If the stairs to bed or the step down to the garden are what's hard, we work on those at home instead of on a clinic step.",
    hospital: {
      name: "the Queen Elizabeth University Hospital",
      board: "NHS Greater Glasgow and Clyde",
      note: "If you've come home from the Queen Elizabeth after a fall, a fracture or an operation, we can continue your rehab at home once your team says you're ready.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Eaglesham, Busby and Barrhead?",
        answer:
          "Yes. Eaglesham and Busby (G76) and Barrhead and Neilston (G78) are inside our home-visit area.",
      },
    ],
  },
  {
    slug: "coatbridge-airdrie",
    name: "Coatbridge and Airdrie",
    shortName: "Coatbridge & Airdrie",
    council: "North Lanarkshire",
    districts: ["ML5", "ML6"],
    nearby: ["Glenboig", "Chapelhall", "Calderbank", "Plains", "Caldercruix", "Bellshill"],
    intro:
      "We visit homes across Coatbridge and Airdrie, including Whifflet, Kirkwood, Shawhead, Sikeside and Glenboig in Coatbridge, and Chapelhall, Calderbank, Plains, Caldercruix and Glenmavis around Airdrie.",
    localNote:
      "The two Monklands towns sit side by side on the A89, so whichever one you live in, evening and weekend visits are easy to fit around work.",
    hospital: {
      name: "University Hospital Monklands",
      board: "NHS Lanarkshire",
      note: "University Hospital Monklands is in Airdrie. If you've been discharged from Monklands after a fall, a fracture or an operation, we can pick up your rehab at home once your team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Bellshill, Cumbernauld and Moodiesburn?",
        answer:
          "Yes. Bellshill (ML4), Cumbernauld (G67, G68) and Moodiesburn and Chryston (G69) are all inside our home-visit area.",
      },
    ],
  },
  {
    slug: "cumbernauld-kilsyth",
    name: "Cumbernauld and Kilsyth",
    shortName: "Cumbernauld & Kilsyth",
    council: "North Lanarkshire",
    districts: ["G67", "G68", "G65"],
    nearby: ["Condorrat", "Abronhill", "Croy", "Banton", "Queenzieburn", "Moodiesburn"],
    intro:
      "Every part of Cumbernauld is inside our home-visit area: Cumbernauld Village, Condorrat, Abronhill, Carbrain, Kildrum, Seafar, Westfield and Greenfaulds, as well as Kilsyth, Croy, Banton and Queenzieburn.",
    localNote:
      "Cumbernauld was built as a new town on a hillside, with underpasses, ramps and footpaths between the neighbourhoods. If those slopes are where your knee or hip lets you down, a home visit means we practise on the routes you really walk.",
    hospital: {
      name: "University Hospital Monklands",
      board: "NHS Lanarkshire",
      note: "If you've come home from Monklands or another NHS Lanarkshire hospital, we can continue your rehab at home once your team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Kilsyth, Croy and Moodiesburn?",
        answer:
          "Yes. Kilsyth and Croy (G65) and Moodiesburn and Chryston (G69) are inside our home-visit area, along with Coatbridge and Airdrie.",
      },
    ],
  },
  {
    slug: "bishopbriggs-kirkintilloch",
    name: "Bishopbriggs, Kirkintilloch and Lenzie",
    shortName: "Bishopbriggs & Kirkintilloch",
    council: "East Dunbartonshire",
    districts: ["G64", "G66"],
    nearby: ["Torrance", "Auchinairn", "Milton of Campsie", "Lennoxtown", "Twechar", "Bearsden"],
    intro:
      "We visit homes in Bishopbriggs, Kirkintilloch and Lenzie, from Auchinairn, Kenmure and Woodhill to Harestanes, Hillhead and Waterside, and out to Torrance, Milton of Campsie and Lennoxtown.",
    localNote:
      "The Forth and Clyde Canal runs right through Kirkintilloch, and the towpath is a favourite walk. If getting back to it is your goal, we can plan your rehab around that walk.",
    hospital: {
      name: "Glasgow Royal Infirmary",
      board: "NHS Greater Glasgow and Clyde",
      note: "If you've come home from Glasgow Royal Infirmary or the Golden Jubilee after an operation or a fall, we can carry on your rehab at home once your team says you're ready.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Milton of Campsie, Lennoxtown and Bearsden?",
        answer:
          "Yes. Milton of Campsie and Lennoxtown (G66) and Bearsden and Milngavie (G61, G62) are inside our home-visit area.",
      },
    ],
  },
  {
    slug: "uddingston-bothwell-blantyre",
    name: "Uddingston, Bothwell and Blantyre",
    shortName: "Uddingston & Bothwell",
    council: "South Lanarkshire",
    districts: ["G71", "G72"],
    nearby: ["High Blantyre", "Bellshill", "Hamilton", "Cambuslang", "Halfway", "East Kilbride"],
    intro:
      "We visit homes in Uddingston, Bothwell and Blantyre, including High Blantyre and Stonefield, a short drive from our base in Glasgow's East End.",
    localNote:
      "Whether your goal is the walk along Main Street, a round of the Bothwell Castle grounds or simply the step at your front door, a home visit lets us build your rehab around the routes you really use.",
    hospital: {
      name: "University Hospital Hairmyres and University Hospital Wishaw",
      board: "NHS Lanarkshire",
      note: "If you've come home from Hairmyres or Wishaw after a fall, a fracture or an operation, we can continue your rehab at home once your team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Hamilton and Bellshill as well?",
        answer:
          "Yes. Hamilton (ML3) and Bellshill (ML4) are inside our home-visit area, and Hamilton has its own page.",
      },
    ],
  },
  {
    slug: "edinburgh",
    name: "Edinburgh",
    council: "City of Edinburgh",
    districts: ["EH1", "EH2", "EH3", "EH4", "EH5", "EH6", "EH7", "EH8", "EH9", "EH10", "EH11", "EH12", "EH13", "EH14", "EH15", "EH16", "EH17"],
    nearby: ["Leith", "Portobello", "Corstorphine", "Morningside", "Currie", "Balerno"],
    intro:
      "Home visits now cover the whole of Edinburgh, EH1 to EH17: the Old Town, New Town and Stockbridge, Leith and Trinity, Marchmont and Morningside, Gorgie and Corstorphine, Colinton, Currie and Balerno, Portobello, Liberton and Gilmerton.",
    localNote:
      "Much of central Edinburgh, from Marchmont to Leith, is tenement flats with a common stair. If the stair is the problem, a home visit means we work on your own stair and your own flat, not on a clinic step.",
    hospital: {
      name: "the Royal Infirmary of Edinburgh and the Western General Hospital",
      board: "NHS Lothian",
      note: "If you've come home from the Royal Infirmary at Little France or the Western General after an operation, a fracture or a fall, we can carry on your rehab at home once your team says you're ready.",
    },
    faqs: [
      {
        question: "You're based in Glasgow. Do you really visit Edinburgh?",
        answer:
          "Yes. Every Edinburgh postcode from EH1 to EH17 is inside our home-visit area, and you see the price for your postcode before you book. Video appointments are available too if you'd rather not have a visit.",
      },
      {
        question: "Do you visit Livingston, South Queensferry and Dunfermline?",
        answer:
          "Yes. Livingston, Linlithgow, Kirkliston, South Queensferry and Dunfermline are inside our home-visit area too.",
      },
    ],
  },
];

export function getHomeVisitTown(slug: string): HomeVisitTown | undefined {
  return homeVisitTowns.find((t) => t.slug === slug);
}

export function homeVisitTownPath(slug: string): string {
  return `/physiotherapy-home-visits/${slug}`;
}
