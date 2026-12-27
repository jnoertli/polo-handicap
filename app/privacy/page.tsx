import type { Metadata } from "next";
import InfoPage from "@/components/InfoPage";
import { contactEmail } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy – HandicAPP" };

export default function Privacy() {
  const mail = contactEmail();
  return (
    <InfoPage title="Privacy notice" next="/privacy">
      <p>This page explains which personal data HandicAPP, by Standing Rock, processes and why. Last updated: December 2026.</p>
      <h2>Who is responsible</h2>
      <p>Standing Rock (<a href="https://standing-rock.com" target="_blank" rel="noopener noreferrer">standing-rock.com</a>).{" "}
        {mail ? <>Contact for all questions: <a href={`mailto:${mail}`}>{mail}</a>.</> : <>Contact us via the website above.</>}</p>

      <h2>1. Handicap lists</h2>
      <p>The handicap lists come from the national polo committees and are published by them. We store a player’s name, handicap, category, list and list date, and, where the list contains them, year of birth, nationality and club. We use the data to show handicaps by country and to match the same player across lists. We do not add information from other sources.</p>
      <p>If you are listed and want your entry corrected or removed, write to us. We will check and answer your request.</p>

      <h2>2. Account and profile</h2>
      <p>If you register, we store your email address and a protected form of your password (we cannot read the password). If you create a profile, we also store what you enter: name, whether you are a player or another role, the countries you are active in, team, short text, contact details and, optionally, your phone number. Your email address is never shown to others.</p>
      <p>If you follow players, we store which players you follow. Only if you switch on “Email me when these change” do we send you a summary email (at most one per day) about those players, to your account address. You can switch it off any time on the Following page or with the link in each email.</p>
      <ul>
        <li>Your profile, including the optional phone number and contact details, is visible to other logged-in members. It is not visible without logging in.</li>
        <li>You can hide your profile from the member directory at any time.</li>
        <li>You can change your profile or delete your account yourself under “My profile”. Deleting removes your account and profile permanently.</li>
      </ul>
      <p>Legal basis: your consent and the performance of the free service you asked for. You can withdraw consent by deleting your account.</p>

      <h2>3. Cookies</h2>
      <p>We use only a technically necessary session cookie to keep you logged in (about 30 days). We use no advertising or tracking cookies and no analytics.</p>

      <h2>4. Hosting and recipients</h2>
      <p>The site and database run on Railway. Data is not sold or passed on for advertising.</p>

      <h2>5. Your rights</h2>
      <p>You can ask for access, correction, deletion, restriction of processing and a copy of your data, and object to processing. {mail ? <>Write to <a href={`mailto:${mail}`}>{mail}</a>.</> : <>Contact us via standing-rock.com.</>} You may also complain to your data protection authority.</p>
    </InfoPage>
  );
}
