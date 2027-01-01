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
      "In East Kilbride, whether you live in one of Scotland's first new-town neighbourhoods or on a newer estate like Jackton, a home visit lets us work on the steps, kerbs and slopes you deal with every day rather than on a clinic floor.",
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
    slug: "coatbridge-airdrie",
    name: "Coatbridge and Airdrie",
    shortName: "Coatbridge & Airdrie",
    council: "North Lanarkshire",
    districts: ["ML5", "ML6"],
    nearby: ["Bellshill", "Baillieston", "Gartcosh", "Chryston", "Calderbank", "Chapelhall"],
    intro:
      "We visit homes across Coatbridge and Airdrie, from Whifflet, Coatdyke, Sunnyside and Langloan to Cairnhill, Holehills, Rawyards and Petersburn, and in the villages around them.",
    localNote:
      "Coatbridge and Airdrie run into each other along the A89, so one visit area covers both. If getting out to a clinic is the hard part, we come to you, including in the evening or at the weekend.",
    hospital: {
      name: "University Hospital Monklands",
      board: "NHS Lanarkshire",
      note: "University Hospital Monklands is in Airdrie. If you've been discharged from Monklands, we can carry on your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you cover Bellshill, Baillieston and Gartcosh as well?",
        answer:
          "Yes. Bellshill (ML4), Baillieston and Chryston (G69) are inside our home-visit area, as are Motherwell and Wishaw.",
      },
    ],
  },
  {
    slug: "greenock-gourock",
    name: "Greenock and Gourock",
    shortName: "Greenock & Gourock",
    council: "Inverclyde",
    districts: ["PA15", "PA16", "PA19"],
    nearby: ["Port Glasgow", "Kilmacolm", "Inverkip", "Wemyss Bay", "Bridge of Weir", "Largs"],
    intro:
      "We visit homes across Greenock and Gourock, including Gibshill, Larkfield, Branchton, Bridgend and the West End of Greenock, and along the coast to Inverkip and Wemyss Bay.",
    localNote:
      "Much of Inverclyde is built on a steep hillside above the Clyde. If hills and stairs are part of your recovery, a home visit lets us work on your own steps and street rather than on a flat clinic floor.",
    hospital: {
      name: "Inverclyde Royal Hospital",
      board: "NHS Greater Glasgow and Clyde",
      note: "Inverclyde Royal Hospital is in Greenock. If you've come home from Inverclyde Royal after a fall, a fracture or an operation, we can continue your rehab in your own home once your hospital team says you're ready.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Port Glasgow and Kilmacolm?",
        answer:
          "Yes. Port Glasgow (PA14), Kilmacolm (PA13), Inverkip (PA16) and Wemyss Bay (PA18) are all inside our home-visit area.",
      },
    ],
  },
  {
    slug: "ayr",
    name: "Ayr",
    council: "South Ayrshire",
    districts: ["KA7", "KA8"],
    nearby: ["Prestwick", "Troon", "Alloway", "Doonfoot", "Maybole", "Symington"],
    intro:
      "We visit homes across Ayr, including Alloway, Belmont, Doonfoot, Newton-on-Ayr, Wallacetown and Whitletts, and in Prestwick, Troon and the villages around them.",
    localNote:
      "Ayr is the largest town on the Ayrshire coast, further from our Glasgow base than the towns nearer the city, so the price depends on your postcode and you see it before you book.",
    hospital: {
      name: "University Hospital Ayr",
      board: "NHS Ayrshire & Arran",
      note: "University Hospital Ayr is on the edge of the town. If you've been discharged from Ayr Hospital, we can carry on your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you also visit Prestwick, Troon and Maybole?",
        answer:
          "Yes. Prestwick (KA9), Troon (KA10) and Maybole (KA19) are inside our home-visit area. The price depends on your postcode, and you see it before you book.",
      },
    ],
  },
  {
    slug: "falkirk-grangemouth",
    name: "Falkirk and Grangemouth",
    shortName: "Falkirk & Grangemouth",
    council: "Falkirk",
    districts: ["FK1", "FK2", "FK3"],
    nearby: ["Larbert", "Stenhousemuir", "Polmont", "Denny", "Bo'ness", "Bonnybridge"],
    intro:
      "We visit homes across Falkirk and Grangemouth, including Camelon, Bainsford, Carron, Laurieston and Polmont, and in Larbert, Stenhousemuir, Denny and Bo'ness.",
    localNote:
      "Falkirk is on the M9 and the main Glasgow to Edinburgh rail line, so it is within reach of our Glasgow base. We visit in the evening and at weekends as well as in the day.",
    hospital: {
      name: "Forth Valley Royal Hospital",
      board: "NHS Forth Valley",
      note: "Forth Valley Royal Hospital is in Larbert. If you've been discharged from Forth Valley Royal, we can continue your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Larbert, Stenhousemuir and Denny?",
        answer:
          "Yes. Larbert and Stenhousemuir (FK5), Denny (FK6) and Bonnybridge (FK4) are inside our home-visit area, along with Bo'ness (EH51).",
      },
    ],
  },
  {
    slug: "stirling",
    name: "Stirling",
    council: "Stirling",
    districts: ["FK7", "FK8", "FK9"],
    nearby: ["Bridge of Allan", "Dunblane", "Bannockburn", "Cambusbarron", "Callander", "Doune"],
    intro:
      "We visit homes across Stirling, including Bannockburn, Cambusbarron, Raploch, Cornton and Riverside, and in Bridge of Allan and Dunblane.",
    localNote:
      "Stirling has older stone houses and flats with narrow stairs as well as newer estates, and whichever you live in is where we assess you, so we see the stairs, thresholds and bathroom you actually deal with.",
    hospital: {
      name: "Forth Valley Royal Hospital",
      board: "NHS Forth Valley",
      note: "Forth Valley Royal Hospital in Larbert serves Stirling. If you've been discharged from there, we can continue your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Bridge of Allan, Dunblane and Callander?",
        answer:
          "Yes. Bridge of Allan (FK9), Dunblane (FK15) and Callander (FK17) are inside our home-visit area. The price depends on your postcode, and you see it before you book.",
      },
    ],
  },
  {
    slug: "bearsden-milngavie",
    name: "Bearsden and Milngavie",
    shortName: "Bearsden & Milngavie",
    council: "East Dunbartonshire",
    districts: ["G61", "G62"],
    nearby: ["Bishopbriggs", "Kirkintilloch", "Lenzie", "Torrance", "Killearn", "Strathblane"],
    intro:
      "We visit homes across Bearsden and Milngavie, including Westerton, Killermont, Hillfoot, Craigton and the town centres, and in Bishopbriggs, Kirkintilloch and Lenzie.",
    localNote:
      "Bearsden and Milngavie sit just north of Glasgow, so a visit before or after work is easy to arrange. We work in your own home, where a lot of the stairs and garden-path problems people have are.",
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Bishopbriggs, Kirkintilloch and Lenzie?",
        answer:
          "Yes. Bishopbriggs (G64), Kirkintilloch and Lenzie (G66), and Killearn and Strathblane (G63) are all inside our home-visit area.",
      },
    ],
  },
  {
    slug: "newton-mearns-giffnock",
    name: "Newton Mearns and Giffnock",
    shortName: "Newton Mearns & Giffnock",
    council: "East Renfrewshire",
    districts: ["G77", "G46"],
    nearby: ["Clarkston", "Busby", "Eaglesham", "Netherlee", "Barrhead", "Neilston"],
    intro:
      "We visit homes across Newton Mearns, Giffnock, Thornliebank and Whitecraigs, and in Clarkston, Busby, Netherlee and Eaglesham.",
    localNote:
      "Many homes here are houses and bungalows with garden steps, driveways and upstairs bedrooms. A home visit means we can look at the exact steps and slopes you manage every day.",
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Clarkston, Busby and Eaglesham?",
        answer:
          "Yes. Clarkston, Busby and Eaglesham (G76) and Barrhead and Neilston (G78) are inside our home-visit area. The price depends on your postcode, and you see it before you book.",
      },
    ],
  },
  {
    slug: "cumbernauld",
    name: "Cumbernauld",
    council: "North Lanarkshire",
    districts: ["G67", "G68"],
    nearby: ["Kilsyth", "Condorrat", "Croy", "Banknock", "Chryston", "Dullatur"],
    intro:
      "We visit homes across Cumbernauld, including Abronhill, Carbrain, Greenfaulds, Seafar, Ravenswood and Westfield, and in Condorrat, Dullatur, Croy and Kilsyth.",
    localNote:
      "Cumbernauld is a new town of estates and flats linked by walkways. If getting out and about is the problem, we can assess you at home, on your own stairs and paths, and plan your exercises around them.",
    faqs: [
      {
        question: "Do you visit Kilsyth, Croy and Banknock?",
        answer:
          "Yes. Kilsyth (G65), Croy (G68) and Banknock (FK4) are inside our home-visit area.",
      },
    ],
  },
  {
    slug: "west-end-glasgow",
    name: "West End Glasgow",
    council: "Glasgow City",
    districts: ["G11", "G12"],
    nearby: ["Partick", "Hillhead", "Hyndland", "Dowanhill", "Kelvinside", "Anniesland"],
    intro:
      "We visit homes across Glasgow's West End, including Partick, Hillhead, Hyndland, Dowanhill, Kelvinside and the streets around Byres Road and Kelvingrove Park.",
    localNote:
      "Much of the West End is tenement flats and townhouses with long common stairs. A home visit lets us practise on the stairs you climb every day and check how your flat is set up.",
    hospital: {
      name: "Gartnavel General Hospital",
      board: "NHS Greater Glasgow and Clyde",
      note: "Gartnavel General Hospital is in the West End. If you've come home from hospital after a fall, a fracture or an operation, we can continue your rehab in your own flat once your hospital team says you're ready.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you also cover Anniesland, Jordanhill and Maryhill?",
        answer:
          "Yes. All of Glasgow is inside our home-visit area, including Anniesland and Jordanhill (G13, G14) and Maryhill (G20).",
      },
    ],
  },
  {
    slug: "southside-glasgow",
    name: "Southside Glasgow",
    council: "Glasgow City",
    districts: ["G41", "G42", "G43"],
    nearby: ["Shawlands", "Strathbungo", "Pollokshields", "Govanhill", "Queen's Park", "Langside"],
    intro:
      "We visit homes across Glasgow's Southside, including Shawlands, Strathbungo, Pollokshields, Govanhill, Queen's Park, Langside, Crosshill and Mount Florida.",
    localNote:
      "The Southside is full of tenement flats with shared closes and stairs. If your balance, knee or back makes those stairs hard, a home visit means we work on the exact flight you use.",
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you also visit Giffnock, Cathcart and Castlemilk?",
        answer:
          "Yes. All of Glasgow is inside our home-visit area, including Cathcart (G44), Castlemilk (G45) and Giffnock (G46).",
      },
    ],
  },
  {
    slug: "renfrew",
    name: "Renfrew",
    council: "Renfrewshire",
    districts: ["PA4"],
    nearby: ["Inchinnan", "Hillington", "Paisley", "Linwood", "Clydebank", "Erskine"],
    intro:
      "We visit homes across Renfrew, from the streets around the Town Hall and Paisley Road to Moorpark, Kirklandneuk and Porterfield, and in Inchinnan and Hillington next door.",
    localNote:
      "Renfrew has older flats near the town centre and housing schemes such as Moorpark and Kirklandneuk. Whichever you live in, a home visit means we work on your own stairs, steps and front path rather than on a clinic floor.",
    hospital: {
      name: "the Royal Alexandra Hospital and the Queen Elizabeth University Hospital",
      board: "NHS Greater Glasgow and Clyde",
      note: "If you've come home from the Royal Alexandra Hospital in Paisley or the Queen Elizabeth University Hospital in Glasgow after a fall, a fracture or an operation, we can carry on your rehab in your own home once your hospital team says you're ready.",
    },
    nhsggcSelfReferralNote: true,
    faqs: [
      {
        question: "Do you visit Paisley, Inchinnan and Hillington as well as Renfrew?",
        answer:
          "Yes. Paisley (PA1 to PA3), Inchinnan (PA4) and Hillington (G52) are all inside our home-visit area.",
      },
    ],
  },
  {
    slug: "dunfermline",
    name: "Dunfermline",
    council: "Fife",
    districts: ["KY11", "KY12"],
    nearby: ["Rosyth", "Inverkeithing", "Dalgety Bay", "Crossford", "Limekilns", "Cairneyhill"],
    intro:
      "We visit homes across Dunfermline, including Abbeyview, Brucefield, Garvock, Woodmill, Duloch, Halbeath and Transy, and in Rosyth, Inverkeithing and Dalgety Bay.",
    localNote:
      "Dunfermline is across the Forth from our Glasgow base. The price for your postcode is shown before you book, and evening and weekend visits are included, so you don't have to take time off work.",
    hospital: {
      name: "Queen Margaret Hospital",
      board: "NHS Fife",
      note: "Queen Margaret Hospital is in Dunfermline. If you've come home from there after a fall, a stroke or an operation, we can carry on your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Rosyth, Inverkeithing and Dalgety Bay?",
        answer:
          "Yes. Rosyth, Inverkeithing and Dalgety Bay (KY11) and Crossford and Cairneyhill (KY12) are inside our home-visit area.",
      },
      {
        question: "Do you visit the rest of Fife?",
        answer:
          "Our home visits in Fife cover the KY11 and KY12 postcodes. Other Fife postcodes are outside our home-visit area, but video appointments work anywhere in the UK.",
      },
    ],
  },
  {
    slug: "livingston",
    name: "Livingston",
    council: "West Lothian",
    districts: ["EH53", "EH54"],
    nearby: ["Bathgate", "Broxburn", "Uphall", "Whitburn", "West Calder", "Armadale"],
    intro:
      "We visit homes across Livingston, including Almondvale, Dedridge, Craigshill, Deans, Knightsridge, Ladywell, Murieston, Howden and Kirkton, and in Bathgate, Broxburn and Whitburn.",
    localNote:
      "Livingston is a new town, with homes spread across estates rather than around one centre. If getting out to an appointment is the hard part, a home visit means we assess you on your own stairs and paths and plan your exercises around them.",
    hospital: {
      name: "St John's Hospital",
      board: "NHS Lothian",
      note: "St John's Hospital is at Howden in Livingston. If you've come home from St John's after a fall, a stroke or an operation, we can carry on your rehab at home once your hospital team says you're ready.",
    },
    faqs: [
      {
        question: "Do you visit Bathgate, Broxburn and Whitburn?",
        answer:
          "Yes. Bathgate and Armadale (EH48), Broxburn and Uphall (EH52), Whitburn (EH47) and West Calder (EH55) are all inside our home-visit area.",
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

/** Location artwork for a town (drawn by scripts/generate-town-art.py). */
export function homeVisitTownImage(slug: string): string {
  return `/images/locations/towns/${slug}.svg`;
}

/** Describes each town's artwork. Only what is drawn, no claims. */
export const TOWN_IMAGE_ALT: Record<string, string> = {
  paisley: "Illustration of Paisley Abbey with its battlemented tower, among trees",
  "east-kilbride": "Illustration of East Kilbride houses beside a wooded park and burn",
  hamilton: "Illustration of the domed Hamilton Mausoleum among trees",
  "motherwell-wishaw": "Illustration of a Lanarkshire tower house in woodland",
  clydebank: "Illustration of the Titan Crane and a clock tower on the River Clyde at Clydebank",
  "rutherglen-cambuslang": "Illustration of Rutherglen Town Hall clock tower beside tenement flats",
  kilmarnock: "Illustration of Dean Castle keep surrounded by trees",
  "coatbridge-airdrie": "Illustration of a brick chimney, works buildings and tenements beside a canal",
  "greenock-gourock": "Illustration of homes on the hillside above the Clyde at Greenock with a ferry on the water",
  ayr: "Illustration of the stone arched Brig o' Doon over the river at Alloway, Ayr",
  "falkirk-grangemouth": "Illustration of the two giant horse-head Kelpies sculptures by the water at Falkirk",
  stirling: "Illustration of Stirling Castle on its rock, with the Wallace Monument on the hill beyond",
  "bearsden-milngavie": "Illustration of woodland, a stone marker and a signpost at the start of the West Highland Way in Milngavie",
  "newton-mearns-giffnock": "Illustration of a park waterfall in a wooded glen with houses either side, like Rouken Glen",
  cumbernauld: "Illustration of flat-roofed Cumbernauld blocks and a walkway below the Campsie hills",
  "west-end-glasgow": "Illustration of the University of Glasgow tower on its hill above West End tenements",
  "southside-glasgow": "Illustration of Southside tenement flats beside the trees of Queen's Park",
  renfrew: "Illustration of Renfrew Town Hall with its clock tower and spire, beside the River Clyde",
  dunfermline: "Illustration of Dunfermline Abbey, a long stone church with a square tower, among trees",
  livingston: "Illustration of houses among trees beside a river path and a footbridge, like the River Almond at Livingston",
};

/** The towns the home page links to: eight of the 17, spread across the area
 *  (Renfrewshire, Lanarkshire, Dunbartonshire, Ayrshire). */
export const HOME_PAGE_TOWN_SLUGS = [
  "paisley",
  "east-kilbride",
  "hamilton",
  "motherwell-wishaw",
  "coatbridge-airdrie",
  "clydebank",
  "kilmarnock",
  "ayr",
] as const;
