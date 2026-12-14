const notesGrid = document.querySelector("#notesGrid");
const searchInput = document.querySelector("#searchInput");
const noteDialog = document.querySelector("#noteDialog");
const noteForm = document.querySelector("#noteForm");
const answerPanel = document.querySelector("#answerPanel");
let editingId = null;
let requestSequence = 0;
let toastTimer;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

function showToast(message) {
  const toast = document.querySelector("#errorToast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 4500);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  let payload;
  try { payload = await response.json(); } catch { payload = {}; }
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return payload;
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(value));
}

function renderNotes(notes) {
  document.querySelector("#noteCount").textContent = notes.length;
  document.querySelector("#notesHeading").textContent = searchInput.value.trim()
    ? `Search results (${notes.length})` : "Your notes";
  notesGrid.innerHTML = notes.map((note) => `
    <article class="note-card" data-id="${note.id}" tabindex="0" role="button" aria-label="Edit ${escapeHtml(note.title)}">
      <div class="note-meta"><span class="note-kind">✦ &nbsp;NOTE</span><span>${formatDate(note.updated_at)}</span></div>
      <h3>${escapeHtml(note.title)}</h3>
      <div class="note-preview">${escapeHtml(note.content)}</div>
      <div class="tag-list">${note.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}</div>
    </article>
  `).join("");
  const empty = document.querySelector("#emptyState");
  empty.classList.toggle("hidden", notes.length > 0);
  if (!notes.length && searchInput.value.trim()) {
    document.querySelector("#emptyTitle").textContent = "No notes found.";
    document.querySelector("#emptyText").textContent = "Try another search, or save this thought as a new note.";
  } else {
    document.querySelector("#emptyTitle").textContent = "Your brain is ready when you are.";
    document.querySelector("#emptyText").textContent = "Save a thought, a link, or something you don't want to forget.";
  }
}

async function loadNotes() {
  const sequence = ++requestSequence;
  try {
    const data = await api(`/api/notes?q=${encodeURIComponent(searchInput.value)}`);
    if (sequence === requestSequence) renderNotes(data.notes);
  } catch (error) {
    showToast(error.message);
  }
}

function openNewNote() {
  editingId = null;
  noteForm.reset();
  document.querySelector("#dialogEyebrow").textContent = "CAPTURE A THOUGHT";
  document.querySelector("#dialogTitle").textContent = "A new note";
  document.querySelector("#saveNoteButton").textContent = "Save note";
  document.querySelector("#deleteNoteButton").classList.add("hidden");
  noteDialog.showModal();
  document.querySelector("#noteTitle").focus();
}

async function openNote(id) {
  try {
    const { note } = await api(`/api/notes/${id}`);
    editingId = note.id;
    document.querySelector("#noteTitle").value = note.title;
    document.querySelector("#noteContent").value = note.content;
    document.querySelector("#noteTags").value = note.tags.join(", ");
    document.querySelector("#dialogEyebrow").textContent = "YOUR NOTE";
    document.querySelector("#dialogTitle").textContent = "Make it yours";
    document.querySelector("#saveNoteButton").textContent = "Save changes";
    document.querySelector("#deleteNoteButton").classList.remove("hidden");
    noteDialog.showModal();
  } catch (error) {
    showToast(error.message);
  }
}

notesGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".note-card");
  if (card) openNote(card.dataset.id);
});
notesGrid.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest(".note-card");
  if (card) { event.preventDefault(); openNote(card.dataset.id); }
});

noteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = {
    title: document.querySelector("#noteTitle").value,
    content: document.querySelector("#noteContent").value,
    tags: document.querySelector("#noteTags").value
  };
  const button = document.querySelector("#saveNoteButton");
  button.disabled = true;
  try {
    await api(editingId ? `/api/notes/${editingId}` : "/api/notes", {
      method: editingId ? "PUT" : "POST", body: JSON.stringify(data)
    });
    noteDialog.close();
    await loadNotes();
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#deleteNoteButton").addEventListener("click", async () => {
  if (!editingId || !window.confirm("Delete this note permanently?")) return;
  try {
    await api(`/api/notes/${editingId}`, { method: "DELETE" });
    noteDialog.close();
    await loadNotes();
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelector("#closeDialog").addEventListener("click", () => noteDialog.close());
document.querySelector("#newNoteButton").addEventListener("click", openNewNote);
document.querySelector("#emptyNewButton").addEventListener("click", openNewNote);
document.querySelector("#allNotesButton").addEventListener("click", () => {
  searchInput.value = "";
  document.querySelector("#pageLabel").textContent = "All notes";
  loadNotes();
});

let searchTimer;
searchInput.addEventListener("input", () => {
  document.querySelector("#pageLabel").textContent = searchInput.value.trim() ? "Search" : "All notes";
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadNotes, 160);
});
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === "Escape" && noteDialog.open) noteDialog.close();
});

document.querySelector("#askForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = document.querySelector("#questionInput").value.trim();
  if (!question) return;
  const button = document.querySelector("#askButton");
  button.disabled = true;
  answerPanel.classList.remove("hidden", "answer-error");
  answerPanel.textContent = "Thinking from your notes…";
  try {
    const data = await api("/api/ask", { method: "POST", body: JSON.stringify({ question }) });
    answerPanel.textContent = data.answer;
    if (data.sources.length) {
      const sourceList = document.createElement("div");
      sourceList.className = "source-list";
      sourceList.innerHTML = data.sources.map((source) =>
        `<span class="source-chip">[${source.number}] ${escapeHtml(source.title)}</span>`
      ).join("");
      answerPanel.append(sourceList);
    }
    if (!data.model) answerPanel.classList.add("answer-error");
  } catch (error) {
    answerPanel.textContent = error.message;
    answerPanel.classList.add("answer-error");
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#todayLabel").textContent =
  new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
loadNotes();
