# ECC Hub

Elevation Cabinet Co.'s job hub: clients, contractor & designer folders, job pipeline, calendar, follow-up alerts, admin and activity log.

- No build step. Netlify serves these files as they are (see `netlify.toml`).
- Data and logins live in Supabase (project "Elevation Cabinet Company"). Database changes are made there, not in these files.
- `js/config.js` holds the public Supabase address and key. Those are safe in the browser; security comes from the database rules.
