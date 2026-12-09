import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";

export const metadata: Metadata = { title: "About – HandicAPP" };

export default function About() {
  return (
    <InfoPage title="About HandicAPP" next="/about">
      <p>HandicAPP, by <a href="https://standing-rock.com" target="_blank" rel="noopener noreferrer">Standing Rock</a>, brings the handicap lists of the national polo committees together in one place, so you can find a player once and see which handicap each country gives them.</p>
      <h2>How it works</h2>
      <ul>
        <li>Every handicap list belongs to exactly one national committee, and a handicap counts only in the country of its list.</li>
        <li>A player can have different handicaps in different countries. We show them side by side instead of merging them.</li>
        <li>Every handicap shows its source: which list, and the date the list is valid from.</li>
        <li>We do not estimate or invent handicaps. Values we cannot read are not stored.</li>
        <li>Players who appear on several lists are matched by name and further details such as year of birth or nationality. Uncertain matches are checked by hand and are never merged automatically.</li>
      </ul>
      <h2>Free account</h2>
      <p>Searching players is open to everyone. With a free account you see the full handicaps and can create a profile to connect with other people in polo: players, patrons, clubs, breeders, organisers and more.</p>
      <h2>Corrections</h2>
      <p>Handicaps are shown as published by the committees and can change. If something is wrong or a person wants their entry removed, see <a href="/sources">Data sources</a> or the <a href="/privacy">privacy notice</a>.</p>
    </InfoPage>
  );
}
