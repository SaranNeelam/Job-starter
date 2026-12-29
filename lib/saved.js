import { readFile, writeFile } from "node:fs/promises";

const pendingWrites = new Map();

export async function loadSavedJobIds(path = new URL("../saved-jobs.json", import.meta.url)) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

export async function addSavedJob(path, jobId) {
  await updateSavedJobIds(path, (ids) => ids.includes(jobId) ? ids : [...ids, jobId]);
}

export async function removeSavedJob(path, jobId) {
  await updateSavedJobIds(path, (ids) => ids.filter((id) => id !== jobId));
}

async function updateSavedJobIds(path, update) {
  const key = String(path);
  const previous = pendingWrites.get(key) ?? Promise.resolve();
  const operation = previous.then(async () => {
    const ids = await loadSavedJobIds(path);
    await writeFile(path, `${JSON.stringify(update(ids), null, 2)}\n`);
  });
  const tail = operation.catch(() => {});
  pendingWrites.set(key, tail);
  try {
    await operation;
  } finally {
    if (pendingWrites.get(key) === tail) pendingWrites.delete(key);
  }
}
