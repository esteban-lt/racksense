**English** | [Español](README.es.md)

# RackSense · Web

Web app to monitor the racks in real time and manage them: rack status, tilt, impacts, alarms, node controls and a 3D model of each rack. It talks directly to the ThingsBoard Cloud API; there is no backend of its own. The UI is in Spanish.

Built with React 19, Vite, TypeScript, TanStack Query and Table, React Hook Form + Zod, Tailwind + shadcn, Recharts and three.js (React Three Fiber).

## Features

- **Login** with a ThingsBoard account.
- **Dashboard:** rack counts by status plus unacknowledged alarms, impacts in the last 24 h, online nodes and racks out of service; a "needs attention" list; the latest badge reads across all racks; a card per rack (or a table) with its tilt, last-hour sparkline, service state, pending change and temperature/humidity; current tilt per rack and alarms per day for the last 7 days; recent alarms; and node health (signal, firmware, calibration, rack).
- **Racks:** table with search and filters, and a form to create and edit racks (name, location and RFID tag UID).
- **Rack detail:**
  - 3D model that leans with the reported tilt and sways after an impact;
  - current status, tilt, vibration and signal;
  - tilt, vibration and impact charts for the last 1 h, 6 h, 24 h or 7 days;
  - service state, with a dialog to request a change and a countdown while the node waits for a badge;
  - node controls: buzzer on/off, silence the alarm, calibrate and assign the rack tag;
  - editable thresholds, validated with the same limits the firmware accepts;
  - rack alarms;
  - RFID badge reads and service state changes of the last 30 days, with the operator's name and a shortcut to register an unknown badge.
- **3D model editor:** levels, uprights, size, sensor position, cargo and colors. The model is saved in the rack's `model_config` attribute.
- **Devices:** node list with connection, assigned rack, MAC, IP, firmware and last activity.
- **Alarms:** table with filters by status, severity, rack and dates; acknowledge and delete one or several at once. A toast appears when a new alarm arrives.
- **Operators:** name, badge UID and date added of each operator; add, rename and remove. The list is sent to every node, and the page shows the nodes that don't have the current one, with a button to sync them.
- **Excel export:** the alarms (every page that matches the filters) and the RFID activity of a rack, as `.xlsx` with real dates and the header row frozen.
- Light and dark theme.

## How it works

- **API:** an Axios client adds the JWT to every request. On a 401 it refreshes the token once and retries; if that fails, it goes back to the login. The tokens are kept in `localStorage`.
- **Real time:** a single WebSocket to ThingsBoard serves every live subscription (telemetry, attributes and alarms). It reconnects with exponential backoff and closes when nothing is subscribed. While it is connected, the queries refetch every 5 minutes as a safety net; without it, every 30 seconds.
- **Offline nodes:** a node counts as offline when ThingsBoard reports it inactive or when its last status is more than 20 seconds old (it publishes every 5 s). The live views check it again every 5 seconds while the WebSocket is connected, so an unplugged node shows up as offline in about 20 seconds.
- **Operators:** each node stores the list twice: `operators` (server attribute, with the names; it never reaches the node) and `operator_uids` (shared attribute, only the UIDs, which the node validates offline). An empty list is saved as an empty value, because the node ignores deleted attributes and would keep its cached badges. The list is limited to 10 operators.
- **Racks and nodes:** a rack is linked to the node whose `rack_uid` matches the rack's `rfid_uid`. Nodes without a rack show up in the dashboard's node health card so they can be assigned.
- **Node commands:** sent as two-way RPC. Commands that take time (service change, calibration, tag assignment) reply right away; the app follows the result through the node's attributes over the WebSocket.

## Getting started

Requires [Bun](https://bun.sh).

```bash
cp .env.template .env
bun install
bun run dev
```

| Variable | Description |
| --- | --- |
| `VITE_TB_API_URL` | ThingsBoard URL (default `https://thingsboard.cloud`) |

## Scripts

| Script | Description |
| --- | --- |
| `bun run dev` | Development server |
| `bun run build` | Type check and production build in `dist/` |
| `bun run preview` | Serve the build locally |
| `bun run lint` | Lint with oxlint |
| `bun run test` | Unit tests with Vitest |

## Structure

```
src/
├── app/           # one folder per feature (auth, dashboard, racks, devices, alarms, operators)
│   └── <feature>/ # actions/, api/, components/, hooks/, interfaces/, schemas/
├── components/    # shared components; ui/ holds the shadcn components
├── interfaces/    # shared types
├── layouts/       # app layout with the sidebar
├── lib/           # shared logic (rack status, service states, utils)
├── router/        # routes
└── services/api/  # ThingsBoard REST client, session and WebSocket
test/              # mirrors src/
```

Each feature splits its code into `api/` (raw HTTP calls), `actions/` (map the responses to the app models), `hooks/` (TanStack Query) and `components/`.

## Docker

The image runs the tests, builds the app and serves it with nginx.

```bash
docker build -t racksense-web .
docker run --rm -p 8080:80 racksense-web
```

The app is then available at http://localhost:8080.

- Another ThingsBoard instance: `docker build --build-arg VITE_TB_API_URL=https://my-thingsboard.com -t racksense-web .`
- The port comes from the `PORT` variable (default `80`): `docker run --rm -e PORT=3000 -p 3000:3000 racksense-web`

## Deploy

**Render with Docker:** New → Web Service → this repository, Root Directory `web`, Runtime Docker. Optionally add `VITE_TB_API_URL` as an environment variable. Every push to `main` deploys again.

**Render as a Static Site (no Docker):** Root Directory `web`, Build Command `bun install && bun run build`, Publish Directory `dist`, and a Rewrite rule `/*` → `/index.html` so page reloads on routes like `/racks/123` work.

Pull requests that touch `web/` run lint, tests and build on GitHub Actions.
