import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

test("saved jobs can be added once, listed after reload, and removed", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "job-board-"));
  const savedPath = join(directory, "saved-jobs.json");
  let server = createApp({ savedPath });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    if (server.listening) {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
    await rm(directory, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${server.address().port}`;
  const postSaved = (jobId) => fetch(`${base}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId }),
  });

  const duplicateSaves = await Promise.all([postSaved("j1"), postSaved("j1")]);
  assert.ok(duplicateSaves.every((response) => response.status === 200));
  let saved = await fetch(`${base}/api/saved`).then((response) => response.json());
  assert.deepEqual(saved.map((job) => job.id), ["j1"]);

  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  server = createApp({ savedPath });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const restartedBase = `http://127.0.0.1:${server.address().port}`;

  saved = await fetch(`${restartedBase}/api/saved`).then((response) => response.json());
  assert.deepEqual(saved.map((job) => job.id), ["j1"]);
  assert.equal((await fetch(`${restartedBase}/api/saved/j1`, { method: "DELETE" })).status, 200);
  assert.deepEqual(await fetch(`${restartedBase}/api/saved`).then((response) => response.json()), []);
});

test("invalid saved-job requests return clear errors", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "job-board-"));
  const server = createApp({ savedPath: join(directory, "saved-jobs.json") });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${server.address().port}`;
  const unknown = await fetch(`${base}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId: "unknown" }),
  });
  assert.equal(unknown.status, 404);
  assert.deepEqual(await unknown.json(), { error: "Job not found: unknown" });

  const invalid = await fetch(`${base}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: "jobId must be a non-empty string" });
});
