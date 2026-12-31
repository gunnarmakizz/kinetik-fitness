# Kinetik website: design

Approved in conversation (Design D, second version).

- **Why:** give friends and family, and later new people, one page that says what Kinetik is and how to get it.
- **Goals:** one page, great on phones, calm and informational, one clear action: Open Kinetik.
- **Not included:** blog, email signup, visitor tracking, reviews, user numbers, health claims. Plus Ultra and Blaze are never named, only the app's own line "4 Strong days unlock a secret".
- **Limits:** the app's code is not changed. Nothing is published or merged into `main` without the owner's approval.

## Approaches
1. A page inside the app's server. Rejected: it changes the app.
2. A site builder framework. Rejected: too much for one page.
3. **Picked:** a plain static page in `website/`, made by one small script that reads the app's own character art and counts, so they always match the app.

## The page
Headings from Design A, characters from Design C: hero with all four characters, workout log (Bell), Show me (Ace doing a squat, with a pause button), plans (Ace), food and supplements (Sprout), recovery (Otis), free with no ads, install steps, footer. Night Pine colors, gold only for the secret, Gabarito typeface served from the site itself.

## Before launch
Contact email, install steps tried on a real iPhone, an expert look at the health facts and exercises, and a check that the name "Kinetik" is free to use.

Address: `kinetik.web.app` (Firebase Hosting site `kinetik`), chosen by the owner. It still has to be reserved.
