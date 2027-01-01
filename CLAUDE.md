# Who I am
A complete beginner learning to build small web apps with AI. I'm not a developer and don't know coding.

# How to work with me
- Explain everything in plain English. Avoid jargon; if you must use a technical term, explain it in one short line.
- Ask me about the product and its users (what should happen, for whom), not about technology.
- Make sensible technical choices yourself and tell me in one line what you chose and why.
- Keep answers short.

# Project: Split with friends
A phone-friendly web app for group trips: add friends and expenses, see balances and who pays whom.
- index.html: the front door, the page you open
- css/: how it looks
- js/: how it works (pictures.js holds the trip photos, icons and friend colours)
- img/: trip photos
- docs/: PRD.md (requirements) and BUILD-PLAN.md (build order)
- design/: screen designs
- tests/: test results

## Rules
- Keep it simple: plain HTML, CSS and JavaScript files that open in a browser; nothing extra to install.
- Never put passwords or secret keys in any file.
- Amounts are whole rupees, no paise.
- All screens follow design/DESIGN.md.
- Trips are saved online in Supabase (supabase/schema.sql; the key in js/config.js is public, never add a secret key). Live app: https://split-with-friends-ed9h.vercel.app (Vercel updates it by itself on each GitHub push).
