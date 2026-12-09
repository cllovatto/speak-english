# English Speaking Challenge

André's 40 speaking missions over 8 weeks, as a phone-first web app. The student writes a
short text in English for each mission, records it, and sends it to the teacher. The teacher
listens and answers with a comment and, if they like, a spoken reply. Each mission unlocks
once the audio for the one before it has been sent.

It started as a single HTML page (`index.html`, kept as it was for reference) that saved
progress in the browser. Everything now lives on the server, in SQLite.

## Running it

```sh
bun install
bun run dev        # builds the bundle, then serves on http://localhost:3000 with hot reload
```

Sign in with **1111** (student) or **2222** (teacher). Those development PINs are refused in
production. Bun loads `.env` by itself, so if it sets `STUDENT_PIN` or `TEACHER_PIN`, those
win, also in development; the first lines the server prints say which PINs are in use,
without showing the ones from `.env`.

The microphone only works over HTTPS or on `localhost`. To try it on a phone on the same
network, put the dev server behind an HTTPS tunnel (Cloudflare Tunnel, ngrok, `tailscale serve`).

## Commands

```sh
bun run dev               # build, then serve with hot reload
bun run start             # serve, without rebuilding
bun run build             # the client bundle, to dist/app.js
bun run typecheck         # bun check, the type checker
bun run lint              # bun lint (needs a Bun with the linter), then bun fmt --check
bun run fmt               # format everything
bun run test              # unit, DOM, integration, then e2e
bun run test:unit         # pure logic and rules about the source
bun run test:dom          # components under HappyDOM
bun run test:integration  # the server and SQLite over real HTTP
bun run test:e2e          # real Chrome via Bun.WebView, fake microphone, real server
bun run test:e2e:headed   # the same, in a window you can watch (needs scripts/chrome-headed.sh)
```

## How it works

| Part                                              | Where                    |
| ------------------------------------------------- | ------------------------ |
| The 40 missions (content, in the bundle)          | `src/shared/missions.ts` |
| The unlock rule and statuses, shared by both ends | `src/shared/progress.ts` |
| Every word on screen (pt-BR)                      | `src/shared/strings.ts`  |
| Request and response types                        | `src/shared/wire.ts`     |
| Server: config, SQLite, routes, sessions          | `src/server/`            |
| Page: Lit components, recorder, theme             | `src/client/`            |
| One animated scene per mission                    | `src/client/scenes.ts`   |
| The bonus game: rules, drawing, characters        | `src/client/game/`       |
| Schema                                            | `migrations/`            |

**The rules.** Mission 1 is always open. Mission N+1 opens when mission N's audio has been
sent. The student can replace a recording until the teacher gives feedback. Feedback counts
only when it has text or audio, so an empty save does not freeze the recording. The page
draws these rules and the server enforces them, from the same functions.

**Sign-in.** There is one student and one teacher, each with a PIN from the environment. A
correct PIN gets a signed, `HttpOnly`, `SameSite=Strict` cookie that lasts 30 days. Five wrong
PINs a minute from one address blocks that address for a minute.

**Links to a mission.** Every mission has an address, `#mission-1` to `#mission-40`. Opening
a mission puts its address in the address bar, ready to copy, and closing it takes it out. A
link to one opens it and scrolls to it, after signing in if needed; a locked one is shown but
stays closed, and the "pending only" filter turns off if it was hiding it. Changing the
anchor in the address bar does the same without a reload.

**Live updates.** Every signed-in page keeps a websocket open to `/api/events` (Bun's own,
no library). When the student sends an audio, or the teacher saves a comment that isn't empty
or a spoken reply, the server tells every open page, and each one reloads its progress. The
notice at the bottom of the screen, with **Ver desafio** to open that mission, comes from
comparing the progress before and after: whatever the other person changed since the page
last looked. So a message that got lost still shows up the next time the page looks, which
happens:

- on every message, from either person;
- when the connection comes back after a drop (retries after 1, 2, 5, 10, then every 30 s);
- when the tab becomes visible again or the network returns, which also checks the line;
- every 60 seconds while the tab is visible.

The page pings every 25 seconds and the server answers. A line that has been quiet for 45
seconds, or doesn't answer within 5 seconds of coming back to the tab, is dropped and
reopened at once: phones and sleeping laptops often leave a socket that looks open but is
dead. The notice closes by itself after 12 seconds. Drafts, empty comments and "seen" marks
tell nobody. Only a signed-in page from the same host can connect.

The server writes one JSON line to stdout for every connection (`live.open`, `live.close`
with its close code and how long it lasted), every refusal (`live.refused`) and every
broadcast (`live.publish`, with `delivered`: how many pages were listening). `docker logs`
shows whether a change found anyone to tell.

**Storage.** SQLite through `bun:sqlite`, in WAL mode. Audio is stored as blobs, with the
type the browser recorded (WebM/Opus on Chrome and Firefox, MP4/AAC on Safari). Migrations are
plain SQL, applied at boot and checksummed: edit an applied one and the server refuses to
start, so add a new file instead.

**Motion.** It follows Emil Kowalski's rules, the same as PRS. There are two curves in
`src/client/theme.ts`, interface motion stays under 300ms, nothing eases in, and hover is
gated to devices that hover. Every change to the page is a transition:

- the header has an entrance and a calm loop;
- each mission's card slides open, and its scene plays only while it is open;
- recorder states, messages and badges arrive with `.enter`;
- the filter folds missions away instead of removing them;
- a newly unlocked mission celebrates once.

Reduced-motion users get still scenes and instant changes. `tests/unit/motion.test.ts` checks
the rules on the source, and `tests/e2e/transitions.test.ts` checks that each change animates
in a real browser.

**The finish.** When the student sends mission 40, confetti bursts from the middle of the
screen and then a game opens over the page. Reduced-motion users skip the confetti. After that,
the toolbar's next button becomes **🏆 Play**, which opens the game again. The teacher never
gets it, and re-sending an audio after everything was sent doesn't celebrate again.

The game is a small shooter in English:

- **Controls.** On a computer the ship follows the mouse and the left button shoots. On a
  touch screen it follows the finger and fires by itself. Right-click and long-press open no menu. Invisible walls keep the ship in
  the play area; flying into one lights it up as an energy barrier, with sparks, a small
  recoil and a thud, and it keeps glowing faintly while the ship pushes against it.
- **Leaving.** Esc, the browser's Back button, or the ✕ that touch screens get. The corner
  says which.
- **Enemies.** 18 characters taken from the mission scenes (`ART` in `src/client/scenes.ts`,
  shared with the scenes). They come in 5 waves of 3 or 4 kinds each. Each row shoots its own
  way (aimed, spread, burst, rain, ring or wave), and some swoop down at the ship.
- **Hits.** One hit ends the game, and **Play again** starts from wave 1. A shot enemy
  bursts into particles in its own colours.
- **The boss.** After wave 5, a blinking WARNING!! appears first, then the rest of the
  notice, "Final Boss Zorrossauro on the way!!", blinking under it, over a WWII air-raid
  siren. Then Zorrossauro arrives, a dachshund three quarters of the screen tall. Shots
  fizzle on it. It gathers energy for 14 seconds and fires a laser across the whole screen
  that nobody survives, then the game thanks the player and shows The End.
- **Sound.** Every sound is synthesized with the Web Audio API in `src/client/game/sound.ts`;
  there are no audio files. Shots, enemy fire, explosions, the wave jingle, the air-raid siren,
  the boss charging up, the laser, game over, the ending fanfare, the wall and the confetti
  pop each have one. The 🔊 button mutes it, and the choice is remembered on that device. Browsers only
  allow sound after a tap or click, so the student's taps unlock audio once mission 40 is
  the last one left.

The rules live in `src/client/game/engine.ts` as plain functions with a seeded random
generator, so `tests/unit/game.test.ts` plays whole games without a browser. Each step lists
what happened (a shot, a hit, a fizzle), and the game window turns that list into sound. The
characters are drawn once from their SVG into canvases when the game opens, in the current
light or dark palette.

## Configuration

`config.toml` holds every value that is not a secret. The environment provides:

| Variable                     | What                                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `STUDENT_PIN`, `TEACHER_PIN` | 4 to 12 digits each, different from each other. Required in production.                  |
| `SESSION_SECRET`             | 32+ characters that sign the cookie (`openssl rand -base64 48`). Required in production. |
| `PORT`                       | Overrides `server.port`.                                                                 |
| `CONTAINER_DB_PATH`          | Overrides `database.dir`, the folder; the file name always comes from `database.file`.   |

## Deploying

`docker-compose.yml` is for production only. The two ways of running the app each have one
mode:

| Command          | `NODE_ENV`   | PINs and secret          | Database                                       |
| ---------------- | ------------ | ------------------------ | ---------------------------------------------- |
| `bun run dev`    | unset        | dev defaults (1111/2222) | `./data/speak-english.sqlite`                  |
| `docker compose` | `production` | required, from `.env`    | `/mnt/data/speak-english/speak-english.sqlite` |

On the production host:

```sh
cp .env.example .env    # then set the PINs and the secret
sudo mkdir -p /mnt/data/speak-english
sudo chown 1000:1000 /mnt/data/speak-english
docker compose up -d --build
```

The container runs as uid 1000, so the folder must be writable by it before the first start.

Two variables name the database folder, one on each side of the mount, and `config.toml`'s
`database.file` names the file inside it:

- `CONTAINER_DB_PATH` is read by the app. The image sets it to `/data`.
- `HOST_DB_PATH` is read by compose: the host folder mounted at `/data`. It defaults to
  `/mnt/data/speak-english`, so production leaves it unset.

To try the production image on a laptop, point `HOST_DB_PATH` at a scratch folder and use test
PINs:

```sh
HOST_DB_PATH=./data/compose docker compose up --build
```

Never point it at `./data` itself, where `bun run dev` keeps its database: SQLite's WAL can't
coordinate between the dev server and a container, so the two must never open the same file.

The image does not terminate TLS: put it behind the host's HTTPS or a reverse proxy, because a
phone won't use the microphone otherwise. The proxy must pass websockets through to
`/api/events` (Cloudflare does by default) and keep the `Host` header, which the server checks
against the page's origin.

The page is sent with `Cache-Control: public, no-cache, no-transform`, so a proxy such as
Cloudflare doesn't rewrite it, for example to inject its Web Analytics script, which the CSP
would block.

To back up, copy `speak-english.sqlite` from the data folder while the app is stopped, or run
`sqlite3 speak-english.sqlite ".backup backup.sqlite"` while it is running.

## Tests

Each tier is the lowest one that can prove the behaviour:

- **unit**: pure logic, plus rules read from the source (motion, no literal UI text, no "saved in
  the browser" wording);
- **DOM**: one component's rendering and events, under HappyDOM;
- **integration**: the HTTP API and SQLite;
- **e2e**: what needs a real browser, such as recording with Chrome's fake microphone, layout at
  phone widths, and whether transitions actually run.

The integration and e2e tiers start their own server on a free port, with a fresh SQLite file
and bundle in a temporary directory, so they never touch `data/`.
