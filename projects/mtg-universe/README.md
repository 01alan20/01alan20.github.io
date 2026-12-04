# MTG Universe

Public URL: https://01alan20.github.io/projects/mtg-universe/

The static frontend preserves the Color and Usage atlas, card details, top-20 highlights, deck inspiration, autofill and browser-local saved deck library. No user accounts, analytics or visitor-deck upload API are present. Fonts and scripts are self-hosted; card artwork comes from Scryfall.

`config.js` contains only the browser-safe Supabase publishable key. No dataset, database password, collector database or Python environment belongs in this repository. The read-only `mtg_universe_asset` RPC serves compressed published assets from an unexposed schema. RLS and revoked table grants deny anonymous writes and direct table access. Published app data is readable and copyable by browsers; this is not an anti-scraping mechanism.

## Publish a dataset refresh

Install `tools/requirements.txt` in a local virtual environment. Put database connection details in an ignored local `.env` file, using `.env.example` as the template. Generate the pack outside every Git checkout:

```powershell
python tools/publish.py --source "PATH_TO_PUBLISHED_SNAPSHOT/data" --pack "PATH_OUTSIDE_GIT/release.sqlite3"
python tools/publish.py --pack "PATH_OUTSIDE_GIT/release.sqlite3" --env ".env" --upload
```

The publisher validates a conservative Free database budget before import. The release and catalog become readable together after the upload verifies successfully. No visitor-created data is stored in Supabase. A growing corpus or substantial public traffic will require reviewing database and egress capacity.

## Browser saves

Decks use the `mtg-universe-library-v2` localStorage key. Draft names and card selections never enter the read-only API. Reloading preserves saves; clearing site storage removes them. Export/import moves decks between browsers or from the localhost preview. See `privacy.html` for the user-facing explanation.

## Loading and interaction

Startup preloads all shared map data, exact top-20 rankings for every card and role, and the deck-search index with visible progress. Immutable compressed release assets are cached using Cache Storage, independently of localStorage drafts. Selection uses the preloaded rankings and never waits for deck-search downloads. Individual artwork, source-deck pages and commander autofill quantities load as needed. The original complete connection files remain available as a fallback.
