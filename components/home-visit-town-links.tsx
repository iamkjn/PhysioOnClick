import Link from "next/link";

import { homeVisitTownPath, homeVisitTowns } from "@/lib/home-visit-towns";

type TownLinksProps = {
  /** Only these towns, in this order (the home page links its biggest eight). Every town when left out. */
  slugs?: readonly string[];
  /** The words before the links. */
  label?: string;
  /** One extra link on the end, such as "all areas we cover". */
  last?: { href: string; label: string };
};

/** "Home visits near you: Paisley · East Kilbride · ..." line linking the town
 *  home-visit pages, so each one is reachable from the pages people land on. */
export function HomeVisitTownLinks({ slugs, label = "Home visits near you:", last }: TownLinksProps) {
  const towns = slugs
    ? slugs.flatMap((slug) => homeVisitTowns.filter((town) => town.slug === slug))
    : homeVisitTowns;
  const links = [
    ...towns.map((town) => ({ key: town.slug, href: homeVisitTownPath(town.slug), text: town.name })),
    ...(last ? [{ key: "last", href: last.href, text: last.label }] : []),
  ];
  return (
    <p className="home-visit-town-links">
      {label}{" "}
      {links.map((link, i) => (
        <span key={link.key}>
          {i > 0 ? " · " : null}
          <Link className="inline-link" href={link.href}>{link.text}</Link>
        </span>
      ))}
    </p>
  );
}
