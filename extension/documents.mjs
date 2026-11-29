import { earnedCredits } from "./transcript.mjs";

const status = document.getElementById("document-status");
const list = document.getElementById("saved-documents");
const inputs = [
  [document.getElementById("cv-file"), "cv"],
  [document.getElementById("transcript-files"), "transcript"],
];

async function load() {
  return (await chrome.storage.local.get("documents")).documents || [];
}

// Serialize read-modify-write operations across open settings tabs.
async function updateDocuments(change) {
  return navigator.locks.request("gradfill-documents", async () => {
    const documents = await load();
    const updated = change(documents);
    await chrome.storage.local.set({ documents: updated });
  });
}

async function render() {
  const documents = await load();
  list.replaceChildren();
  for (const doc of documents) {
    const item = document.createElement("div");
    item.className = "entry";
    const title = document.createElement("strong");
    title.textContent = (doc.kind === "cv" ? "CV: " : "Transcript: ") + doc.name;
    const detail = document.createElement("p");
    detail.className = "muted";
    detail.textContent = doc.summary;
    const label = document.createElement("label");
    label.className = "f";
    label.textContent = "Label for " + doc.name;
    const editor = document.createElement("input");
    editor.value = doc.label || "";
    editor.placeholder = "e.g. Research CV";
    editor.maxLength = 80;
    label.append(editor);
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "Save label";
    save.addEventListener("click", async () => {
      const value = editor.value.trim();
      try {
        await updateDocuments(documents => {
          const saved = documents.find(file => file.id === doc.id);
          if (!saved) throw new Error("File removed");
          saved.label = value;
          return documents;
        });
        status.textContent = "Label saved for " + doc.name + ".";
      } catch {
        status.textContent = "Could not save label. Reopen Settings to check this file.";
      }
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + doc.name);
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try {
        await updateDocuments(documents => documents.filter(saved => saved.id !== doc.id));
        await render();
      } catch {
        status.textContent = "Could not remove this file.";
        remove.disabled = false;
      }
    });
    item.append(title, detail, label, save, remove);
    list.append(item);
  }
}

async function summarizeTranscript(bytes) {
  const pdfjs = await import("./vendor/pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL("vendor/pdfjs/pdf.worker.min.mjs");
  const task = pdfjs.getDocument({
    data: bytes.slice(), isEvalSupported: false, enableXfa: false,
    standardFontDataUrl: chrome.runtime.getURL("vendor/pdfjs/standard_fonts/"),
    useWasm: false, useSystemFonts: false, disableFontFace: true,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 30) return "Enter the credit total manually for transcripts over 30 pages.";
    let text = "";
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      text += " " + content.items.map(item => item.str || "").join(" ");
      page.cleanup();
    }
    const credits = earnedCredits(text);
    if (!credits) return "No unambiguous earned-credit total found. Check the PDF and enter the value manually.";
    if (/\blafayette college\b/i.test(text)) {
      return "Overall earned credits: " + credits + " Lafayette course units (" + Number(credits) * 4 +
        " semester credit hours at Lafayette’s 4:1 equivalency). Verify which unit the portal asks for.";
    }
    return "Earned-credit total shown in the PDF: " + credits + ". Verify the unit before entering it.";
  } finally {
    await task.destroy();
  }
}

for (const [input, kind] of inputs) {
  input.addEventListener("change", async () => {
    const selected = Array.from(input.files);
    if (!selected.length) return;
    for (const [control] of inputs) control.disabled = true;
    status.textContent = "Reading selected PDFs on this device…";
    try {
      const additions = [];
      for (const file of selected) {
        if (file.size > 4 * 1024 * 1024) throw new Error("PDFs must be 4 MB or smaller.");
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-")
          throw new Error("Choose a valid PDF.");
        let summary = "";
        if (kind === "transcript") {
          try { summary = await summarizeTranscript(bytes); }
          catch { summary = "Credit totals could not be read locally. Check the PDF and enter the total manually."; }
        }
        additions.push({ id: crypto.randomUUID(), kind, name: file.name, summary, data: bytes.toBase64() });
      }
      let skipped = 0;
      await updateDocuments(documents => {
        for (const file of additions) {
          if (documents.some(saved => saved.kind === file.kind && saved.data === file.data)) {
            skipped++;
            continue;
          }
          const names = documents.filter(saved => saved.kind === file.kind && saved.name === file.name);
          if (names.length) {
            let version = 2;
            while (names.some(saved => saved.label === file.name + " (version " + version + ")")) version++;
            file.label = file.name + " (version " + version + ")";
          }
          documents.push(file);
        }
        return documents;
      });
      await render();
      status.textContent = skipped ? (additions.length - skipped) + " added, " + skipped + " already saved." : "PDFs saved locally.";
    } catch (error) {
      status.textContent = "PDFs could not be saved. Check the file format, size and browser storage space. " + error.message;
    } finally {
      input.value = "";
      for (const [control] of inputs) control.disabled = false;
    }
  });
}
render();
