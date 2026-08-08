// Hanna Japan — Local Print Agent
//
// This is the piece that actually turns a queued print job into a
// physical printout. It runs on a computer physically at the warehouse
// (or anywhere with access to the printer), NOT in the cloud — a
// Next.js server has no way to reach a printer sitting on a warehouse
// LAN, which is exactly why this exists as a separate script.
//
// What it does, in a loop:
//   1. Sign in as a dedicated staff account (see README for setup).
//   2. Poll the `print_jobs` table for rows with status = 'PENDING'.
//   3. Download the label/packing-slip PDF from Supabase Storage.
//   4. Send it to the configured printer via the OS print command.
//   5. Mark the job PRINTED (or FAILED, with the error, if it didn't
//      work) so staff can see the outcome from the web app.
//
// Written for macOS/Linux using CUPS (`lp`), which is how most small
// operations set up a network or USB thermal printer. On Windows,
// replace `printFile()` with an equivalent (e.g. the `pdf-to-printer`
// npm package, or shelling out to a print utility) — everything else
// in this file is platform-independent.

import { createClient } from "@supabase/supabase-js";
import { exec } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execAsync = promisify(exec);

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const PRINT_AGENT_EMAIL = process.env.PRINT_AGENT_EMAIL;
const PRINT_AGENT_PASSWORD = process.env.PRINT_AGENT_PASSWORD;
const PRINTER_NAME = process.env.PRINTER_NAME; // e.g. the CUPS queue name from `lpstat -p`
const POLL_INTERVAL_MS = Number(process.env.POLL_INTERVAL_MS ?? 10000);

for (const [name, value] of Object.entries({
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  PRINT_AGENT_EMAIL,
  PRINT_AGENT_PASSWORD,
  PRINTER_NAME,
})) {
  if (!value) {
    console.error(`Missing required env var: ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function signIn() {
  const { error } = await supabase.auth.signInWithPassword({
    email: PRINT_AGENT_EMAIL,
    password: PRINT_AGENT_PASSWORD,
  });
  if (error) {
    throw new Error(`Sign-in failed: ${error.message}`);
  }
  console.log(`Signed in as ${PRINT_AGENT_EMAIL}`);
}

async function printFile(filePath) {
  // CUPS print command. `-d` selects the named printer queue.
  await execAsync(`lp -d "${PRINTER_NAME}" "${filePath}"`);
}

async function processJob(job) {
  console.log(`Processing job ${job.id} (${job.document_type})`);

  const { data: fileData, error: downloadError } = await supabase.storage
    .from("shipping-documents")
    .download(job.document_path);

  if (downloadError) {
    await markJob(job.id, "FAILED");
    console.error(`  download failed: ${downloadError.message}`);
    return;
  }

  const tempDir = await mkdtemp(join(tmpdir(), "hanna-print-"));
  const tempFile = join(tempDir, `${job.id}.pdf`);

  try {
    const arrayBuffer = await fileData.arrayBuffer();
    await writeFile(tempFile, Buffer.from(arrayBuffer));
    await printFile(tempFile);
    await markJob(job.id, "PRINTED");
    console.log(`  printed successfully`);
  } catch (err) {
    await markJob(job.id, "FAILED");
    console.error(`  print failed: ${err.message}`);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function markJob(jobId, status) {
  await supabase
    .from("print_jobs")
    .update({ status, printed_at: status === "PRINTED" ? new Date().toISOString() : null })
    .eq("id", jobId);
}

async function pollOnce() {
  const { data: jobs, error } = await supabase
    .from("print_jobs")
    .select("*")
    .eq("status", "PENDING")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Failed to fetch pending jobs:", error.message);
    return;
  }

  for (const job of jobs ?? []) {
    await processJob(job);
  }
}

async function main() {
  await signIn();
  console.log(`Polling every ${POLL_INTERVAL_MS}ms. Printer: ${PRINTER_NAME}`);

  // Run once immediately, then on the configured interval.
  await pollOnce();
  setInterval(pollOnce, POLL_INTERVAL_MS);
}

main().catch((err) => {
  console.error("Fatal error:", err.message);
  process.exit(1);
});
