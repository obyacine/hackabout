# Hackabout

[![CI](https://github.com/obyacine/hackabout/actions/workflows/ci.yml/badge.svg)](https://github.com/obyacine/hackabout/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-2457f5.svg)](LICENSE)

Find hackathons, conferences, meetups and CTFs in every country, on a globe.
A robot reads the sources day and night, so that students do not miss the next one. Pilot country: Algeria.

![The home page: Algeria lifted from the globe, with its next events](docs/home.jpg)

- **A globe with real countries**: press one, it rises with its next events.
- **Hackathons first**: the ones you can still join, from every part of the world, with deadline and prizes when known.
- **Near me**, filters by date, price, level and topic, bookmarks and alerts when an event changes.
- **Honest data**: what we do not know is written "Not specified", and each site's terms and `robots.txt` are respected.

## Getting started

Requirements: Docker, [uv](https://docs.astral.sh/uv/), Node 24 or later and [pnpm](https://pnpm.io/).

```sh
make setup   # creates .env with random passwords, installs the dependencies
make up      # site on http://localhost:3010, API on http://localhost:8010/docs, PostgreSQL on :5442
```

The site is empty at first. Give the robot something to read, and the first events arrive within minutes:

```sh
make sources-import file=sources/world.csv
make events-import file=sources/verified-events.csv
```

`make check` runs the lint and the tests, `make help` lists every command.

## Architecture

Asynchronous FastAPI and PostgreSQL, in layers:
`app/api` (routes) → `app/services` (logic) → `app/repositories` (queries) → `app/models`.
Input and output schemas are in `app/dto`, migrations in `alembic/`.

An empty field means "not specified": a date or a price is never made up.

The site is in `frontend/` (Next.js, React, Tailwind CSS). Pages are rendered on the server, which reads
the API and keeps its answers for 5 minutes. The maps are drawn from
[Natural Earth](https://www.naturalearthdata.com/) (public domain) by `frontend/scripts/build_map.py`,
without any map library. The pins on the cities come from [GeoNames](https://www.geonames.org/)
(CC BY 4.0, `make cities`), the flags from [flag-icons](https://flagicons.lipis.dev/) (MIT).
`make front` runs the site alone with live reload.

| Page | Address |
| --- | --- |
| Home | `/` |
| Every event, with filters, or around a city | `/explore`, `/explore?near=FR-Paris&within=50` |
| The same events in a month | `/explore?view=calendar&month=2027-01` |
| Map of the world | `/map` |
| The globe, also opened by the map beside the list | `/globe` |
| Country, event, organizer | `/country/dz`, `/event/{slug}`, `/organizer/{id}` |
| Accounts | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/account` |
| Personal space | `/bookmarks`, `/notifications`, `/my-events`, `/submit` |

The browser only talks to the site: `/api/*` passes the requests of the account on to the API, so the
API does not have to be public.

"Near me" asks the browser for the position of the visitor and only uses it to find the closest large city.
The position is never stored, and the address of the page only shows the city. Without a position, the visitor picks a city.

The design is described in [docs/DESIGN.md](docs/DESIGN.md).
Putting it online is described in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Collection

A separate worker visits each source when its time comes (every 6 hours to 7 days, depending on activity):

1. it reads the page (`schema.org/Event`) or the `.ics` calendar, and respects `robots.txt`;
2. it compares with the last version read and only handles what changed;
3. it attaches duplicates to the existing record, or flags them when in doubt;
4. it publishes if the source is trusted (`is_trusted`), otherwise the event waits for moderation.

An event that disappears becomes "to confirm" after two visits, never "cancelled" automatically.
A source that fails 5 times in a row is paused.

## Events worldwide

| File | Content |
|---|---|
| `sources/world.csv` | free databases (developers.events, confs.tech, Hack Club), all GDG and CNCF chapters, and the lists of hackathons below |
| `sources/major-events.csv` | official sites of major shows (Web Summit, CES, MWC...), read by Gemini |
| `sources/hackathons.csv` | official sites of hackathons on every continent, read by Gemini; each one is watched until its next edition has a date |
| `sources/verified-events.csv`, `sources/verified-hackathons.csv` | events whose site refuses robots, checked by hand |

`make sources-import file=...` for the first three, `make events-import file=...` for the others.

Lists of hackathons (`backend/app/services/collect/hackathons.py`):

| List | Covers | How it is read |
| --- | --- | --- |
| [Unstop](https://unstop.com/) | India, small and large | public API; the dates come from the rounds, not from the registration period |
| [Yat's List](https://yatslist.com/) | worldwide | public file, reused with its name and a link on each event page |
| [FindHackathons](https://findhackathons.com/) | universities of the United States and Canada | confirmed dates only, never the estimated ones |
| [Hackathons UK](https://www.hackathons.org.uk/) | British universities | one page |
| [Opendata.ch](https://opendata.ch/hackathons/) | Switzerland | schema.org pages |
| [OpenHackathons](https://github.com/iamaanahmad/OpenHackathons) | worldwide | JSON file under the MIT license, verified entries only |
| [hackathon.be](https://hackathon.be/) | Belgium | the calendar it offers for subscription |

A hackathon leaves these lists when its registration closes: the event stays published.
Devpost, MLH, Luma, Devfolio, TAIKAI, HackerEarth, Hackathon Hub, DoraHacks and others refuse reuse
in their terms or robots.txt: their pages are never read, and what the other lists take from them is skipped.
City names are matched to countries with `backend/app/data/cities.json` (GeoNames, CC BY 4.0), written
by `frontend/scripts/build_cities.py`.

The worker then visits the official site of each published event to complete the price, the place and
who can attend, hackathons first, and only once every official site had its turn with Gemini. It only fills in empty fields, and only if the site is about the same edition.
`ai_fields` lists the fields read by the model.

Sites whose terms refuse content reuse (Luma, MLH, Meetup, Devpost...) are never read: an event
found elsewhere can only link to them.

The Algerian communities we follow are listed in [docs/algeria-communities.md](docs/algeria-communities.md).

## Accounts

- **Sign-in** (`/auth`): email and password, or Google if `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET` are set. Tokens are in httpOnly cookies; logging out really closes the
  session.
- **Emails**: a link to confirm an address (2 days) or change a forgotten password (1 hour, single
  use). Sent over SMTP (`SMTP_*`, `MAIL_FROM`); without these settings, in development, the link is
  printed in the API logs.
- **Personal space** (`/me`): bookmarks, notifications, organizer profile and club events.
- **Organizers**: a submitted event waits for moderation. Once published, its edits go back through
  moderation (`make changes`), except cancellation, which is immediate.
- **Notifications**: people who bookmarked an event are told when its date, place, price or status
  changes.

In production: `ENV=production`, HTTPS, and `ALLOWED_ORIGINS`, `API_URL` and `FRONTEND_URL` with the
real addresses.

## Administration

There is no administration route: everything goes through commands, on the machine that has access to
the database. Lists show short ids, which can be reused as they are.

```sh
make sources                                  # sources, last visit, errors
make source-add url=https://... name="GDG Algiers" country=DZ follow=/events/details/
make source-set id=4395a62c do=trust          # trust, untrust, pause or resume
make source-check id=4395a62c                 # visit now
make pending                                  # events to review
make show id=...                              # full record
make approve id=...
make reject id=...
make merge id=... into=...                    # merge a duplicate
make changes                                  # date, place or price changes to review
make change id=... do=approve                 # or do=reject
make edit id=... field=city value="Oran"      # correct a record
make feature id=... do=on                     # feature an event
make reports                                  # user reports
make report-close id=...
make poster file=poster.jpg source=https://...
make link url=https://...
```

The first event of an organizer waits for `make approve`. Once one is accepted, the next ones are published at once,
except possible duplicates.

`follow` is for a page that lists events: it says which links to follow.

`make link` reads the structured data of the page; the model is only used when there is none.
`make poster` accepts a JPEG, PNG or WebP image of 5 MB at most and needs `GEMINI_API_KEY` in
`.env` ([free key](https://aistudio.google.com/apikey)). The record always goes to moderation, with
the list of uncertain points.

With Gemini's free tier, Google may reuse what is sent and have it reviewed by people: only send
announcements that are already public. Serving users in the EEA, Switzerland or the United Kingdom
requires the paid tier.

## Contributing

Bug reports, corrections and new sources are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). To report a
vulnerability, see [SECURITY.md](SECURITY.md).

## License

The code is under the [GNU AGPL v3.0](LICENSE): you may use, change and share it, and if you put a modified version
online, you must offer its source code to its users.

The logos of the events, the lists in `sources/` and the data of other projects are not covered by this license: see
[NOTICE.md](NOTICE.md).
