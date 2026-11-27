// Settings page: edit your details, check them for doubts, back up / restore.
const form = document.getElementById("form");
const statusEl = document.getElementById("status");
let profile = GF.emptyProfile();
let dirty = false;

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k instanceof Node ? k : String(k));
  return e;
}

function input(f, value, onchange) {
  const attrs = { "data-k": f.k, oninput: e => { onchange(e.target.value.trim()); dirty = true; check(); } };
  if (f.allowMonth) return h("input", { ...attrs, type: "text", placeholder: "YYYY-MM or YYYY-MM-DD", value: value || "" });
  if (f.type === "textarea") return h("textarea", attrs, value || "");
  if (f.options) return h("select", attrs, f.options.map(o => h("option", { value: o, selected: o === value }, o || "—")));
  return h("input", { ...attrs, type: f.type || "text", value: value || "" });
}

function fieldsFor(s, obj) {
  return h("div", { class: "grid" }, s.fields.map(f =>
    h("label", { class: "f" }, f.label, input(f, obj[f.k], v => (obj[f.k] = v)), f.hint ? h("small", {}, f.hint) : null)));
}

function build() {
  form.replaceChildren();
  const nav = document.getElementById("tabs");
  nav.replaceChildren();
  for (const s of GF.SECTIONS) {
    const fs = h("fieldset", { id: `sec-${s.id}` }, h("legend", {}, s.title));
    if (s.hint) fs.append(h("p", { class: "muted" }, s.hint));
    if (s.list) {
      const entries = h("div", {});
      const updateOrder = () => {
        if (s.id !== "recommenders") return;
        [...entries.children].forEach((node, index) => {
          node.querySelector("h3").textContent = "Recommenders #" + (index + 1);
          const [up, down] = node.querySelectorAll(".entry-order button");
          up.disabled = index === 0;
          down.disabled = index === entries.children.length - 1;
          up.setAttribute("aria-label", "Move recommender " + (index + 1) + " up");
          down.setAttribute("aria-label", "Move recommender " + (index + 1) + " down");
        });
      };
      const appendEntry = (entry, i) => {
        const node = h("div", { class: "entry" }, h("h3", {}, s.title + " #" + (i + 1)));
        if (s.id === "recommenders") {
          const move = direction => {
            const index = profile.recommenders.indexOf(entry);
            const target = index + direction;
            if (target < 0 || target >= profile.recommenders.length) return;
            const sibling = entries.children[target];
            [profile.recommenders[index], profile.recommenders[target]] =
              [profile.recommenders[target], profile.recommenders[index]];
            if (direction < 0) entries.insertBefore(node, sibling);
            else entries.insertBefore(sibling, node);
            updateOrder();
            dirty = true;
            check();
            const buttons = node.querySelectorAll(".entry-order button");
            const preferred = buttons[direction < 0 ? 0 : 1];
            (preferred.disabled ? buttons[direction < 0 ? 1 : 0] : preferred).focus();
          };
          node.append(h("div", { class: "entry-order row" },
            h("button", { type: "button", onclick: () => move(-1) }, "↑ Move up"),
            h("button", { type: "button", onclick: () => move(1) }, "↓ Move down")));
        }
        node.append(fieldsFor(s, entry));
        entries.append(node);
        updateOrder();
      };
      profile[s.id].forEach(appendEntry);
      fs.append(entries, h("button", { type: "button", onclick: () => {
        const entry = GF.blankEntry(s);
        const index = profile[s.id].push(entry) - 1;
        appendEntry(entry, index);
        dirty = true;
        check();
        entries.lastElementChild.querySelector("[data-k]").focus();
      } }, "Add " + ({ employment: "work experience", research: "research experience", education: "education", publications: "publication", recommenders: "recommender" }[s.id])));
    } else fs.append(fieldsFor(s, profile[s.id]));
    form.append(fs);
    nav.append(h("button", { type: "button", onclick: () => fs.scrollIntoView({ behavior: "smooth" }) }, s.title));
  }
}

// Fill gaps so older/partial backups still match the current layout.
function normalise(p) {
  const base = GF.emptyProfile();
  for (const s of GF.SECTIONS) {
    if (!p || !p[s.id]) continue;
    if (s.list) {
      const saved = Array.isArray(p[s.id]) ? p[s.id] : [];
      base[s.id] = Array.from({ length: Math.max(s.list, saved.length) },
        (_, i) => ({ ...GF.blankEntry(s), ...(saved[i] || {}) }));
    }
    else base[s.id] = { ...base[s.id], ...p[s.id] };
  }
  return base;
}

// Doubts about your saved details. Nothing is changed automatically.
function doubts(p) {
  const out = [], today = new Date();
  const need = [["personal", "first_name"], ["personal", "last_name"], ["personal", "date_of_birth"],
    ["contact", "email"], ["contact", "phone"], ["address", "line1"], ["address", "city"], ["address", "country"],
    ["citizenship", "country_of_citizenship"]];
  for (const [s, k] of need) if (!p[s][k]) out.push(`${s} → ${k.replace(/_/g, " ")} is empty`);
  const each = (fn) => GF.SECTIONS.forEach(s => (s.list ? p[s.id] : [p[s.id]]).forEach((o, i) => s.fields.forEach(f => fn(s, f, o[f.k], s.list ? ` #${i + 1}` : ""))));
  each((s, f, v, n) => {
    if (!v) return;
    const where = `${s.title}${n} → ${f.label}`;
    if (v !== v.trim() || /\s{2,}/.test(v)) out.push(`${where} has extra spaces`);
    if (f.allowMonth && !/^\d{4}-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?$/.test(v))
      out.push(where + " needs a date in YYYY-MM or YYYY-MM-DD format");
    if (f.type === "email" && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) out.push(`${where} doesn't look like an email`);
    if (f.type === "tel" && !v.startsWith("+")) out.push(`${where} has no +country code`);
  });
  const dob = Date.parse(p.personal.date_of_birth);
  if (dob) { const age = (today - dob) / 3.156e10; if (age < 16 || age > 80) out.push(`Date of birth gives age ${age.toFixed(0)} — check it`); }
  const { country_of_citizenship: primary, second_country_of_citizenship: second, dual_citizenship: dual } = p.citizenship;
  if (dual === "Yes" && !second) out.push("Dual citizenship is selected but the second country is empty");
  if (second && dual === "No") out.push("A second citizenship is saved but dual citizenship is set to No");
  if (second && primary.toLowerCase() === second.toLowerCase()) out.push("Both citizenship countries are the same");
  const exp = Date.parse(p.citizenship.passport_expiry);
  if (exp && exp < today.getTime() + 3.156e10) out.push("Passport expires within a year — schools and visas may need longer validity");
  const range = (v, lo, hi, what) => { if (v !== "" && !(Number(v) >= lo && Number(v) <= hi)) out.push(`${what} ${v} is outside ${lo}–${hi}`); };
  range(p.tests.gre_verbal, 130, 170, "GRE verbal"); range(p.tests.gre_quant, 130, 170, "GRE quant");
  range(p.tests.gre_writing, 0, 6, "GRE writing"); range(p.tests.toefl_total, 0, 120, "TOEFL total");
  range(p.tests.ielts_overall, 0, 9, "IELTS overall"); range(p.tests.duolingo_score, 10, 160, "Duolingo");
  p.education.forEach((e, i) => {
    if (e.gpa && !e.gpa_scale) out.push(`Education #${i + 1}: GPA has no scale`);
    if (e.gpa && e.gpa_scale && Number(e.gpa) > Number(e.gpa_scale)) out.push(`Education #${i + 1}: GPA is above its scale`);
    if (e.start_date && e.end_date && e.end_date < e.start_date) out.push(`Education #${i + 1}: ends before it starts`);
  });
  p.recommenders.forEach((r, i) => {
    if (/@(gmail|yahoo|outlook|hotmail)\./i.test(r.email)) out.push(`Recommender #${i + 1} uses a personal email — some schools want an institutional one`);
  });
  if (p.personal.first_name && p.personal.first_name.toLowerCase() === p.personal.last_name.toLowerCase())
    out.push("First and last name are the same — check your passport's convention (e.g. FNU)");
  return out;
}

function check() {
  const list = doubts(profile);
  const box = document.getElementById("checks");
  box.replaceChildren(h("h2", {}, "Doubts about your details"),
    list.length ? h("ul", {}, list.map(d => h("li", {}, d))) : h("p", { class: "muted" }, "None found. GradFill will still ask you to review every page."));
  statusEl.textContent = dirty ? "Unsaved changes" : "";
}

async function save() {
  await chrome.storage.local.set({ profile });
  dirty = false;
  statusEl.textContent = `Saved ${new Date().toLocaleTimeString()} — export a backup now and then (bottom of this page)`;
}

// Removing the extension deletes everything it stores, so keep nudging towards a backup file.
async function showBackupAge() {
  const { lastBackup } = await chrome.storage.local.get("lastBackup");
  const el = document.getElementById("lastBackup");
  const days = lastBackup ? Math.floor((Date.now() - Date.parse(lastBackup)) / 86400000) : null;
  el.className = "warn-line" + (days != null && days < 7 ? " ok" : "");
  el.textContent = days == null ? "⚠ You have no backup yet. If GradFill is removed from Chrome, your details and tracker are deleted with it."
    : `Last backup: ${new Date(lastBackup).toLocaleDateString()}${days >= 7 ? " — over a week ago, export a fresh one" : ""}.`;
}
showBackupAge();

document.getElementById("save").addEventListener("click", save);
document.getElementById("export").addEventListener("click", async () => {
  const data = await chrome.storage.local.get(["profile", "tracker"]);
  const blob = new Blob([JSON.stringify({ gradfill: 1, ...data }, null, 2)], { type: "application/json" });
  const a = h("a", { href: URL.createObjectURL(blob), download: `gradfill-backup-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  await chrome.storage.local.set({ lastBackup: new Date().toISOString() });
  showBackupAge();
});
document.getElementById("import").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.gradfill !== 1) throw new Error("not a GradFill backup");
    if (!confirm("Replace your current details and tracker with this backup?")) return;
    const next = { profile: normalise(data.profile) };
    if (data.tracker && Array.isArray(data.tracker.applications)) next.tracker = data.tracker;
    await chrome.storage.local.set(next);
    profile = next.profile; build(); check();
    document.getElementById("restore").hidden = true;
    statusEl.textContent = "Backup restored";
  } catch (err) {
    alert(`Could not import: ${err.message}`);
  } finally { e.target.value = ""; }
});
window.addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });

async function showTaught() {
  const { mappings = {} } = await chrome.storage.local.get("mappings");
  const box = document.getElementById("taught");
  const sites = Object.entries(mappings).filter(([, m]) => Object.keys(m).length);
  box.replaceChildren(...(sites.length ? sites.map(([host, m]) => h("div", { class: "entry" },
    h("h3", {}, host, " ", h("button", { type: "button", onclick: async () => {
      delete mappings[host]; await chrome.storage.local.set({ mappings }); showTaught();
    } }, "Forget this site")),
    h("ul", {}, Object.entries(m).map(([q, key]) => h("li", { class: "muted" }, `${q.replace(/^\w+:/, "")} → ${key === "-" ? "leave alone" : key.replace(".*.", " → ")}`)))))
    : [h("p", { class: "muted" }, "Nothing yet.")]));
}
showTaught();

const auto = document.getElementById("autoFill");
auto.addEventListener("change", async () => {
  await chrome.storage.local.set({ settings: { autoFill: auto.checked } });
  statusEl.textContent = auto.checked ? "GradFill will fill sure fields when you click it" : "GradFill will wait for you to press Fill";
});
chrome.storage.local.get("settings").then(got => { auto.checked = (got.settings || {}).autoFill !== false; });

const isEmpty = p => !Object.values(p.personal).some(Boolean) && !Object.values(p.contact).some(Boolean);
document.getElementById("restoreBtn").addEventListener("click", () => document.getElementById("import").click());

chrome.storage.local.get("profile").then(got => {
  profile = normalise(got.profile);
  document.getElementById("restore").hidden = !isEmpty(profile);
  build();
  check();
});
