# Hanna Japan — Local Print Agent

Polls Supabase for pending print jobs (queued from `/warehouse/shipments/[id]`
in the main app) and sends them to a printer physically connected at the
warehouse. This runs as its own process on a computer at the warehouse —
it is not part of the Next.js deployment and does not run in the cloud.

## Why this is separate from the web app

A cloud-hosted web app has no network path to a printer sitting on a
warehouse's local network. The only ways to bridge that gap are: (a) a
locally-running agent like this one, or (b) a printer with its own cloud
API (some commercial label printers offer this, at extra cost). This
repo implements (a), since it works with any printer a computer can
already print to.

## Setup

1. **Create a dedicated staff account for the agent.** Register a normal
   account through the web app using an email like
   `printer@yourdomain.example`, then have an admin promote it:
   ```sql
   select public.promote_to_admin('printer@yourdomain.example');
   ```
   Actually — use a `WAREHOUSE` role, not `ADMIN`, for this account,
   since the agent only needs to read/update `print_jobs` and read
   `shipping-documents`. Promote it manually instead:
   ```sql
   update public.profiles set role = 'WAREHOUSE' where email = 'printer@yourdomain.example';
   ```
   Don't reuse a real staff member's personal login for this — if the
   agent's credentials ever leak, you want to be able to disable just
   this one account.

2. **Connect the printer to this computer** and confirm it shows up in
   your OS's printer list. On macOS/Linux, run:
   ```
   lpstat -p
   ```
   and note the exact queue name — that's your `PRINTER_NAME`.

3. **Install dependencies:**
   ```
   cd local-print-agent
   npm install
   ```

4. **Configure environment:**
   ```
   cp .env.example .env
   ```
   Fill in your Supabase project URL/anon key (same values as the main
   app's `.env.local`), the agent account's email/password, and the
   printer queue name.

5. **Run it:**
   ```
   npm start
   ```
   Leave this running (as a background process, a `systemd` service, a
   `launchd` daemon, or similar — whatever your OS's standard "run this
   at startup and keep it alive" mechanism is) on the warehouse computer.

## Windows

`agent.js` calls `lp` (CUPS), which doesn't exist on Windows. Everything
else in the file — polling, downloading, marking jobs printed/failed —
is platform-independent. Replace the body of `printFile()` with a
Windows-appropriate print call, for example using the
[`pdf-to-printer`](https://www.npmjs.com/package/pdf-to-printer) npm
package:

```js
import { print } from "pdf-to-printer";

async function printFile(filePath) {
  await print(filePath, { printer: PRINTER_NAME });
}
```

## What if there's no local agent set up yet?

Nothing breaks — `/warehouse/shipments/[id]` always shows direct
download links for the label and packing slip PDFs. Staff can open
those and print through their browser's own print dialog to any
printer, including a thermal one, without this agent running at all.
The agent is what makes printing fully hands-off; it isn't required for
printing to work at all.
