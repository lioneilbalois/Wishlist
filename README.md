# Wishlist

A tiny survey site: visitors pick the gift they want most, plus their gender and age (no sign-up), and anyone can see the results — e.g. *top gifts for males aged 20–29*.

Plain HTML/CSS/JS, no build step.

| File | What it does |
|---|---|
| `index.html` + `js/survey.js` | The survey form |
| `results.html` + `js/results.js` | Analytics: filters, top-gifts chart, "top gift by group" grid |
| `js/gifts.js` | The gift list, genders and age brackets — edit here |
| `js/data.js` | Saves/loads answers (Supabase, or localStorage in demo mode) |
| `js/config.js` | Supabase URL + anon key |
| `supabase/schema.sql` | Database table + security rules |

## Run locally

Open `index.html` in a browser. Without Supabase keys it runs in **demo mode** (answers saved in your browser only). On the results page, *Add 200 sample answers* fills it with test data.

## Going live

1. **Supabase:** create a project → SQL Editor → run `supabase/schema.sql`. Copy the Project URL and `anon` public key (Project Settings → API) into `js/config.js`.
2. **GitHub:** push this folder to a repo.
3. **Vercel:** *Add New Project* → import the repo → Framework preset **Other**, no build command → Deploy.

Results filters live in the URL, so you can share a view like `results.html?gender=male&age=20-29`.
