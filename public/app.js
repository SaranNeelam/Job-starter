const list = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const status = document.getElementById("status");

async function request(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Request failed");
  return result;
}

function jobText(job) {
  return `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
}

function renderJob(job, parent, label, action, disabled = false) {
  const li = document.createElement("li");
  li.append(document.createTextNode(jobText(job)));
  const button = document.createElement("button");
  button.textContent = label;
  button.disabled = disabled;
  button.addEventListener("click", action);
  li.append(button);
  parent.append(li);
}

async function refreshSaved() {
  const saved = await request("/api/saved");
  const savedIds = new Set(saved.map((job) => job.id));
  savedList.replaceChildren();
  for (const job of saved) {
    renderJob(job, savedList, "Remove", async () => {
      try {
        await request(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
        status.textContent = "";
        await show(search.value);
      } catch (error) {
        status.textContent = error.message;
      }
    });
  }
  return savedIds;
}

async function show(query = "") {
  try {
    const [jobs, savedIds] = await Promise.all([
      request(`/api/jobs?q=${encodeURIComponent(query)}`),
      refreshSaved(),
    ]);
    list.replaceChildren();
    for (const job of jobs) {
      const alreadySaved = savedIds.has(job.id);
      renderJob(job, list, alreadySaved ? "Saved" : "Save", async () => {
        try {
          await request("/api/saved", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ jobId: job.id }),
          });
          status.textContent = "";
          await show(search.value);
        } catch (error) {
          status.textContent = error.message;
        }
      }, alreadySaved);
    }
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
  }
}

search.addEventListener("input", () => show(search.value));
show();
