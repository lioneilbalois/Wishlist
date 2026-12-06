# Wishlist

A tiny survey site: visitors pick the gift they want most (and can optionally name the exact thing, e.g. *Books → Percy Jackson series*), plus their gender and age (no sign-up), and anyone can see the results — e.g. *top gifts for males aged 20–29*.

Plain HTML/CSS/JS, no build step.

| File | What it does |
|---|---|
| `index.html` + `js/survey.js` | The survey form |
| `results.html` + `js/results.js` | Analytics: filters, stat tiles, donut chart, specific wishes, "top gift by group" grid |
| `js/gifts.js` | The gift list, genders and age brackets — edit here |
| `js/data.js` | Saves answers and loads results (Supabase, or localStorage in demo mode) |
| `js/config.js` | Supabase URL + public key |
| `supabase/schema.sql` | Database table, security rules and the results function |
| `css/` | `style.css` base + header, `theme.css` shared look, `survey.css`, `results.css` |

## Run locally

```bash
python -m http.server 8000
```

Then open http://localhost:8000. Without Supabase keys it runs in **demo mode** (answers saved in your browser only). On the results page, *Add 200 sample answers* fills it with test data.

## The database

One table, `responses`, with one row per submitted answer:

| column | type | example |
|---|---|---|
| `id` | number, auto | 1 |
| `created_at` | timestamp, auto | 2026-12-06 10:15 |
| `gender` | `male` · `female` · `other` · `undisclosed` | `male` |
| `age` | 1–120 | 24 |
| `gift` | gift id from `js/gifts.js` | `games` |
| `gift_detail` | optional, up to 80 characters | `iPhone 16` |
| `hidden` | true/false, default false — tick to hide the wish text | `false` |

Security: the website can **only add** answers. It cannot read, change or delete rows. The results page and survey read data through three functions: `results_summary()` returns counts per gender/age/gift, and `results_details()` returns counts of the named wishes. Named wishes are free text, so a wish only shows publicly once at least 2 people named it. Wishes are matched ignoring case, spaces and punctuation, so `H&M` and `h & m` count as one. In the survey, the "which one exactly?" box suggests every wish already named for that category (through `wish_suggestions()`, which has no minimum, so anything typed there is visible to visitors) plus the starter ideas in `GIFT_SUGGESTIONS` (`js/gifts.js`), and saves a typed variant with the suggestion's spelling. To change that number, edit `having count(*) >= 2` in `schema.sql` and `MIN_MENTIONS` in `js/data.js`.

**After pulling a change to `schema.sql`, run the whole file again in the SQL Editor.** It's safe to re-run and keeps existing answers.

### Moderating wishes

Typed wishes are public, so two tools keep rude ones off the site (both in Supabase → Table Editor):

- **`blocked_words`**: a list of words a wish may not contain. A new wish with one is refused, and the survey asks the person to reword it. Adding a word also hides older wishes that contain it, straight away. Matching ignores case and punctuation and catches look-alikes (`sh1t`, `b!tch`, `i d i o t`). Short words only match as whole words, so blocking `ass` doesn't block `class`.
- **`hidden`** on `responses`: tick it to take one wish off the site. The answer still counts toward its gift category.

The starter word list is in `schema.sql`. Demo mode (no Supabase) doesn't filter.

To see or download every raw answer: Supabase → Table Editor → `responses` → Export → CSV.

## Connect Supabase

1. Create a project at supabase.com.
2. SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. Project Settings → API: copy the **Project URL** and the **anon public** (or **publishable**) key into `js/config.js`.
4. Reload http://localhost:8000. The "Demo mode" note disappears. Submit an answer, then check it appears in Table Editor and on the results page.

Answers saved in demo mode stay in your browser and are not copied to Supabase.

## Deploy

Push to GitHub, then in Vercel: *Add New Project* → import the repo → Framework preset **Other**, no build command → Deploy.

Results filters live in the URL, so you can share a view like `results.html?gender=male&age=20-29`.
