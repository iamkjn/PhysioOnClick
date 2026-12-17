// The areas behind /locations and /locations/<area>.
//
// Which postcodes we visit lives in lib/home-visit-area; this file only names
// them. A test keeps the two in step: every district here must be covered, and
// every covered district must be named in exactly one area. Place names must be
// checkable; no travel times or patient claims.

import { HOME_VISIT_DISTRICTS, outwardCode } from "@/lib/home-visit-area";

export interface LocationPlace {
  name: string;
  districts: string[];
  /** Set when the place has its own page (lib/home-visit-towns). */
  townSlug?: string;
}

export interface LocationArea {
  slug: string;
  name: string;
  /** Used where the full name is too long for a <title>. */
  shortName?: string;
  intro: string;
  /** Describes the illustration at locationAreaImage(slug). */
  imageAlt: string;
  places: LocationPlace[];
  /** What it is like to be visited here. Checkable facts only. */
  about: string[];
  /** Local hospitals people come home from. */
  hospitals: { names: string; board: string };
  /** True where NHS Greater Glasgow and Clyde covers (some of) the area. */
  nhsggc?: boolean;
}

const place = (name: string, districts: string, townSlug?: string): LocationPlace => ({
  name,
  districts: districts.split(" "),
  ...(townSlug ? { townSlug } : {}),
});

export const locationAreas: LocationArea[] = [
  {
    slug: "glasgow",
    about: [
      "Glasgow is where we are based. Home visits mean you don't have to cross the city, find parking or manage a bus while you are in pain or unsteady on your feet.",
      "Many Glasgow homes are tenement flats with a shared close and stairs, and others are high flats, villas or newer estates. We work with the home you actually have: your stairs, your bathroom, your favourite chair and the walk to your front door.",
    ],
    hospitals: { names: "Glasgow Royal Infirmary and the Queen Elizabeth University Hospital", board: "NHS Greater Glasgow and Clyde" },
    nhsggc: true,
    imageAlt: "Illustration of the Finnieston Crane and the Armadillo beside the River Clyde",
    name: "Glasgow",
    intro:
      "We are based in Glasgow's East End and visit homes right across the city: the city centre, West End, Southside, East End and North Glasgow.",
    places: [
      place("City Centre and Merchant City", "G1 G2"),
      place("Anderston and Finnieston", "G3"),
      place("Woodlands and Townhead", "G4"),
      place("Gorbals", "G5"),
      place("Partick and Hillhead", "G11 G12"),
      place("Anniesland, Jordanhill and Yoker", "G13 G14"),
      place("Drumchapel and Knightswood", "G15 G13"),
      place("Maryhill and Summerston", "G20 G23"),
      place("Springburn and Balornock", "G21 G22"),
      place("Dennistoun and Bridgeton", "G31 G40"),
      place("Shettleston, Baillieston and Easterhouse", "G32 G33 G34 G69"),
      place("Govanhill, Shawlands and Pollokshields", "G41"),
      place("Mount Florida, Cathcart and King's Park", "G42 G44"),
      place("Pollokshaws, Giffnock and Thornliebank", "G43 G46"),
      place("Castlemilk and Croftfoot", "G45"),
      place("Govan, Ibrox and Cardonald", "G51 G52"),
      place("Pollok and Crookston", "G53"),
    ],
  },
  {
    slug: "dunbartonshire",
    about: [
      "To the north and west of the city we cover suburbs such as Bearsden, Milngavie and Bishopbriggs, towns such as Kirkintilloch, Clydebank and Dumbarton, and out along the Clyde to Helensburgh.",
      "Clydebank is home to the Golden Jubilee, where people from across Scotland have joint replacements. If you live in our area, we can carry on your rehab in your own home afterwards.",
    ],
    hospitals: { names: "the Golden Jubilee in Clydebank", board: "NHS Golden Jubilee" },
    nhsggc: true,
    imageAlt: "Illustration of Dumbarton Rock and its castle above the water",
    name: "Dunbartonshire and Helensburgh",
    shortName: "Dunbartonshire",
    intro:
      "North and west of Glasgow we visit homes from Bearsden, Milngavie and Bishopbriggs out to Kirkintilloch, Clydebank, Dumbarton and Helensburgh.",
    places: [
      place("Bearsden and Milngavie", "G61 G62", "bearsden-milngavie"),
      place("Bishopbriggs, Kirkintilloch and Lenzie", "G64 G66", "bishopbriggs-kirkintilloch"),
      place("Clydebank", "G81", "clydebank"),
      place("Dumbarton", "G82"),
      place("Alexandria, Balloch and Arrochar", "G83"),
      place("Helensburgh", "G84"),
    ],
  },
  {
    slug: "renfrewshire-inverclyde",
    about: [
      "We visit Paisley and the towns around it, the East Renfrewshire suburbs of Newton Mearns, Clarkston and Barrhead, and down the Clyde coast to Greenock and Gourock.",
      "Homes here range from town-centre tenements to hillside houses with long flights of steps in Inverclyde. If getting up and down is the hard part, we practise on your own steps.",
    ],
    hospitals: { names: "the Royal Alexandra Hospital in Paisley and Inverclyde Royal Hospital in Greenock", board: "NHS Greater Glasgow and Clyde" },
    nhsggc: true,
    imageAlt: "Illustration of Paisley Abbey",
    name: "Renfrewshire and Inverclyde",
    intro:
      "We visit homes across Renfrewshire, East Renfrewshire and Inverclyde, from Newton Mearns and Barrhead through Paisley to Greenock and Gourock.",
    places: [
      place("Paisley", "PA1 PA2 PA3", "paisley"),
      place("Renfrew", "PA4"),
      place("Johnstone and Linwood", "PA5 PA3 PA9"),
      place("Houston and Bishopton", "PA6 PA7"),
      place("Erskine", "PA8"),
      place("Kilbarchan, Bridge of Weir and Lochwinnoch", "PA10 PA11 PA12"),
      place("Kilmacolm and Port Glasgow", "PA13 PA14"),
      place("Greenock and Gourock", "PA15 PA16 PA19"),
      place("Wemyss Bay", "PA18"),
      place("Newton Mearns, Clarkston, Busby and Eaglesham", "G77 G76", "newton-mearns-giffnock-clarkston"),
      place("Barrhead and Neilston", "G78"),
    ],
  },
  {
    slug: "lanarkshire",
    about: [
      "Lanarkshire is on our doorstep to the east and south. We cover the larger towns, from East Kilbride, Hamilton and Motherwell to Coatbridge, Airdrie and Cumbernauld.",
      "We also travel to the more rural south, including Lanark, Strathaven and Biggar, where getting to a clinic without a car can be difficult.",
    ],
    hospitals: { names: "University Hospital Hairmyres, University Hospital Monklands and University Hospital Wishaw", board: "NHS Lanarkshire" },
    imageAlt: "Illustration of the New Lanark mills beside the River Clyde",
    name: "Lanarkshire",
    intro:
      "North and South Lanarkshire are covered, including Rutherglen, East Kilbride, Hamilton, Motherwell, Coatbridge, Airdrie, Cumbernauld and Lanark.",
    places: [
      place("Rutherglen and Cambuslang", "G73 G72", "rutherglen-cambuslang"),
      place("East Kilbride", "G74 G75", "east-kilbride"),
      place("Hamilton", "ML3", "hamilton"),
      place("Motherwell and Wishaw", "ML1 ML2", "motherwell-wishaw"),
      place("Uddingston, Bothwell and Blantyre", "G71 G72", "uddingston-bothwell-blantyre"),
      place("Cumbernauld and Kilsyth", "G67 G68 G65", "cumbernauld-kilsyth"),
      place("Moodiesburn and Chryston", "G69"),
      place("Bellshill", "ML4"),
      place("Coatbridge and Airdrie", "ML5 ML6", "coatbridge-airdrie"),
      place("Shotts", "ML7"),
      place("Carluke", "ML8"),
      place("Larkhall", "ML9"),
      place("Strathaven", "ML10"),
      place("Lanark", "ML11"),
      place("Biggar", "ML12"),
    ],
  },
  {
    slug: "ayrshire",
    about: [
      "We visit homes in Kilmarnock and the Irvine Valley, along the coast from Largs through Ardrossan, Irvine and Troon to Ayr, and inland to Cumnock and Maybole.",
      "A home visit saves a long journey when travel is tiring or you can't drive after an operation. Between visits, video follow-ups are available with the same physiotherapist.",
    ],
    hospitals: { names: "University Hospital Crosshouse and University Hospital Ayr", board: "NHS Ayrshire & Arran" },
    imageAlt: "Illustration of a lighthouse on the Ayrshire coast looking out to Ailsa Craig",
    name: "Ayrshire",
    intro:
      "Down the coast and inland, we visit homes in Kilmarnock, Ayr, Prestwick, Troon, Irvine, Largs and the towns between them.",
    places: [
      place("Kilmarnock", "KA1 KA2 KA3", "kilmarnock"),
      place("Galston and Mauchline", "KA4 KA5"),
      place("Ayr and surrounding villages", "KA6 KA7 KA8"),
      place("Prestwick", "KA9"),
      place("Troon", "KA10"),
      place("Irvine", "KA11 KA12"),
      place("Kilwinning", "KA13"),
      place("Glengarnock and Beith", "KA14 KA15"),
      place("Newmilns and Darvel", "KA16 KA17"),
      place("Cumnock", "KA18"),
      place("Maybole", "KA19"),
      place("Stevenston, Saltcoats and Ardrossan", "KA20 KA21 KA22"),
      place("West Kilbride", "KA23"),
      place("Dalry and Kilbirnie", "KA24 KA25"),
      place("Skelmorlie", "PA17"),
      place("Fairlie and Largs", "KA29 KA30"),
    ],
  },
  {
    slug: "stirling-falkirk",
    about: [
      "Around Forth Valley we cover Falkirk, Grangemouth and Larbert, Stirling and Dunblane, and the Hillfoots towns of Alloa, Alva and Tillicoultry.",
      "We also reach villages further out, such as Doune, Callander, Drymen and Killearn. Between visits, video follow-ups are available with the same physiotherapist.",
    ],
    hospitals: { names: "Forth Valley Royal Hospital in Larbert", board: "NHS Forth Valley" },
    imageAlt: "Illustration of the Wallace Monument below the Ochil Hills",
    name: "Stirling, Falkirk and Clackmannanshire",
    shortName: "Stirling & Falkirk",
    intro:
      "We visit homes around Forth Valley, including Falkirk, Grangemouth, Larbert, Stirling, Dunblane and Alloa.",
    places: [
      place("Falkirk", "FK1 FK2"),
      place("Grangemouth", "FK3"),
      place("Bonnybridge", "FK4"),
      place("Larbert and Stenhousemuir", "FK5"),
      place("Denny", "FK6"),
      place("Stirling", "FK7 FK8 FK9"),
      place("Balfron, Killearn and Drymen", "G63"),
      place("Alloa", "FK10"),
      place("Menstrie, Alva and Tillicoultry", "FK11 FK12 FK13"),
      place("Dollar", "FK14"),
      place("Dunblane and Doune", "FK15 FK16"),
      place("Callander", "FK17"),
    ],
  },
  {
    slug: "west-lothian-west-fife",
    about: [
      "We visit every Edinburgh postcode from EH1 to EH17, from the Old Town and Leith to Morningside, Corstorphine, Currie and Portobello.",
      "Along the M8 and M9 we visit Livingston, Bathgate, Armadale, Linlithgow and Broxburn, and across the Forth we cover Dunfermline, Rosyth and Dalgety Bay.",
    ],
    hospitals: { names: "the Royal Infirmary of Edinburgh, the Western General, St John's Hospital in Livingston and Queen Margaret Hospital in Dunfermline", board: "NHS Lothian or NHS Fife" },
    imageAlt: "Illustration of the Forth Bridge",
    name: "Edinburgh, West Lothian and West Fife",
    shortName: "Edinburgh & West Lothian",
    intro:
      "We visit homes across the whole of Edinburgh, along the M8 and M9 in Livingston, Bathgate and Linlithgow, and across the Forth in Dunfermline.",
    places: [
      place("Livingston", "EH53 EH54"),
      place("Bathgate, Armadale and Whitburn", "EH47 EH48"),
      place("Linlithgow", "EH49"),
      place("Bo'ness", "EH51"),
      place("Broxburn", "EH52"),
      place("West Calder", "EH55"),
      place("Kirknewton, Newbridge and Kirkliston", "EH27 EH28 EH29"),
      place("South Queensferry", "EH30"),
      place("Edinburgh Old Town, New Town and Stockbridge", "EH1 EH2 EH3", "edinburgh"),
      place("Comely Bank, Blackhall and Cramond", "EH4"),
      place("Trinity and Granton", "EH5"),
      place("Leith", "EH6 EH7"),
      place("Southside and Holyrood", "EH8"),
      place("Marchmont, Newington and the Grange", "EH9"),
      place("Morningside and Fairmilehead", "EH10"),
      place("Gorgie, Dalry and Sighthill", "EH11"),
      place("Corstorphine and Murrayfield", "EH12"),
      place("Colinton and Oxgangs", "EH13"),
      place("Currie, Balerno and Juniper Green", "EH14"),
      place("Portobello and Joppa", "EH15"),
      place("Liberton and Craigmillar", "EH16"),
      place("Gilmerton", "EH17"),
      place("Dunfermline, Rosyth and Dalgety Bay", "KY11 KY12"),
    ],
  },
];

/** G numbers in the coverage list that are not real postcode districts. */
export const UNUSED_G_DISTRICTS: ReadonlySet<string> = new Set(
  [6, 7, 8, 9, 10, 16, 17, 18, 19, 24, 25, 26, 27, 28, 29, 30, 35, 36, 37, 38, 39, 47, 48, 49, 50, 60].map(
    (n) => `G${n}`,
  ),
);

export function getLocationArea(slug: string): LocationArea | undefined {
  return locationAreas.find((a) => a.slug === slug);
}

export function locationAreaPath(slug: string): string {
  return `/locations/${slug}`;
}

export function locationAreaImage(slug: string): string {
  return `/images/locations/${slug}.svg`;
}

export function areaDistricts(area: LocationArea): string[] {
  return [...new Set(area.places.flatMap((p) => p.districts))];
}

export interface LocationMatch {
  place: LocationPlace;
  area: LocationArea;
}

/**
 * Search by place name ("pais"), district ("PA1") or full postcode
 * ("G31 4HS"). An empty result means "ask us", never "not covered".
 */
export function searchLocations(query: string, limit = 8): LocationMatch[] {
  const text = query.trim().toLowerCase();
  if (text.length < 2) return [];
  const all = locationAreas.flatMap((area) => area.places.map((p) => ({ place: p, area })));

  const district = outwardCode(query) || text.toUpperCase();
  if (HOME_VISIT_DISTRICTS.has(district)) {
    return all.filter((m) => m.place.districts.includes(district)).slice(0, limit);
  }
  // Anything with a digit is a postcode; don't fall through to name matching.
  if (/\d/.test(text)) return [];

  return all
    .filter((m) => m.place.name.toLowerCase().includes(text) || m.area.name.toLowerCase().includes(text))
    .sort(
      (a, b) =>
        Number(b.place.name.toLowerCase().includes(text)) - Number(a.place.name.toLowerCase().includes(text)),
    )
    .slice(0, limit);
}
