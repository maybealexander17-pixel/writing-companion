"use strict";

const assignments = [
  {
    id: "two-text-essay",
    title: "The two-text essay",
    description: "Plan a Part 1 essay that weighs arguments from two short texts.",
    letter: {
      title: "You found the thread",
      body: "Your double spotted where both authors agreed, then used their disagreement to shape the essay. His outline finally has an argument of its own."
    }
  },
  {
    id: "magazine-review",
    title: "The magazine review",
    description: "Write a Part 2 review with a clear recommendation for its readers.",
    letter: {
      title: "A review worth reading",
      body: "He kept the detail about the cinema’s one squeaky seat. It tells readers more about the place than another paragraph of praise."
    }
  },
  {
    id: "timed-rewrite",
    title: "The timed rewrite",
    description: "Rework a practice answer and leave time to check the ending.",
    letter: {
      title: "Time left to read it back",
      body: "He finished with a few minutes to spare, reread the question, and cut two sentences that had wandered off topic. The ending finally earns its place."
    }
  }
];

const repeatTasks = [
  {
    id: "transformation-drill",
    title: "The transformation drill",
    description: "Practise expressing the same meaning with a different structure.",
    receipt: "He added two tricky transformations to tomorrow’s warm-up."
  },
  {
    id: "recommendation-report",
    title: "The recommendation report",
    description: "Turn a set of observations into clear findings and a recommendation.",
    receipt: "The recommendation is ready, and each point now has a reason behind it."
  },
  {
    id: "speaking-rehearsal",
    title: "The speaking rehearsal",
    description: "Rehearse a point of view aloud and develop it with an example.",
    receipt: "He tried the answer aloud twice. The second version made the point without sounding rehearsed."
  }
];

const catalog = {
  outfit: {
    label: "Outfits",
    items: [
      { id: "everyday", name: "Desk sweater", threshold: 0 },
      { id: "hoodie", name: "Blue hoodie", threshold: 20 },
      { id: "varsity", name: "Varsity jacket", threshold: 40 }
    ]
  },
  room: {
    label: "Rooms",
    items: [
      { id: "window", name: "Window desk", threshold: 0 },
      { id: "library", name: "Library loft", threshold: 30 },
      { id: "sunroom", name: "Sunroom", threshold: 50 }
    ]
  }
};
const defaultLook = { outfit: "everyday", room: "window" };
const prepTrack = "cpe";
const startMotivation = 48;
const minMotivation = 24;
const sleepAfter = 45000;
const draftNames = {
  telegram: "telegram-post",
  club: "speaking-club-announcement",
  cpe: "cpe-essay",
  previous: "previous-draft"
};
const defaultDraftId = "telegram";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const ui = Object.fromEntries([
  "companion", "writer-status", "assignment-stage", "assignment-title", "assignment-description",
  "assignment-progress", "assignment-percent", "mode-write", "mode-timer", "setup", "goal-field",
  "word-goal", "duration-field", "start", "active-session", "session-metric", "end-early", "finish",
  "draft-panel", "draft-kind", "draft", "word-count", "copy", "download", "timer-panel", "timer-heading", "clock",
  "timer-help", "storage-text", "feedback", "open-notes", "notes-dialog", "notes-heading", "letters",
  "end-dialog", "pixel-room", "exam-odds", "odds-percent", "motivation", "motivation-percent",
  "open-customize", "customize-dialog", "customize-progress", "customize-items", "customize-status"
].map(id => [id, document.getElementById(id)]));

const roomPath = new URL(".", location.href).pathname;
const databaseName = `writing-companion:${roomPath}`;
const emptyDrafts = () => ({ telegram: "", club: "", cpe: "" });
const newRoom = () => ({ drafts: emptyDrafts(), selectedDraft: defaultDraftId, session: null, completed: [] });
let state = newRoom();
let database;
let changes;
let ready = false;
let mode = "write";
let pendingAction = false;
let pendingDraftWrites = 0;
let draftSaveFailed = false;
let editorDraftId = defaultDraftId;
let draftWords = 0;
let idleSince = Date.now();
let tapUntil = 0;
let tapFrame = 0;
let tapTimeout;
let lastScene = "";
let feedbackTimeout;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("room");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function restoreRoom(data) {
  if (!data) return newRoom();
  if (!data.drafts) {
    data.drafts = emptyDrafts();
    const activeWriting = data.session?.mode === "write";
    const hasPreviousDraft = Boolean(data.draft) || activeWriting;
    data.selectedDraft = hasPreviousDraft ? "previous" : defaultDraftId;
    if (hasPreviousDraft) data.drafts.previous = data.draft ?? "";
    if (activeWriting) data.session.draftId = data.selectedDraft;
    delete data.draft;
  }
  return data;
}

// Read, validate, and commit session changes in a single transaction across tabs.
function accessRoom(change) {
  if (!database) {
    const data = structuredClone(state);
    return Promise.resolve({ data, result: change?.(data) });
  }

  return new Promise((resolve, reject) => {
    const transaction = database.transaction("room", change ? "readwrite" : "readonly");
    const store = transaction.objectStore("room");
    const request = store.get("state");
    let data;
    let result;

    request.onsuccess = () => {
      data = restoreRoom(request.result);
      if (change) {
        result = change(data);
        if (result !== false) store.put(data, "state");
      }
    };
    transaction.oncomplete = () => resolve({ data, result });
    transaction.onabort = () => reject(transaction.error ?? new Error("Local storage was interrupted."));
  });
}

function syncDraft() {
  if (pendingDraftWrites || draftSaveFailed) return;
  editorDraftId = state.session?.draftId ?? state.selectedDraft;
  const saved = state.drafts[editorDraftId];
  if (ui.draft.value !== saved) {
    ui.draft.value = saved;
    draftWords = countWords(saved);
  }
}

function applyState(data) {
  const previousSession = state.session?.id;
  state = data;
  if (state.session) {
    mode = state.session.mode;
    if (ui["notes-dialog"].open) ui["notes-dialog"].close();
    if (ui["customize-dialog"].open) ui["customize-dialog"].close();
  }
  if (previousSession !== state.session?.id) {
    idleSince = state.session?.lastEditAt ?? state.session?.startedAt ?? Date.now();
    tapUntil = 0;
  }
  syncDraft();
  render();
  if (ui["customize-dialog"].open) updateCatalog();
}

async function changeRoom(change) {
  const { data, result } = await accessRoom(change);
  applyState(data);
  if (result !== false) changes?.postMessage("updated");
  return result;
}

async function refreshRoom() {
  if (!database || !ready) return;
  try {
    const { data } = await accessRoom();
    applyState(data);
  } catch {
    feedback("Couldn’t read this device’s saved session.");
  }
}

function countWords(value) {
  return (value.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:[’'\-][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu) ?? []).length;
}

function assignmentFor(index) {
  return assignments[index] ?? repeatTasks[(index - assignments.length) % repeatTasks.length];
}

function duration() {
  return Number(ui.setup.elements.minutes.value);
}

function getProgress(session, words, now = Date.now()) {
  if (!session) return { fraction: 0, eligible: false };

  if (session.mode === "write") {
    const gain = Math.max(0, words - session.baseline);
    return { fraction: Math.min(1, gain / session.goal), eligible: gain >= session.goal, gain };
  }

  const total = session.endAt - session.startedAt;
  const remaining = Math.min(total, Math.max(0, session.endAt - now));
  return { fraction: 1 - remaining / total, eligible: remaining === 0, remaining };
}

function text(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function practiceCount(data) {
  return data.completed.filter(item => item.track === prepTrack).length;
}

function savedOdds(index) {
  return Math.min(100, 10 + index * 10);
}

function writingMotivation(session, now) {
  const quietMs = now - (session.lastEditAt ?? session.startedAt ?? idleSince);
  const lost = Math.floor(Math.max(0, quietMs - sleepAfter) / 5000) * 2;
  return Math.max(minMotivation, (session.motivation ?? startMotivation) - lost);
}

function recordFocus(session, now, countsAsTyping) {
  if (session?.mode !== "write" || now < (session.startedAt ?? 0)) return;
  if (session.lastEditAt > now) return;

  let motivation = writingMotivation(session, now);
  // A run needs repeated edits. A single paste can move the word goal but cannot build a run.
  if (!countsAsTyping || !session.runStartedAt || now - session.lastEditAt > 5000) {
    session.runStartedAt = countsAsTyping ? now : null;
    session.lastBoostAt = now;
  } else if (now - session.lastBoostAt >= 900) {
    motivation = Math.min(100, motivation + 4);
    session.lastBoostAt = now;
  }
  session.lastEditAt = now;
  session.motivation = motivation;
}

function renderCompanion(session, progress, index, now) {
  const look = state.look ?? defaultLook;
  const lastActivity = Math.max(idleSince, session?.lastEditAt ?? session?.startedAt ?? 0);
  const quiet = now - lastActivity >= sleepAfter;
  const timed = session?.mode === "timer" && !progress.eligible;
  const motion = timed ? "timed" : now < tapUntil ? "typing"
    : quiet && session?.mode !== "timer" ? "sleeping"
    : progress.eligible ? "ready" : "thinking";
  const status = { typing: "Typing", timed: "Studying", sleeping: "Asleep", ready: "Task ready", thinking: session ? "Thinking" : "At his desk" };
  ui.companion.dataset.motion = motion;
  text(ui["writer-status"], status[motion]);

  const motivation = session?.mode === "write" ? writingMotivation(session, now)
    : session ? Math.round(startMotivation + progress.fraction * 40)
    : quiet ? minMotivation : startMotivation;
  const saved = savedOdds(index);
  const boost = session ? Math.round((motivation - minMotivation) / 6) : 0;
  const odds = saved === 100 ? saved : Math.min(99, saved + boost);
  ui.motivation.value = motivation;
  ui["exam-odds"].value = odds;
  text(ui["motivation-percent"], `${motivation}%`);
  text(ui["odds-percent"], `${odds}%`);

  const reduced = reducedMotion.matches;
  const pose = timed && !reduced ? (now % 1700 < 630 ? "typing" : "thinking") : motion;
  const frame = reduced ? 0 : motion === "typing" ? tapFrame
    : pose === "sleeping" ? Math.floor(now / 800) % 2
    : pose === "typing" ? Math.floor(now / 165) % 2
    : Number(pose === "thinking" && now % 4100 < 165);
  const key = `${look.room}:${look.outfit}:${pose}:${frame}:${reduced}`;
  if (key !== lastScene) {
    paintPixelRoom(ui["pixel-room"], look.room, look.outfit, reduced && pose === "typing" ? "thinking" : pose, frame, reduced);
    const room = catalog.room.items.find(item => item.id === look.room);
    const outfit = catalog.outfit.items.find(item => item.id === look.outfit);
    ui["pixel-room"].setAttribute("aria-label", `Your pixel double in the ${room.name.toLowerCase()}, wearing his ${outfit.name.toLowerCase()}.`);
    lastScene = key;
  }
}

function render() {
  const session = state.session;
  const now = Date.now();
  const progress = getProgress(session, draftWords, now);
  const inTimer = mode === "timer";
  const index = practiceCount(state);
  const assignment = assignmentFor(index);
  const percent = progress.eligible ? 100 : Math.floor(progress.fraction * 100);

  text(ui["assignment-stage"], index < assignments.length ? `Practice task ${index + 1} of ${assignments.length}` : "CPE practice");
  text(ui["assignment-title"], assignment.title);
  text(ui["assignment-description"], assignment.description);
  ui["assignment-progress"].value = percent;
  text(ui["assignment-percent"], `${percent}%`);
  renderCompanion(session, progress, index, now);

  ui["mode-write"].setAttribute("aria-pressed", String(!inTimer));
  ui["mode-timer"].setAttribute("aria-pressed", String(inTimer));
  ui["mode-write"].disabled = !ready || pendingAction || Boolean(session && inTimer);
  ui["mode-timer"].disabled = !ready || pendingAction || Boolean(session && !inTimer);
  ui.setup.hidden = Boolean(session);
  ui["goal-field"].hidden = inTimer;
  ui["word-goal"].disabled = !ready || inTimer || Boolean(session);
  ui["duration-field"].hidden = !inTimer;
  ui["duration-field"].disabled = !ready || !inTimer || Boolean(session);
  ui.start.disabled = !ready || pendingAction;
  text(ui.start, inTimer ? "Start timer" : "Start writing");

  ui["active-session"].hidden = !session;
  ui["end-early"].disabled = pendingAction;
  ui["end-early"].hidden = Boolean(session?.mode === "timer" && progress.eligible);
  ui.finish.hidden = !progress.eligible;
  ui.finish.disabled = pendingAction;
  if (session?.mode === "write") {
    text(ui["session-metric"], `${progress.gain} / ${session.goal} new words`);
  } else if (session) {
    text(ui["session-metric"], progress.eligible ? "Time is up" : `${session.minutes}-minute session`);
  }

  ui["draft-panel"].hidden = inTimer;
  ui["timer-panel"].hidden = !inTimer;
  ui.draft.disabled = !ready;
  const draftPicker = ui["draft-kind"];
  const previousOption = draftPicker.querySelector('[value="previous"]');
  previousOption.hidden = previousOption.disabled = !Object.hasOwn(state.drafts, "previous");
  draftPicker.value = editorDraftId;
  draftPicker.disabled = !ready || pendingAction || draftSaveFailed || Boolean(session);
  text(ui["word-count"], `${draftWords} ${draftWords === 1 ? "word" : "words"}`);
  ui.copy.disabled = ui.download.disabled = !ui.draft.value;
  ui["open-notes"].hidden = Boolean(session);
  ui["open-notes"].disabled = !ready;
  ui["open-customize"].disabled = !ready || Boolean(session);

  if (inTimer) {
    const seconds = Math.ceil((session ? progress.remaining : duration() * 60000) / 1000);
    const minutes = Math.floor(seconds / 60);
    text(ui.clock, `${minutes}:${String(seconds % 60).padStart(2, "0")}`);
    text(ui["timer-heading"], progress.eligible ? "Welcome back" : "A little time to write");
    text(ui["timer-help"], progress.eligible ? "Finish when you’re ready to log the study task."
      : session ? "Switch apps and come back when the timer ends."
      : "Start the timer, then switch to your writing app.");
  }
}

function feedback(message) {
  clearTimeout(feedbackTimeout);
  text(ui.feedback, message);
  feedbackTimeout = setTimeout(() => text(ui.feedback, ""), 4500);
}

function storageStatus() {
  text(ui["storage-text"], !database ? "Local saving is unavailable in this browser."
    : draftSaveFailed ? "Your latest draft edit couldn’t be saved."
    : "Drafts and progress are saved on this device.");
}

async function saveDraft(event) {
  const draft = ui.draft.value;
  const draftId = editorDraftId;
  draftWords = countWords(draft);
  const editedAt = Date.now();
  const countsAsTyping = /^(insertText|insertCompositionText|insertLineBreak|insertParagraph|deleteContentBackward|deleteContentForward)$/.test(event.inputType);
  idleSince = editedAt;
  tapFrame = 1 - tapFrame;
  tapUntil = editedAt + 165;
  clearTimeout(tapTimeout);
  tapTimeout = setTimeout(render, 165);
  pendingDraftWrites += 1;
  render();
  try {
    await changeRoom(data => {
      data.drafts[draftId] = draft;
      if (data.session?.draftId === draftId) recordFocus(data.session, editedAt, countsAsTyping);
    });
    draftSaveFailed = false;
  } catch {
    draftSaveFailed = true;
  } finally {
    pendingDraftWrites -= 1;
    syncDraft();
    render();
    storageStatus();
  }
}

async function sessionAction(change, onSuccess) {
  if (pendingAction) return;
  pendingAction = true;
  render();
  let result = false;
  try {
    result = await changeRoom(change);
  } catch {
    feedback("Couldn’t save the session. Please try again.");
  } finally {
    pendingAction = false;
    render();
  }
  if (result !== false) onSuccess?.(result);
}

ui.setup.addEventListener("submit", event => {
  event.preventDefault();
  if (!ready || state.session || pendingAction) return;
  const nextMode = mode;
  const draftId = editorDraftId;
  const goal = ui["word-goal"].valueAsNumber;
  const minutes = duration();
  if (nextMode === "write" && draftSaveFailed) {
    feedback("Edit the draft to retry saving before starting.");
    return;
  }
  const id = self.crypto.randomUUID?.() ?? Array.from(self.crypto.getRandomValues(new Uint32Array(4))).join("-");
  if (nextMode === "write") ui.draft.focus({ preventScroll: true });

  void sessionAction(data => {
    if (data.session) return false;
    const startedAt = Date.now();
    const settings = nextMode === "write"
      ? { draftId, baseline: countWords(data.drafts[draftId]), goal }
      : { minutes, endAt: startedAt + minutes * 60000 };
    if (nextMode === "write") data.selectedDraft = draftId;
    data.session = { id, mode: nextMode, startedAt, ...settings };
  });
});

ui.finish.addEventListener("click", () => {
  const id = state.session?.id;
  if (!id) return;
  if (state.session.mode === "write" && draftSaveFailed) {
    feedback("Edit the draft to retry saving before finishing.");
    return;
  }
  void sessionAction(data => {
    const session = data.session;
    if (session?.id !== id || data.completed.some(item => item.sessionId === id)) return false;
    const words = session.mode === "write" ? countWords(data.drafts[session.draftId]) : 0;
    if (!getProgress(session, words).eligible) return false;

    const index = practiceCount(data);
    const assignment = assignmentFor(index);
    const previousOdds = savedOdds(index);
    const odds = savedOdds(index + 1);
    const unlocked = Object.values(catalog).flatMap(group => group.items)
      .filter(item => item.threshold > previousOdds && item.threshold <= odds)
      .map(item => item.name);
    const milestone = previousOdds < 100 && odds === 100;
    const completion = {
      sessionId: id,
      track: prepTrack,
      odds,
      unlocked,
      milestone,
      assignmentId: assignment.id,
      assignment: assignment.title,
      letter: assignment.letter ?? null,
      receipt: assignment.receipt ?? null
    };
    data.completed.push(completion);
    data.session = null;
    return completion;
  }, showNotes);
});

let cancelSessionId;
ui["end-early"].addEventListener("click", () => {
  cancelSessionId = state.session?.id;
  ui["end-dialog"].returnValue = "";
  ui["end-dialog"].showModal();
});

ui["end-dialog"].addEventListener("close", () => {
  if (ui["end-dialog"].returnValue !== "end" || !cancelSessionId) return;
  const id = cancelSessionId;
  void sessionAction(data => {
    if (data.session?.id !== id) return false;
    if (data.session.mode === "timer" && getProgress(data.session, 0).eligible) return false;
    data.session = null;
  }, () => {
    feedback("Session ended. Your draft is still here.");
    ui.start.focus();
  });
});

function showNotes(completion) {
  if (state.session || ui["notes-dialog"].open) return;
  if (ui["end-dialog"].open) ui["end-dialog"].close();
  const letters = completion ? [completion] : state.completed.filter(item => item.track === prepTrack || item.letter).reverse();
  text(ui["notes-heading"], completion?.milestone ? "Perfect mock score" : completion ? "Practice complete" : "Study log");
  ui.letters.replaceChildren();

  if (!letters.length) {
    const empty = document.createElement("p");
    empty.textContent = "Finish a session to add your first CPE practice note.";
    ui.letters.append(empty);
  }

  for (const item of letters) {
    const article = document.createElement("article");
    article.className = "letter";
    const title = document.createElement("h3");
    title.textContent = item.letter?.title ?? item.assignment;
    const body = document.createElement("p");
    body.textContent = item.letter?.body ?? item.receipt;
    const signature = document.createElement("p");
    signature.className = "letter-signature";
    signature.textContent = item.track === prepTrack ? `${item.odds}% saved in-game odds` : "Mara, editor of The Lantern";
    article.append(title, body, signature);
    if (item.milestone) {
      const result = document.createElement("p");
      result.className = "reward-unlock";
      result.textContent = "Your double earned full marks on his final mock exam.";
      article.append(result);
    }
    if (item.unlocked?.length) {
      const reward = document.createElement("p");
      reward.className = "reward-unlock";
      reward.textContent = `${item.unlocked.join(" and ")} unlocked.`;
      article.append(reward);
    }
    ui.letters.append(article);
  }

  ui["notes-dialog"].showModal();
}

function buildCatalog() {
  for (const [type, group] of Object.entries(catalog)) {
    const heading = document.createElement("h3");
    heading.className = "catalog-heading";
    heading.textContent = group.label;
    const grid = document.createElement("div");
    grid.className = "catalog-grid";
    for (const item of group.items) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "catalog-card";
      card.dataset.type = type;
      card.dataset.item = item.id;
      const preview = document.createElement("canvas");
      preview.width = 176;
      preview.height = 100;
      preview.setAttribute("aria-hidden", "true");
      paintPixelRoom(preview, type === "room" ? item.id : defaultLook.room, type === "outfit" ? item.id : defaultLook.outfit);
      if (type === "outfit") {
        const context = preview.getContext("2d");
        if (context) {
          context.imageSmoothingEnabled = false;
          context.drawImage(preview, 72, 26, 88, 50, 0, 0, 176, 100);
        }
      }
      const name = document.createElement("strong");
      name.textContent = item.name;
      card.append(preview, name, document.createElement("span"));
      grid.append(card);
    }
    ui["customize-items"].append(heading, grid);
  }
}

function updateCatalog() {
  const odds = savedOdds(practiceCount(state));
  const look = state.look ?? defaultLook;
  text(ui["customize-progress"], `${odds}% saved in-game odds`);
  for (const card of ui["customize-items"].querySelectorAll(".catalog-card")) {
    const { type, item: id } = card.dataset;
    const item = catalog[type].items.find(option => option.id === id);
    const selected = look[type] === id;
    card.disabled = odds < item.threshold;
    card.setAttribute("aria-pressed", String(selected));
    text(card.lastElementChild, selected ? "In use" : card.disabled ? `Unlocks at ${item.threshold}%` : "Available");
  }
}

ui["open-customize"].addEventListener("click", () => {
  if (state.session) return;
  updateCatalog();
  text(ui["customize-status"], "");
  ui["customize-dialog"].showModal();
});

ui["customize-items"].addEventListener("click", event => {
  const card = event.target.closest(".catalog-card");
  if (!card || card.disabled) return;
  const { type, item: id } = card.dataset;
  const item = catalog[type].items.find(option => option.id === id);
  void sessionAction(data => {
    if (data.session || savedOdds(practiceCount(data)) < item.threshold) return false;
    data.look = { ...(data.look ?? defaultLook), [type]: id };
  }, () => text(ui["customize-status"], `${item.name} selected.`));
});

ui["open-notes"].addEventListener("click", () => showNotes());
ui["notes-dialog"].addEventListener("close", () => {
  if (!state.session) ui["open-notes"].focus();
});

ui["mode-write"].addEventListener("click", () => {
  mode = "write";
  render();
});
ui["mode-timer"].addEventListener("click", () => {
  mode = "timer";
  render();
});
ui["duration-field"].addEventListener("change", render);
ui["draft-kind"].addEventListener("change", event => {
  const draftId = event.target.value;
  void sessionAction(data => {
    if (data.session || draftSaveFailed || !Object.hasOwn(data.drafts, draftId)) return false;
    data.selectedDraft = draftId;
  }, () => ui["draft-kind"].focus({ preventScroll: true }));
});
ui.draft.addEventListener("input", event => { void saveDraft(event); });

ui.copy.addEventListener("click", async () => {
  try {
    if (!navigator.clipboard) throw new Error("Clipboard API unavailable");
    await navigator.clipboard.writeText(ui.draft.value);
    feedback("Draft copied.");
  } catch {
    ui.draft.select();
    if (document.execCommand("copy")) feedback("Draft copied.");
    else feedback("The draft is selected. Use your device’s Copy command.");
  }
});

ui.download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([ui.draft.value], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${draftNames[editorDraftId]}.txt`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  feedback("Draft export prepared.");
});

function onReturn() {
  render();
  void refreshRoom();
}

window.addEventListener("focus", onReturn);
window.addEventListener("pageshow", onReturn);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") onReturn();
});
setInterval(() => {
  if (!document.hidden) render();
}, 165);
reducedMotion.addEventListener("change", render);

async function startRoom() {
  try {
    database = await openDatabase();
    const { data } = await accessRoom();
    applyState(data);
    if ("BroadcastChannel" in window) {
      changes = new BroadcastChannel(databaseName);
      changes.onmessage = () => { void refreshRoom(); };
    }
  } catch {
    database?.close();
    database = undefined;
  }
  ready = true;
  storageStatus();
  render();
}

buildCatalog();
void startRoom();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    feedback("Offline reopening is unavailable in this browser.");
  });
}
