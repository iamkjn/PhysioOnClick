import Link from "next/link";

import { NoSnippet } from "@/components/no-snippet";
import {
  formatPounds,
  HOME_VISIT_BAND_PLACES,
  HOME_VISIT_BANDS,
} from "@/lib/home-visit-pricing";

/**
 * The home-visit price by area. "Starting from £80" alone left visitors
 * guessing what they would really pay, so this shows the actual price for each
 * area. The full list of postcodes behind it is lib/home-visit-area.
 */
export function HomeVisitPriceTable() {
  return (
    <div className="home-price-table-wrap" id="home-prices" data-track-prices="">
      <table className="home-price-table">
        <caption className="sr-only">Home visit prices by area</caption>
        <thead>
          <tr>
            <th scope="col">Where you live</th>
            <th scope="col">First visit (about an hour)</th>
            <th scope="col">Follow-up (about an hour)</th>
          </tr>
        </thead>
        <tbody>
          {HOME_VISIT_BANDS.map((band, i) => {
            const place = HOME_VISIT_BAND_PLACES[i];
            return (
              <tr key={place?.drive ?? i}>
                <th scope="row">
                  <span className="home-price-table-drive">{place?.drive}</span>
                  <span className="home-price-table-places">{place?.places}</span>
                </th>
                <td><NoSnippet>{formatPounds(band.initial)}</NoSnippet></td>
                <td><NoSnippet>{formatPounds(band.followUp)}</NoSnippet></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted">
        One whole price for your postcode. Not sure which row you are in? Give us your postcode and
        we confirm the price before you book. <Link href="/request-visit">Ask us to call you</Link>.
      </p>
    </div>
  );
}
