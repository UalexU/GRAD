// Injected into the current tab when you click the GradFill icon.
// Scans the page, proposes a value per field, fills ONLY what you approve, then reads it back.
// It never clicks buttons or links, never navigates, and blocks Submit/Pay/Certify buttons.
(() => {
  if (window.__gradfill) { window.__gradfill.show(); return; }

  const S = {
    profile: null, tracker: null, appId: "", rows: [], unlocked: false, filling: false,
    ctx: Object.fromEntries(GF.LIST_SECTIONS.map(s => [s, 0])),
    active: null, // list section that bare "start/end date" fields refer to
    documents: [],
    entryForms: {},
    chosen: {}, // list sections whose entry you picked in the panel on this page
    ours: new WeakMap(), // field → value GradFill typed there, so switching entries can replace it
    maps: {}, allMaps: {}, // fields you taught GradFill, per site: { host: { learnKey: profileKey | "-" } }
  };

  // ---------- helpers ----------
  const norm = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9+@.]/g, "");
  const clean = s => String(s ?? "").replace(/\s+/g, " ").replace(/\*/g, "").trim();
  const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august",
    "september", "october", "november", "december"];

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
    return e;
  }

  // ---------- scan ----------
  function shown(el) { return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"; }
  function visible(el) {
    if (el.type === "file") return true; // custom uploaders often hide the real input
    if (shown(el)) return true;
    // styled dropdowns (select2, chosen, …) hide the real <select> next to a visible widget
    return el.tagName === "SELECT" && !!el.parentElement && shown(el.parentElement) && el.options.length > 1;
  }
  // The element to outline / scroll to: the visible widget when the real select is hidden.
  function shownTarget(el) {
    if (shown(el)) return el;
    const sib = el.nextElementSibling;
    return sib && shown(sib) ? sib : el.parentElement;
  }

  // ---------- section headings ----------
  const HEAD_SEL = "h1, h2, h3, h4, h5, h6, legend, [role=heading], caption, .section-title, .form_section_header";
  function headingLevel(h) {
    const m = /^H(\d)$/.exec(h.tagName);
    return m ? Number(m[1]) : Number(h.getAttribute("aria-level")) || 7;
  }
  function headingsFor(scope) {
    return [...scope.querySelectorAll(HEAD_SEL)].filter(h => !h.closest("#gradfill-host, header, nav, footer") &&
      shown(h) && clean(h.innerText).length > 0 && clean(h.innerText).length < 80);
  }
  const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5 };
  // Which part of your details the field's section is about, from the heading outline above it.
  const classify = text => {
    const hit = GF.HEADINGS.find(([, rx]) => rx.test(text));
    if (!hit) return null;
    const num = /\b(\d{1,2})\b/.exec(text) || /\b(first|second|third|fourth|fifth)\b/i.exec(text);
    const index = num ? (Number(num[1]) || ORDINALS[num[1].toLowerCase()]) - 1 : null;
    return { sec: hit[0], word: hit[2], index, heading: clean(text).slice(0, 60) };
  };
  // Pop-up windows ("Add Recommender") title their fields outside the form: read that title.
  const DIALOG = "[role=dialog], [role=alertdialog], dialog, [aria-modal=true], .ui-dialog, .modal, .modal-dialog, .popup, .dialog, .lightbox";
  const DIALOG_TITLE = ".ui-dialog-title, .modal-title, .dialog_title, .dialog-title, .popup-title, .modal-header, .dialog_header, h1, h2, h3, h4, legend";
  function dialogTitle(box) {
    const by = box.getAttribute("aria-labelledby");
    if (by) return by.split(/\s+/).map(textOf).join(" ");
    if (box.getAttribute("aria-label")) return box.getAttribute("aria-label");
    const t = box.querySelector(DIALOG_TITLE);
    return t ? t.innerText : "";
  }
  function sectionOf(el, cache) {
    for (let box = el.closest(DIALOG); box; box = box.parentElement && box.parentElement.closest(DIALOG)) {
      const hit = classify(clean(dialogTitle(box)));
      if (hit && !(hit.sec === "address" && hit.word === "address")) return hit;
    }
    const addressScope = el.closest(DIALOG) || el.closest("form");
    if (addressScope) {
      const types = [...addressScope.querySelectorAll('input[type="radio"]:checked, select')].map(control =>
        control.tagName === "SELECT" ? clean(control.selectedOptions[0]?.text) : clean(labelFor(control)));
      const selectedType = types.find(text => /^(permanent|current|mailing|correspondence|residential) address$/i.test(text));
      if (selectedType) {
        const heading = headingSection(el, cache);
        if (!heading || (heading.sec === "address" && heading.word === "address")) return classify(selectedType);
      }
    }
    const fromHeadings = headingSection(el, cache);
    if (fromHeadings) return fromHeadings;
    // a whole form about recommenders, named so in its id, name, action or label
    const form = el.closest("form");
    const cue = form ? [form.id, form.name, form.getAttribute("action"), form.getAttribute("aria-label")].join(" ") : "";
    if (/recommend|referee|reference|evaluator/i.test(cue)) return classify("recommender");
    return null;
  }
  function headingSection(el, cache) {
    const scope = el.closest("form") || el.closest("main, [role=main]") || document.body;
    if (!cache.has(scope)) cache.set(scope, headingsFor(scope));
    const hs = cache.get(scope);
    let i = -1;
    for (let k = 0; k < hs.length; k++) if (hs[k].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) i = k; else break;
    let level = 99;
    for (; i >= 0; i--) {
      const h = hs[i], lv = headingLevel(h);
      if (lv >= level) continue; // only walk up the outline: parent headings, not earlier siblings
      level = lv;
      const hit = classify(clean(h.innerText));
      if (hit) return hit;
    }
    return null;
  }
  const textOf = id => { const n = document.getElementById(id); return n ? n.innerText : ""; };
  const WRAP = ".form_question, .question, .form-group, .field, fieldset, tr, li";

  function labelFor(el) {
    if (el.getAttribute("aria-labelledby"))
      return el.getAttribute("aria-labelledby").split(/\s+/).map(textOf).join(" ");
    if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) return l.innerText; }
    const wrap = el.closest("label"); if (wrap) return wrap.innerText;
    if (el.getAttribute("aria-label")) return el.getAttribute("aria-label");
    const q = el.closest(WRAP);
    if (q) { const l = q.querySelector(".form_label, label, legend, th, .label"); if (l) return l.innerText; }
    return el.placeholder || el.title || el.name || "";
  }
  // "Month" / "Day" / "Year" on their own say nothing about WHICH date: borrow the row's label.
  const DATE_PART = /^(month|day|year|mm|dd|yy|yyyy)$/i;
  function rowLabel(el) {
    for (let a = el.parentElement, depth = 0; a && depth < 4; a = a.parentElement, depth++) {
      const before = [...a.querySelectorAll(".form_label, label, legend, th, .label, dt")].filter(x => {
        const t = clean(x.innerText);
        return t && !x.contains(el) && !DATE_PART.test(t) && (x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      if (before.length) return clean(before[before.length - 1].innerText); // the nearest label before it
      if (a.matches("form, fieldset, tr, .form_question, .question, .form-group")) break;
    }
    return "";
  }
  function questionLabel(el) {
    const q = el.closest(".form_question, .question, .form-group, .field, fieldset, tr");
    if (q) { const l = q.querySelector(".form_label, legend, th, .label"); if (l) return l.innerText; }
    return el.getAttribute("aria-label") || "";
  }

  function scan() {
    const out = [], groups = new Map(), cache = new Map(), boxIds = new Map(), fresh = new Map();
    let n = 0;
    for (const el of document.querySelectorAll("input, select, textarea, [role=combobox]")) {
      if (el.closest("#gradfill-host")) continue;
      const isDivCombo = !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName);
      if (isDivCombo && (el.querySelector("input, select") || el.getAttribute("aria-disabled") === "true")) continue;
      // a styled box that only displays a real <select> nearby: the select itself is filled instead
      if (isDivCombo && [el.parentElement, el.parentElement?.parentElement, el.parentElement?.parentElement?.parentElement]
        .some(a => a && a.querySelector("select"))) continue;
      const type = isDivCombo ? "combobox" : (el.type || el.tagName).toLowerCase();
      if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;
      if (el.disabled || el.readOnly || !visible(el)) continue;
      el.dataset.gradfill = String(n);
      const f = {
        gid: String(n++), el, tag: el.tagName.toLowerCase(), type, name: el.name || "",
        required: el.required || el.getAttribute("aria-required") === "true" ||
          /(?:\*|\(required\))\s*$/i.test(labelFor(el) || "") ||
          !!el.closest('[role="radiogroup"][aria-required="true"]'),
        placeholder: el.placeholder || "", maxlength: el.maxLength > 0 ? el.maxLength : null,
        section: sectionOf(el, cache), id: el.id || "", autocomplete: el.getAttribute("autocomplete") || "",
        fresh: isFresh(el, fresh),
        hintText: hintFor(el),
      };
      if (type === "radio" || type === "checkbox") {
        const box = el.closest(WRAP) || el.parentElement;
        if (!boxIds.has(box)) boxIds.set(box, boxIds.size);
        const key = type === "checkbox" ? "checkbox:" + boxIds.get(box) : type + ":" + (el.name || f.gid);
        const opt = { text: clean(labelFor(el)), value: el.value, el, checked: el.checked };
        if (groups.has(key)) { groups.get(key).options.push(opt); groups.get(key).required ||= f.required; continue; }
        Object.assign(f, { label: clean(questionLabel(el)) || opt.text || el.name, options: [opt], group: true });
        groups.set(key, f);
      } else {
        f.label = clean(labelFor(el));
        if (DATE_PART.test(f.label)) {
          f.part = f.label.toLowerCase();
          const row = rowLabel(el);
          if (row) f.label = `${row} › ${f.label}`;
        }
        f.current = isDivCombo ? clean(el.innerText) : el.value;
        if (f.tag === "select") {
          const choices = new Map();
          for (const option of el.options) {
            if (option.disabled || option.closest("optgroup[disabled]")) continue;
            const text = clean(option.text), value = option.value;
            const key = JSON.stringify([text, value]);
            if (!choices.has(key)) choices.set(key, { text, value });
          }
          f.options = [...choices.values()];
          f.currentLabel = clean(el.selectedOptions[0]?.text);
          const preset = [...el.options].find(o => o.defaultSelected) || el.options[0];
          f.preset = preset ? preset.value : "";  // what the page itself pre-selected
        }
        else if (el.list) { f.options = [...el.list.options].map(o => ({ text: clean(o.label || o.value), value: o.value })); f.datalist = true; }
        else if (isDivCombo || el.matches('[role="combobox"], .ui-autocomplete-input, [data-autocomplete], [aria-autocomplete="list"], [aria-autocomplete="both"]')) f.combo = true;
      }
      out.push(f);
    }
    const employmentDateGroups = Map.groupBy(out.filter(f =>
      f.tag === "select" && /\bdates? of employment\b/i.test(f.label)), f => f.el.closest(WRAP));
    for (const [box, fields] of employmentDateGroups) {
      if (!box || !/\bto\b/i.test(box.innerText) || fields.map(datePart).join(",") !== "month,year,month,year") continue;
      fields.forEach((f, index) => { f.label = "Employment " + (index < 2 ? "start" : "end") + " date › " + datePart(f); });
    }
    // A separate "country code" box in the same question means the phone box wants the number alone.
    for (const f of out) {
      if (!/country ?code|dial(ing)? code|calling code|\bisd\b/i.test(f.label || "")) continue;
      const box = f.el.closest(WRAP) || (f.el.parentElement && f.el.parentElement.parentElement);
      for (const g of out) if (g !== f && box && box.contains(g.el)) g.codeSibling = true;
    }
    return out;
  }
  // A freshly opened "Add …" form where nothing has been typed yet: its dropdown values are the page's presets.
  function isFresh(el, cache) {
    const box = el.closest(DIALOG) || el.closest("form");
    if (!box) return false;
    if (!cache.has(box)) cache.set(box, ![...box.querySelectorAll("input, textarea")]
      .some(i => !/^(hidden|radio|checkbox|submit|button|image|reset)$/i.test(i.type) && !i.closest("#gradfill-host") && i.value.trim()));
    return cache.get(box);
  }
  // Format hints near a field ("Format: DD-MM-YYYY") and its aria-describedby text.
  function hintFor(el) {
    const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    const q = el.closest(".form_question, .form-group, .field, tr");
    const near = q ? [...q.querySelectorAll(".hint, .form_hint, .help, .help-block, small, .description")].map(x => x.innerText) : [];
    return clean([...ids.map(textOf), ...near].join(" ")).slice(0, 200);
  }

  // ---------- plan ----------
  const FILLABLE = new Set(["ok", "verify", "flag"]);
  function pick(obj, k) {
    const d = GF.DERIVED[k];
    if (d && d.yesIf) return obj[d.yesIf] ? "Yes" : "";
    if (d) return d.from.map(x => obj[x]).filter(Boolean).join(" ");
    return obj[k];
  }
  function resolve(key, f) {
    let parts = key.split(".");
    const sect = f && f.section;
    if (parts[0] === "*") {
      const active = sect && ["education", "employment"].includes(sect.sec) ? sect.sec : S.active;
      if (!active) return { err: "Date field: choose which Education / Work entry this page is about (top of panel)" };
      parts = [active, "*", parts[1]];
    }
    const [sec, a, b] = parts;
    const section = S.profile?.[sec];
    if (!section) return { err: "Not in your details" };
    if (a === "*") {
      const fromHeading = sect && sect.sec === sec && sect.index != null;
      if (fromHeading && sect.index >= section.length)
        return { list: sec, err: "No " + title(sec).toLowerCase() + " entry #" + (sect.index + 1) + " is saved." };
      const i = fromHeading ? sect.index : S.ctx[sec] || 0, entry = section[i];
      const needsEntry = ["employment", "research"].includes(sec) && !fromHeading &&
        !S.chosen[sec] && section.filter(item => Object.values(item).some(Boolean)).length > 1;
      if (needsEntry) return { list: sec, err: "Choose which " + title(sec).toLowerCase() + " entry to use above." };
      if (b === "gpa" && /gpa on (?:a |the )?4(?:\.0+)? scale/i.test(f.label) && Number(entry?.gpa_scale) !== 4)
        return { list: sec, err: "This field requires a GPA on a 4.0 scale. Confirm the school’s instructions." };
      const v = entry && pick(entry, b);
      const base = { list: sec, index: i, fromHeading, path: `${sec}.${i}.${b}` };
      return v ? { ...base, value: String(v) } : { ...base, err: `Empty in your details (${title(sec)} #${i + 1}${fromHeading ? `, from the heading “${sect.heading}”` : ""})` };
    }
    const v = pick(section, a);
    return v ? { value: String(v), path: key } : { err: "Empty in your details" };
  }
  const title = sec => (GF.SECTIONS.find(s => s.id === sec) || {}).title || sec;
  const NAME_KEYS = { education: ["institution", "degree"], employment: ["employer", "title"], recommenders: ["first_name", "last_name"],
    publications: ["title", "venue"], research: ["project", "institution"] };
  const entryName = (sec, e) => (NAME_KEYS[sec] || []).map(k => e[k]).filter(Boolean).join(" · ") || "(empty)";
  function isDateKey(path) {
    const parts = path.split("."), sec = GF.SECTIONS.find(s => s.id === parts[0]);
    const f = sec && sec.fields.find(x => x.k === parts[parts.length - 1]);
    return !!f && f.type === "date";
  }

  function datePart(f) {
    const part = { mm: "month", dd: "day", yy: "year", yyyy: "year" }[f.part] || f.part;
    if (part && f.tag !== "select") return part;
    if (f.tag !== "select") {
      const p = norm(f.placeholder || f.label);
      if (p === "mm" || p === "month") return "month";
      if (p === "dd" || p === "day") return "day";
      if (p === "yyyy" || p === "year" || f.maxlength === 4) return "year";
      if (/\byear\b/i.test(f.label) && !/month|day|mm|dd/i.test(f.label + f.placeholder)) return "year";
      if (/\bmonth\b/i.test(f.label) && !/year|day|yy|dd/i.test(f.label + f.placeholder)) return "month";
      return null;
    }
    const t = f.options.map(o => norm(o.text)).filter(Boolean);
    if (t.some(x => MONTHS.includes(x) || MONTHS.some(m => m.slice(0, 3) === x))) return "month";
    const nums = t.map(Number).filter(Number.isFinite);
    if (nums.length && nums.every(x => x >= 1900 && x <= 2100)) return "year";
    if (nums.length >= 28 && Math.max(...nums) === 31) return "day";
    if (nums.length === 12 && Math.max(...nums) === 12) return "month";
    return null;
  }

  // Returns {value | candidates, note}
  function formatDate(iso, f) {
    const m = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(iso);
    if (!m) return { note: "Your saved date is not valid; use YYYY-MM or YYYY-MM-DD" };
    const [, y, mo, d] = m, mi = Number(mo) - 1;
    const missingDay = { note: "Only the month and year are saved; enter the exact day yourself" };
    if (f.type === "date") return d ? { value: iso } : missingDay;
    if (f.type === "month") return { value: `${y}-${mo}` };
    const part = datePart(f);
    if (part === "month") return { candidates: [MONTHS[mi], MONTHS[mi].slice(0, 3), mo, String(Number(mo))] };
    if (part === "day") return d ? { candidates: [d, String(Number(d))] } : missingDay;
    if (part === "year") return f.tag === "select" ? { candidates: [y] } : { value: y };
    if (f.tag === "select") return { note: "Date dropdown not understood — choose it yourself" };
    const byHint = GF.formatDateByHint(iso, `${f.placeholder} ${f.label} ${f.hintText || ""}`);
    if (byHint) return { value: byHint };
    if (/\bmonth\b.*\byear\b/i.test(f.label) && !/\bday\b|\bdd\b/i.test([f.label, f.placeholder, f.hintText].join(" "))) return { value: mo + "/" + y };
    if (!d) return missingDay;
    return { value: `${mo}/${d}/${y}`, note: "The form does not say which date format it wants — assumed U.S. MM/DD/YYYY" };
  }

  function manualReason(label) {
    for (const [rx, why] of GF.MANUAL) if (rx.test(label)) return why;
    return null;
  }

  // Same question on the same site → same key, so a choice you make once is reused.
  const learnKey = f => (f.section ? f.section.sec + ":" + (/^(address|current_address)$/.test(f.section.sec) ? f.section.word + ":" : "") : "") + norm(f.label || f.name);

  async function teach(r, key) {
    const k = learnKey(r.f);
    if (key) S.maps[k] = key; else delete S.maps[k];
    S.allMaps[location.hostname] = S.maps;
    await chrome.storage.local.set({ mappings: S.allMaps });
    const fresh = planField(r.f);
    fresh.n = r.n;
    S.rows[r.n - 1] = fresh;
    render(h("div", { class: "msg" }, key === "-" ? `GradFill will leave “${r.label}” alone on this site.`
      : key ? `Remembered for ${location.hostname}: “${r.label}” → ${keyLabel(key)}. Press Fill to use it.`
      : `“${r.label}” is back to automatic matching.`));
  }
  function keyLabel(key) {
    const [sec, a, b] = key.split("."), s = GF.SECTIONS.find(x => x.id === sec);
    const k = a === "*" ? b : a;
    const f = s && (s.fields.find(x => x.k === k) || (GF.DERIVED[k] && { label: GF.DERIVED[k].label }));
    return `${s ? s.title : sec} → ${f ? f.label : k}`;
  }
  function teachOptions(current) {
    const groups = GF.SECTIONS.map(s => {
      const fields = [...s.fields];
      if (s.id === "personal" || s.id === "recommenders") fields.push({ k: "full_name", label: GF.DERIVED.full_name.label });
      return h("optgroup", { label: s.list ? `${s.title} (entry from the heading or the picker above)` : s.title },
        fields.map(f => { const key = s.list ? `${s.id}.*.${f.k}` : `${s.id}.${f.k}`;
          return h("option", { value: key, selected: key === current }, `${s.title} → ${f.label}`); }));
    });
    return [h("option", { value: "" }, "— automatic —"), h("option", { value: "-", selected: current === "-" }, "— leave this field alone —"), ...groups];
  }

  function applicationAnswer(f, label, yesNo) {
    const boolean = (f.type === "radio" && yesNo) || (f.tag === "select" && f.options.filter(o => /^(yes|no)$/i.test(o.text)).length === 2);
    if (!boolean || f.section?.sec === "other" || GF.OTHER_PERSON.test(label) ||
        /\b(?:agree|certif\w*|attest\w*|consent|request|apply for)\b/i.test(label)) return null;
    const academic = /\b(?:academic|educational institution|college|university|school)\b/i.test(label);
    const discipline = /\b(?:disciplin\w*|probation|suspend\w*|dismiss\w*|expel\w*)\b/i.test(label);
    if (academic && discipline && !/\b(?:criminal\w*|arrest\w*|misdemeanou?r|felon\w*|crime|convict\w*|guilty|charg\w*)\b/i.test(label))
      return { key: "application.academic_discipline", conf:
        S.profile?.application?.academic_discipline === "No" && S.profile.application.auto_academic_no === "Yes"
          ? "discipline-opt-in" : "review" };
    if (location.hostname === "apply.engineering.columbia.edu" && /\b(?:united states|australia|canada)\b/i.test(label)) {
      if (/\btransfer\b|\bjoint degree\b/i.test(label)) return { key: "application.columbia_transfer", conf: "review" };
      if (/\bundergraduate degree\b/i.test(label)) return { key: "application.columbia_undergrad", conf: "review" };
      if (/\bmaster.s degree\b/i.test(label)) return { key: "application.columbia_masters", conf: "review" };
    }
    if (/\b(?:exempt|waived|not required)\b/i.test(label) &&
        /\b(?:english (?:language )?(?:proficiency|test)|toefl|ielts)\b/i.test(label))
      return { key: "application.english_waiver", conf: "review" };
    return null;
  }

  function planField(f) {
    const label = f.label || f.name || "(unlabelled field)";
    const row = { f, label, key: null, value: "", status: "none", notes: [], soft: [], approved: false, list: null };
    if (f.type === "password") return { ...row, status: "manual", notes: ["Password — always typed by you"] };
    const why = manualReason(label) || (f.options && f.group ? f.options.map(o => manualReason(o.text)).find(Boolean) : null);
    const yesNo = f.group && f.options.length === 2 && f.options.every(o => /^(yes|no)\b/i.test(o.text));
    const special = applicationAnswer(f, label, yesNo);
    if (why && !special) return { ...row, status: "manual", notes: [`Never filled by GradFill: ${why}`] };
    if (f.tag === "select" && f.options.some(o => /^(?:mailing|current|permanent) address$/i.test(o.text)))
      return { ...row, status: "manual", notes: ["Choose the address type for this form."] };
    if (f.type === "checkbox" && !yesNo) {
      const sponsor = /\b(?:scholarship|award)\b.*\b(?:recipient|managed by)\b|\brecipient\b.*\bscholarship\b/i.test(label) &&
        S.profile?.funding?.scholarship_sponsor;
      return { ...row, status: "manual", notes: [sponsor ?
        "Saved scholarship sponsor: " + sponsor + ". Select the matching box yourself." :
        "Checkbox — tick it yourself if it applies"] };
    }
    if (f.type === "file") {
      const doc = GF.DOCS.find(([rx]) => rx.test(label));
      const kind = doc?.[1] === "Transcript" ? "transcript" :
        doc?.[1] === "CV / résumé" || (!doc && f.section?.sec === "cv") ? "cv" : null;
      const accept = f.el.accept.toLowerCase().split(",").map(value => value.trim()).filter(Boolean);
      if (kind && (!accept.length || accept.some(value => [".pdf", "application/pdf", "application/*", "*/*"].includes(value)))) {
        return { ...row, status: "upload", documentKind: kind, notes: ["Choose the PDF you want to send to this portal."] };
      }
      return { ...row, status: "upload", notes: [doc ? `Upload your ${doc[1]} here yourself` : "File upload — attach the right document yourself"] };
    }

    const ctxLabel = (f.section ? f.section.word + " " : "") + (f.label || "");
    let taught = S.maps[learnKey(f)];
    const addressMatch = GF.pickKey(f, ctxLabel);
    if (/^(address|current_address)\./.test(taught || "") && addressMatch && addressMatch.conf !== "low" &&
        /^(address|current_address)\./.test(addressMatch.key) && taught.split(".")[0] !== addressMatch.key.split(".")[0]) taught = null;
    if (taught === "-") { row.taught = true; row.notes.push("You chose to leave this field alone on this site"); return row; }
    const pickd = special || (taught ? { key: taught, conf: "taught" } : addressMatch);
    if (f.section?.sec === "other" || GF.OTHER_PERSON.test(label)) {
      row.notes.push("Asks about someone else (e.g. an emergency contact) — GradFill never puts your details here");
      return row;
    }
    if (!pickd) {
      if (f.required) row.notes.push("Required, but not in your details — answer it yourself, or choose a detail below");
      return row;
    }
    const { key, conf } = pickd;
    row.taught = conf === "taught";
    const r = resolve(key, f);
    row.key = r.path || key;
    row.list = r.list || (key.startsWith("*") ? S.active : null);
    if (r.err) { row.notes.push(r.err); return row; }

    const notes = [], soft = [];
    let value = r.value, variants = GF.variants(row.key, value, f);
    if (conf === "low") notes.push(pickd.why?.startsWith("Choose current/") ? pickd.why : "Not sure this question asks for this detail — check, or choose another below");
    if (conf !== "discipline-opt-in" && /^(?:funding\.|application\.)/.test(key))
      notes.push("Review this answer for this application before filling.");
    if (conf === "discipline-opt-in") soft.push("Used your opted-in No. Verify it covers the full question.");
    if (conf === "verify") soft.push(`Matched using ${pickd.why}`);
    if (row.taught) soft.push("Matched the way you taught GradFill on this site");
    if (r.list && r.fromHeading) soft.push(`From ${title(r.list)} #${r.index + 1}, because of the heading “${f.section.heading}”`);
    else if (r.list) {
      const filled = (S.profile[r.list] || []).filter(e => Object.values(e).some(Boolean)).length;
      if (S.chosen[r.list]) soft.push(`${title(r.list)} #${r.index + 1}, as you chose`);
      else if (filled > 1) soft.push(`${title(r.list)} #${r.index + 1} (${entryName(r.list, S.profile[r.list][r.index])}) — switch at the top of the panel`);
    }
    if (/full_name$/.test(row.key)) soft.push("Full name built as first + middle + last — check the order this form wants");
    if (isDateKey(row.key)) {
      const d = formatDate(value, f);
      if (d.note) notes.push(d.note);
      if (d.candidates) variants = d.candidates;
      if (d.value) { value = d.value; variants = [d.value]; }
      if (!d.value && !d.candidates) { row.notes = notes; return row; }
    }
    if (/phone$/.test(row.key)) {
      const ph = GF.phoneParts(value);
      if (/country ?code|dial(ing)? code|calling code|\bisd\b|^code$/i.test(label)) {
        if (!ph.code) { row.notes.push("Your saved phone has no +country code"); return row; }
        variants = GF.codeVariants(ph.code); value = variants[0];
      } else if (f.codeSibling || /without (the )?(country )?code|national|local number/i.test(label) || (f.maxlength && f.maxlength <= 12 && value.length > f.maxlength)) {
        value = ph.national; variants = [value];
        soft.push("Number without the country code (the form asks for that separately)");
      }
    }
    // "soft" notes: the value is certain but worth a second look; the row is still filled
    if (/confirm|re-?enter|verify|again/i.test(label)) soft.push("Confirmation field — check it matches the field above");
    if (GF.ALWAYS_CHECK.has(row.key.replace(/\.\d+\./, ".*."))) soft.push("Important detail — please double-check it on the page");

    if (f.options && f.options.length) {
      const c = GF.chooseOption(f.options, variants);
      if (!c.opt) {
        notes.push(`No option matches your "${value}" — choose it yourself`);
        row.notes = notes; return row;
      }
      // a dropdown that lists your exact value is a second clue that this is the right question
      if (conf === "low" && !/^(address|current_address)\./.test(key) && !/^citizenship\.(?:second_country_of_citizenship|dual_citizenship)$/.test(key) &&
          c.exact && f.options.length > 2 && !/^(yes|no|y|n|true|false)$/i.test(value)) {
        notes.splice(notes.indexOf("Not sure this question asks for this detail — check, or choose another below"), 1);
        soft.push(`Matched because this dropdown lists your “${value}”`);
      }
      if (!c.sure) notes.push(c.runnerUp ? `Can't tell between "${c.opt.text}" and "${c.runnerUp.text}" for your "${value}"` : `Closest option is "${c.opt.text}" (your details say "${value}")`);
      else if (!c.exact || norm(c.opt.text) !== norm(value)) soft.push(`Chose "${c.opt.text}" for your "${value}"`);
      row.option = c.opt;
      value = c.opt.text;
      const cur = f.group ? f.options.find(o => o.el.checked) : null;
      if (cur && cur !== c.opt) notes.push(`Currently "${cur.text}" — will be changed`);
    } else if (f.combo) {
      soft.push("Type-to-search list — GradFill types your value and picks the matching option");
      row.variants = variants;
    } else {
      if (f.maxlength && value.length > f.maxlength) notes.push(`${value.length} characters but the field allows ${f.maxlength} — it would be cut off`);
      const mine = S.ours.has(f.el) && norm(S.ours.get(f.el)) === norm(f.current);
      if (f.current && !mine && norm(f.current) !== norm(value)) notes.push(`Already contains "${f.current}" — will be replaced`);
      if (mine && norm(f.current) !== norm(value)) soft.push(`Replaces "${f.current}", which GradFill filled earlier`);
      if (f.current && norm(f.current) === norm(value)) soft.push("Already filled with this value");
    }
    const curOpt = f.tag === "select" && f.current ? f.options.find(o => o.value === f.current) : null;
    if (curOpt && !GF.isPlaceholder(curOpt.text) && row.option && row.option.value !== f.current && !S.ours.has(f.el)) {
      // the page's own preset (e.g. "United States") may be replaced; something you picked may not
      if (f.current === f.preset || f.fresh) soft.push(`Replaces the page's preset "${curOpt.text}"`);
      else notes.push(`Currently "${curOpt.text}" — will be changed`);
    }

    Object.assign(row, { value, notes, soft, status: notes.length ? "flag" : soft.length ? "verify" : "ok" });
    row.approved = row.status !== "flag";
    // GradFill already filled this box with this value and you haven't changed it: nothing to do again
    const shown = f.tag === "select" ? (curOpt ? curOpt.text : "") : f.current;
    if (S.ours.has(f.el) && norm(S.ours.get(f.el)) === norm(shown) && norm(shown) === norm(value)) {
      row.approved = false;
      row.result = { actual: shown, ok: true };
      row.soft = row.soft.filter(n => n !== "Already filled with this value");
    }
    return row;
  }

  function plan() {
    const fields = scan();
    const portal = GF.detectPortal?.(document);
    if (S.portal?.university !== portal?.university) S.appId = matchApp(portal);
    S.portal = portal;
    for (const sec of ["employment", "research"]) {
      const first = fields.find(field => field.section?.sec === sec)?.el;
      if (first !== S.entryForms[sec]) {
        S.entryForms[sec] = first;
        delete S.chosen[sec];
      }
    }
    // Choose defaults for education and single-entry sections.
    // Education: your most recent degree (not Class XII / high school). Others: the first one you saved.
    for (const sec of GF.LIST_SECTIONS) {
      if (S.chosen[sec]) continue;
      const filled = ((S.profile && S.profile[sec]) || []).map((e, i) => [e, i]).filter(([e]) => Object.values(e).some(Boolean));
      if (!filled.length) continue;
      const degree = sec === "education" && filled.find(([e]) => !GF.SCHOOL_LEVEL.test(`${e.degree} ${e.institution}`));
      S.ctx[sec] = (degree || filled[0])[1];
    }
    S.rows = fields.map(planField);
    S.rows.forEach((r, i) => (r.n = i + 1));
    // a single "Street" box and no line-2 box on the page: both address lines go in that one box
    const keys = new Set(S.rows.map(row => row.key));
    for (const r of S.rows) {
      const m = /^((?:address|current_address)\.|recommenders\.\d+\.address_)line1$/.exec(r.key || "");
      if (!m || !FILLABLE.has(r.status) || keys.has(r.key.replace(/line1$/, "line2"))) continue;
      const applicantAddress = /^(address|current_address)\./.test(r.key);
      const src = applicantAddress ? S.profile[r.key.split(".")[0]] : S.profile.recommenders[Number(r.key.split(".")[1])];
      const second = applicantAddress ? src.line2 : src.address_line2;
      if (!second) continue;
      r.value = r.f.tag === "textarea" ? `${r.value}\n${second}` : `${r.value}, ${second}`;
      r.soft.push(r.f.tag === "textarea" ? "Both address lines, one per line" : "Both address lines, joined with a comma");
      if (r.status === "ok") r.status = "verify";
    }
  }

  // ---------- fill & verify ----------
  function setNative(el, v) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); // works with React-style inputs too
  }
  const fire = (el, ...types) => types.forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));

  const sleep = ms => new Promise(res => setTimeout(res, ms));
  async function waitFor(fn, ms) {
    for (let t = 0; t < ms; t += 100) { const v = fn(); if (v && v.length) return v; await sleep(100); }
    return fn() || [];
  }
  const SUGGEST = "[role=option], [role=menuitem], .ui-menu-item, .ui-autocomplete li, .autocomplete-suggestion, .tt-suggestion, " +
    ".select2-results__option, .pac-item, [class*=suggest] li, [class*=autocomplete] li, [class*=typeahead] li";
  const suggestions = () => [...document.querySelectorAll(SUGGEST)].filter(o => !o.closest("#gradfill-host") && shown(o) &&
    o.getAttribute("aria-disabled") !== "true" && !o.querySelector(SUGGEST));
  // `before`: suggestion-like things already visible before typing (menus, nav links) — never picked
  function listOptions(el, before) {
    const ids = [el.getAttribute("aria-controls"), el.getAttribute("aria-owns")].filter(Boolean).join(" ").split(/\s+/).filter(Boolean);
    const lists = ids.map(id => document.getElementById(id)).filter(Boolean);
    const found = lists.length ? lists.flatMap(l => [...l.querySelectorAll(SUGGEST)]).filter(o =>
      shown(o) && !o.matches('[aria-disabled="true"], [disabled]') && !o.querySelector(SUGGEST))
      : suggestions().filter(o => !before.has(o));
    return found.map(o => ({ text: clean(o.innerText), value: o.getAttribute("data-value") || "", el: o })).filter(o => o.text);
  }
  function press(e) {
    for (const t of ["mouseover", "mouseenter", "pointerdown", "mousedown", "pointerup", "mouseup", "click"])
      e.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
  }
  // Type-to-search boxes: type your value, wait for the list, pick the option that clearly matches.
  async function fillCombo(r) {
    const el = r.f.el, variants = r.variants || [r.value], isInput = el.tagName === "INPUT";
    const before = new Set(suggestions());
    el.scrollIntoView({ block: "center" });
    el.focus();
    if (isInput) {
      setNative(el, variants[0]); fire(el, "input");
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
      el.dispatchEvent(new KeyboardEvent("keyup", { key: "a", bubbles: true }));
    } else press(el);
    let opts = await waitFor(() => listOptions(el, before), 2500);
    if (!el.isConnected || el.disabled || !host.isConnected) return "The form changed while waiting for suggestions.";
    if (!opts.length && isInput) { press(el); opts = await waitFor(() => listOptions(el, before), 1000); }
    if (!el.isConnected || el.disabled || !host.isConnected) return "The form changed while waiting for suggestions.";
    const c = GF.chooseOption(opts, variants);
    if ((!c.opt || !c.sure) && isInput && !el.closest("[role=combobox]:not(input)") && el.getAttribute("aria-autocomplete") !== "none") {
      // a search box that also takes typed text ("if your school is not listed, enter it manually")
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      setNative(el, variants[0]); fire(el, "input", "change");
      r.value = variants[0];
      r.soft.push(opts.length ? "No suggestion matched clearly — kept your text; pick a suggestion if yours is listed" : "No suggestions appeared — typed your text");
      return null;
    }
    if (!c.opt || !c.sure) {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      if (isInput) { setNative(el, ""); fire(el, "input"); }
      return !opts.length ? "No list appeared — choose it yourself" : c.opt ? `Can't tell which option is right (closest: "${c.opt.text}") — choose it yourself` : "No matching option in the list — choose it yourself";
    }
    if (!c.opt.el.isConnected || !shown(c.opt.el)) return "The selected suggestion disappeared. Rescan before filling.";
    press(c.opt.el);
    r.value = c.opt.text;
    await sleep(250);
    return null;
  }

  async function fillRow(r) {
    const { f } = r, el = f.el;
    if (!el.isConnected || el.disabled || el.readOnly || el.getAttribute("aria-disabled") === "true" || !visible(el))
      return "This field changed. Rescan before filling.";
    if (f.group ? f.options.some(o => o.checked !== o.el.checked) :
        f.current !== (f.type === "combobox" ? clean(el.innerText) : el.value) ||
        (f.tag === "select" && f.currentLabel !== clean(el.selectedOptions[0]?.text))) {
      if (norm(readBack(r)) === norm(r.value)) return null;
      return "The value changed after scanning. Rescan before filling.";
    }
    if (f.group) {
      const o = r.option;
      if (!o || !o.el.isConnected || o.el.disabled) return "This answer is no longer available. Rescan before filling.";
      if (!o.el.checked) o.el.click();
      if (!o.el.checked) { o.el.checked = true; fire(o.el, "input", "change"); }
      return null;
    }
    if (f.tag === "select") {
      const o = r.option || (f.options || []).find(x => x.text === r.value);
      if (!o) return `No option matches "${r.value}"`;
      const index = [...el.options].findIndex(item => item.value === o.value && clean(item.text) === o.text &&
        !item.disabled && !item.closest("optgroup[disabled]"));
      if (index < 0) return "The dropdown options changed. Rescan before filling.";
      if (el.value !== o.value || clean(el.selectedOptions[0]?.text) !== o.text) {
        el.selectedIndex = index;
        fire(el, "input", "change");
      }
      return null;
    }
    if (f.datalist && r.option) {
      el.focus(); setNative(el, r.option.value); fire(el, "input", "change"); el.blur();
      r.value = r.option.value;
      return null;
    }
    if (f.combo) return fillCombo(r);
    el.focus();
    setNative(el, r.value);
    fire(el, "input", "change");
    el.blur();
    return null;
  }

  function readBack(r) {
    const { f } = r;
    if (f.combo) {
      if (f.el.tagName !== "INPUT") return clean(f.el.innerText);
      const box = f.el.closest("[class*=container], [class*=control], [class*=select], [class*=combo]") || f.el.parentElement;
      return clean(f.el.value || (box ? box.innerText : ""));
    }
    if (f.group) return (f.options.find(o => o.el.checked) || {}).text || "";
    if (f.tag === "select") { const o = f.el.options[f.el.selectedIndex]; return o ? clean(o.text) : ""; }
    return f.el.value;
  }

  const COLORS = { ok: "#1f9d55", verify: "#e8a400", bad: "#d93025", flag: "#e8a400", find: "#2a5bd7" };
  const elOf = r => (r.f.group ? (r.option || r.f.options[0]).el : shownTarget(r.f.el));
  const originalOutlines = new WeakMap();
  function mark(el, color, dashed) {
    if (!el) return;
    const target = el.type === "radio" ? el.closest("fieldset, .form_question, label") || el : el;
    const properties = ["outline", "outline-offset"];
    if (!color) {
      const original = originalOutlines.get(target);
      if (!original) return;
      properties.forEach((key, i) => target.style.setProperty(key, ...original[i]));
      originalOutlines.delete(target);
      return;
    }
    if (!originalOutlines.has(target)) {
      originalOutlines.set(target, properties.map(key => [
        target.style.getPropertyValue(key), target.style.getPropertyPriority(key),
      ]));
    }
    target.style.outline = "2px " + (dashed ? "dashed " : "solid ") + color;
    target.style.outlineOffset = "2px";
  }

  async function fillApproved() {
    let ok = 0, bad = 0;
    const done = new Map(); // field element → its row, across passes
    for (let pass = 0; pass < 3; pass++) {
      const todo = S.rows.filter(r => r.approved && FILLABLE.has(r.status) && r.value !== "" && !done.has(r.f.el));
      if (!todo.length) break;
      const counts = await fillRows(todo);
      ok += counts.ok; bad += counts.bad;
      todo.forEach(r => done.set(r.f.el, r));
      if (!S.autoFill || !host.isConnected || pass === 2) break; // review-first mode: never fill a question you have not seen
      // answering e.g. Country can load Region's options or reveal new questions: re-read and go again
      await sleep(700);
      if (!host.isConnected) break;
      plan();
      S.rows = S.rows.map(r => (done.has(r.f.el) ? Object.assign(done.get(r.f.el), { n: r.n }) : r));
    }
    // fields waiting for your decision get a dashed outline so you can spot them on the page
    if (host.isConnected) for (const r of S.rows) if (r.status === "flag" && !r.result) mark(elOf(r), COLORS.flag, true);
    const newFields = host.isConnected ? scan().length - S.rows.length : 0;
    try { await logActivity(ok, bad); } catch { /* the form may be filled even if its activity cannot be saved */ }
    return { ok, bad, newFields: Math.max(0, newFields) };
  }

  async function fillRows(todo) {
    let ok = 0, bad = 0;
    for (const r of todo) {
      if (!host.isConnected) break;
      try { r.error = await fillRow(r); }
      catch { r.error = "The portal rejected this field. Review it on the page."; }
      const actual = r.error ? "" : readBack(r);
      const same = r.f.combo ? norm(actual).includes(norm(r.value)) : norm(actual) === norm(r.value);
      r.result = { actual, ok: !r.error && same };
      r.result.ok ? ok++ : bad++;
      if (r.result.ok) { r.approved = false; if (!r.f.group) S.ours.set(r.f.el, actual); } // done: don't offer it again
      if (host.isConnected) mark(elOf(r), !r.result.ok ? COLORS.bad : r.status === "ok" ? COLORS.ok : COLORS.verify);
    }
    return { ok, bad };
  }

  // ---------- tracker ----------
  async function logActivity(ok, bad) {
    if (!S.appId || !ok) return;
    const { tracker } = await chrome.storage.local.get("tracker");
    const app = tracker && tracker.applications.find(a => a.id === S.appId);
    if (!app) return;
    app.activity = [{ t: new Date().toISOString(), text: `Filled ${ok} field(s)${bad ? `, ${bad} problem(s)` : ""} on “${document.title.slice(0, 80)}”`, url: location.origin + location.pathname }, ...(app.activity || [])].slice(0, 200);
    if (!app.status || app.status === "Not started") app.status = "In progress";
    await chrome.storage.local.set({ tracker });
  }
  function matchApp(portal = S.portal) {
    const apps = (S.tracker && S.tracker.applications) || [];
    const host = location.hostname;
    const candidates = apps.filter(app => linked(app, host));
    if (portal?.university) {
      const matching = candidates.filter(app => norm(app.school) === norm(portal.university));
      return matching.length === 1 ? matching[0].id : "";
    }
    // A shared application provider can serve different schools on the same host.
    if (/(?:^|\.)(?:liaisoncas\.com|lianet\.liaisoncas\.com|embark\.com|uni-assist\.de|studielink\.nl|myworkdayjobs\.com|interfolio\.com|academictransfer\.com|slate\.org)$/.test(host)) return "";
    return candidates.length === 1 ? candidates[0].id : "";
  }
  function linked(a, host) {
    if ((a.portalHosts || []).includes(host)) return true;
    try { return new URL(a.portalUrl).hostname === host; } catch { return false; }
  }
  async function linkSite() {
    const { tracker } = await chrome.storage.local.get("tracker");
    const app = tracker && tracker.applications.find(a => a.id === S.appId);
    if (!app) return;
    app.portalHosts = [...new Set([...(app.portalHosts || []), location.hostname])];
    await chrome.storage.local.set({ tracker });
    S.tracker = tracker;
    render(h("div", { class: "msg good" }, `${location.hostname} is now linked to ${app.school}. Review the selected application when you open GradFill.`));
  }

  // ---------- submit guard ----------
  let onBlocked = () => {};
  function buttonText(b) { return clean(b.innerText || b.value || b.getAttribute("aria-label") || ""); }
  document.addEventListener("click", ev => {
    if (!host.isConnected || S.unlocked || !(ev.target instanceof Element) || ev.target.closest("#gradfill-host")) return;
    const b = ev.target.closest("button, input[type=submit], input[type=button], a, [role=button]");
    if (!b || !GF.SUBMIT_LIKE.test(buttonText(b))) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    onBlocked(buttonText(b));
  }, true);
  document.addEventListener("submit", ev => {
    if (!host.isConnected || S.unlocked || !ev.submitter || !GF.SUBMIT_LIKE.test(buttonText(ev.submitter))) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    onBlocked(buttonText(ev.submitter));
  }, true);

  // ---------- panel ----------
  const host = h("div", { id: "gradfill-host" });
  const root = host.attachShadow({ mode: "open" });
  root.append(h("style", {}, `
    :host { all: initial; }
    .panel { color-scheme: light; --surface: #fff; --ink: #1d2433; --control: #fff; --border: #c9d0dc;
      --muted: #536074; --link: #234dc0; --tint: #eef4ff; --badge: #eef1f6;
      --warn: #795000; --violet: #56379b; --ok: #16623a; --bad: #a42722;
      --success-bg: #e3f4e6; --warning-bg: #fff4d6; --error-bg: #fde7e7;
      position: fixed; top: 0; right: 0; width: min(440px, 100vw); height: 100vh; z-index: 2147483646;
      display: flex; flex-direction: column; background: var(--surface); color: var(--ink); box-shadow: -4px 0 24px rgba(0,0,0,.18);
      font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
    @media (prefers-color-scheme: dark) {
      .panel { color-scheme: dark; --surface: #1b1f27; --ink: #eef1f7; --control: #12151b; --border: #4f5a6f;
        --muted: #b9c4d6; --link: #a0baff; --tint: #28344c; --badge: #323d51;
        --warn: #ffd078; --violet: #d3bdff; --ok: #8de2ad; --bad: #ffada7;
        --success-bg: #233a30; --warning-bg: #42351c; --error-bg: #44292c; }
    }
    header { display: flex; align-items: center; gap: 8px; padding: 12px 14px; background: #1d2433; color: #fff; }
    header b { flex: 1; font-size: 15px; }
    header button { background: none; border: 0; color: #fff; font-size: 20px; cursor: pointer; }
    .body { flex: 1; overflow-y: auto; padding: 12px 14px; }
    .foot { padding: 10px 14px; border-top: 1px solid var(--border); display: flex; gap: 8px; flex-wrap: wrap; }
    .muted { color: var(--muted); font-size: 12px; }
    .bar { display: grid; gap: 6px; margin-bottom: 10px; }
    .bar label { display: grid; grid-template-columns: 130px 1fr; align-items: center; gap: 8px; font-size: 13px; }
    select, input[type=text] { width: 100%; box-sizing: border-box; padding: 6px 8px; border: 1px solid var(--border); border-radius: 6px; font: inherit; background: var(--control); color: var(--ink); }
    select option, select optgroup { background: var(--control); color: var(--ink); }
    select option:disabled { color: var(--muted); }
    :focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
    .card { border: 1px solid var(--border); border-left-width: 4px; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; }
    .card.ok { border-left-color: #1f9d55; } .card.verify { border-left-color: #e8a400; }
    .card.flag { border-left-color: #e8a400; border-left-style: dashed; }
    .soft { font-size: 12px; margin: 4px 0 0; color: var(--muted); }
    .where { font-weight: 400; color: var(--muted); }
    .bar label.pick { grid-template-columns: 1fr; font-weight: 600; background: var(--tint); color: var(--ink); padding: 8px; border-radius: 8px; }
    .teach { margin-top: 6px; font-size: 12px; } .teach summary { cursor: pointer; color: var(--link); }
    .teach select { margin-top: 4px; font-size: 13px; }
    .card.manual, .card.upload { border-left-color: #6b4fbb; } .card.none { border-left-color: #9aa3b2; }
    .top { display: flex; gap: 8px; align-items: flex-start; }
    .top .lbl { flex: 1; text-align: start; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; font-weight: 600; cursor: pointer; }
    .top .lbl:hover { color: var(--link); text-decoration: underline; }
    .portal { padding-bottom: 10px; border-bottom: 1px solid var(--border); margin-bottom: 10px; overflow-wrap: anywhere; }
    .portal strong { display: block; font-size: 16px; }
    .portal summary { cursor: pointer; color: var(--link); padding: 6px 0; }
    .portal ul { padding-inline-start: 20px; margin: 4px 0; }
    .portal a { color: var(--link); }
    .required-nav { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:6px; background:var(--warning-bg); }
    .required-nav[hidden] { display:none; }
    .required-nav button { padding:4px 8px; }
    .badge { font-size: 11px; padding: 1px 6px; border-radius: 10px; background: var(--badge); color: var(--ink); white-space: nowrap; }
    .note { font-size: 12px; margin: 4px 0 0; color: var(--warn); }
    .card.manual .note, .card.upload .note { color: var(--violet); } .card.none .note { color: var(--muted); }
    .val { margin-top: 6px; }
    .res { font-size: 12px; margin-top: 4px; font-weight: 600; } .res.ok { color: var(--ok); } .res.bad { color: var(--bad); }
    button.act { padding: 8px 12px; border-radius: 6px; border: 1px solid #2a5bd7; background: #2a5bd7; color: #fff; font: inherit; cursor: pointer; }
    button.sec { background: transparent; color: var(--link); }
    button:disabled { opacity: .5; cursor: default; }
    .msg { padding: 10px; border-radius: 8px; margin-bottom: 10px; font-size: 13px; background: var(--tint); color: var(--ink); }
    .msg.warn { background: var(--warning-bg); } .msg.err { background: var(--error-bg); } .msg.good { background: var(--success-bg); }
    .guard { margin-top: 14px; padding-top: 10px; border-top: 1px dashed var(--border); font-size: 13px; }
    .row2 { display: flex; gap: 6px; margin-top: 6px; }
    .field-group { margin: 16px 0 8px; font-size: 14px; }
    .field-summary { margin: 12px 0; }
    .field-summary > summary { cursor: pointer; padding: 8px 0; font-weight: 600; }
    .card details > summary { cursor: pointer; color: var(--link); }
    .mode { padding: 8px 0; font-size: 13px; color: var(--muted); }
    .foot .act:first-child { flex: 1; }
    .bar label.pick { border: 1px solid var(--border); }

  `));
  const panel = h("div", { class: "panel", role: "dialog", "aria-label": "GradFill review panel" });
  root.append(panel);

  function portalSummary() {
    const portal = S.portal;
    const name = portal?.university || location.hostname;
    const box = h("section", { class: "portal", "aria-label": "Application portal" },
      h("strong", {}, name), h("span", { class: "muted" },
        portal?.university ? location.hostname : "University unconfirmed"));
    if (portal?.requirements?.length) {
      box.append(h("details", {}, h("summary", {}, "Requirements shown on this page (" + portal.requirements.length + ")"),
        h("ul", {}, portal.requirements.map(text => h("li", {}, text)))));
    }
    const guides = portal?.university ? GF.programGuides?.(portal.university) || [] : [];
    if (guides.length) box.append(h("details", {}, h("summary", {}, "Official admissions guidance"),
      h("small", { class: "muted" }, "Selected program details checked 29 Nov 2026. See the guide for your entry year."),
      h("ul", {}, guides.map(guide => h("li", {}, h("a", {
        href: guide.url, target: "_blank", rel: "noopener noreferrer",
      }, guide.title), guide.items?.length ? h("ul", {}, guide.items.map(item => h("li", {}, item))) : null)))));
    return box;
  }

  function needsRequiredAnswer(row) {
    const { f } = row;
    if (!f.required || !f.el.isConnected) return false;
    if (f.group) {
      if (f.type === "checkbox" && f.options.some(o => o.el.required && !o.el.checked)) return true;
      return !f.options.some(o => o.el.checked);
    }
    if (f.type === "file") return !f.el.files?.length;
    if (f.tag === "select") return !f.el.value.trim() || GF.isPlaceholder(f.el.selectedOptions[0]?.text || "");
    const value = String(f.el.value ?? f.el.innerText ?? "").trim();
    return !value || (f.combo && GF.isPlaceholder(value));
  }

  function updateRequiredCount(count) {
    const nav = panel.querySelector(".required-nav");
    if (!nav) return;
    nav.hidden = !count;
    nav.firstChild.textContent = count + " required " + (count === 1 ? "answer" : "answers") + " still blank";
  }
  function refreshRequiredCount(event) {
    if (host.isConnected && !S.filling && event.target !== host)
      updateRequiredCount(S.rows.filter(needsRequiredAnswer).length);
  }
  document.addEventListener("input", refreshRequiredCount, true);
  document.addEventListener("change", refreshRequiredCount, true);

  function render(message) {
    panel.replaceChildren();
    panel.append(h("header", {}, h("b", {}, "GradFill · Fill this page"),
      h("button", { title: "Close", "aria-label": "Close", onclick: closePanel }, "×")));
    const body = h("div", { class: "body" });
    panel.append(body);
    body.append(portalSummary());
    if (message) body.append(message);

    if (!hasProfile()) {
      body.append(h("div", { class: "msg warn" }, "Your details are empty. Add them in GradFill settings first.",
        h("div", { class: "row2" }, h("button", { class: "act", onclick: () => chrome.runtime.sendMessage({ type: "open-options" }) }, "Open settings"))));
      return;
    }

    // linked application + list-entry pickers
    const apps = (S.tracker && S.tracker.applications) || [];
    const bar = h("div", { class: "bar" });
    const appSel = h("select", { onchange: e => { S.appId = e.target.value; render(); } },
      h("option", { value: "" }, apps.length ? "— not linked —" : "— add schools on the tracker site —"),
      apps.map(a => h("option", { value: a.id, selected: a.id === S.appId }, `${a.school}${a.program ? " · " + a.program : ""}`)));
    if (apps.length) {
      const tracker = h("details", { class: "field-summary" }, h("summary", {}, "Application tracker"),
        h("label", {}, "Application", appSel));
      bar.append(tracker);
    }
    const chosen = apps.find(a => a.id === S.appId);
    if (chosen && !linked(chosen, location.hostname))
      bar.append(h("div", { class: "msg warn" }, `This site (${location.hostname}) isn't linked to ${chosen.school} yet. `,
        h("button", { class: "act sec", onclick: linkSite }, "Link this site")));
    const lists = [...new Set(S.rows.map(r => r.list).filter(Boolean))];
    const needsActive = S.rows.some(r => r.key && r.key.startsWith("*") && r.notes.some(n => n.startsWith("Date field")));
    for (const sec of GF.LIST_SECTIONS) {
      if (!lists.includes(sec) && !(needsActive && sec !== "recommenders")) continue;
      // rows whose entry comes from a numbered heading ("Recommender 2") don't follow the picker
      if (S.rows.filter(r => r.list === sec).every(r => r.f.section && r.f.section.sec === sec && r.f.section.index != null)) continue;
      const entries = S.profile[sec] || [];
      const needsChoice = ["employment", "research"].includes(sec) && !S.chosen[sec] &&
        entries.filter(entry => Object.values(entry).some(Boolean)).length > 1;
      const sel = h("select", { "aria-label": `Which ${title(sec).toLowerCase()} entry`, onchange: e => switchEntry(sec, Number(e.target.value)) },
        needsChoice ? h("option", { value: "", selected: true, disabled: true }, "— choose an entry —") : null,
        entries.map((e, i) => Object.values(e).some(Boolean) || i === S.ctx[sec]
          ? h("option", { value: i, selected: !needsChoice && i === S.ctx[sec] }, `#${i + 1} ${entryName(sec, e)}`) : null));
      const ask = { recommenders: "Which recommender?", education: "Which education?", employment: "Which job?", publications: "Which publication?", research: "Which research experience?" }[sec];
      bar.append(h("label", { class: "pick" }, ask, sel));
    }
    if (needsActive) {
      const sel = h("select", { onchange: e => { S.active = e.target.value || null; replan(); } },
        h("option", { value: "" }, "— choose —"),
        ["education", "employment"].map(s => h("option", { value: s, selected: S.active === s }, title(s))));
      bar.append(h("label", {}, "Dates on this page are for", sel));
    }
    body.append(bar);
    const settingsButton = h("button", { class: "act sec", onclick: () => chrome.runtime.sendMessage({ type: "open-options" }) }, "Edit saved details");
    body.append(h("div", { class: "mode" }, S.autoFill ? "Automatic fill is on. Review highlighted answers below." : "Review mode. Select answers, then press Fill selected.", settingsButton));

    const completed = S.rows.filter(row => row.result?.ok);
    const required = S.rows.filter(needsRequiredAnswer);
    const attention = S.rows.filter(row => !row.result?.ok && (row.status === "flag" || row.result ||
      (row.documentKind && !row.f.el.files?.length) ||
      (!FILLABLE.has(row.status) && required.includes(row)) || (row.status === "none" && row.list)));
    const ready = S.rows.filter(row => !row.result && ["ok", "verify"].includes(row.status));
    const other = S.rows.filter(row => !completed.includes(row) && !attention.includes(row) && !ready.includes(row));
    const nextRequired = () => { const row = S.rows.find(needsRequiredAnswer); if (row) locate(row); };
    body.append(h("div", { class: "required-nav" }, h("span", { role: "status" }),
      h("button", { class: "act sec", onclick: nextRequired }, "Show first")));
    updateRequiredCount(required.length);
    body.append(h("p", { class: "muted", role: "status" },
      completed.length + " filled · " + ready.length + " ready · " + attention.length + " need attention"));
    for (const [heading, rows] of [["Needs your attention", attention], ["Ready to fill", ready]]) {
      if (rows.length) body.append(h("h2", { class: "field-group" }, heading + " (" + rows.length + ")"), ...rows.map(card));
    }
    for (const [heading, rows] of [["Filled answers", completed], ["Other fields · answer on the application", other]]) {
      if (rows.length) body.append(h("details", { class: "field-summary" },
        h("summary", {}, heading + " (" + rows.length + ")"), rows.map(card)));
    }
    if (!S.rows.length) body.append(h("p", { class: "msg" }, "No supported fields on this page. Open an application section and choose Rescan."));

    body.append(guardBox());

    const n = S.rows.filter(r => r.approved).length;
    panel.append(h("div", { class: "foot" },
      h("button", { class: "act", disabled: !n, onclick: doFill }, "Fill " + n + " selected"),
      h("button", { class: "act sec", onclick: replan }, "Rescan page"),
      h("button", { class: "act sec", onclick: closePanel }, "Done")));
  }

  function documentPicker(row) {
    const files = S.documents.filter(file => file.kind === row.documentKind);
    if (!files.length) return h("p", { class: "soft" }, "Add a PDF in GradFill Settings, or use the page’s own file picker.");
    const choice = h("select", { "aria-label": "PDF for " + row.label },
      h("option", { value: "" }, "— choose a saved PDF —"),
      files.map(file => h("option", { value: file.id }, file.label && file.label !== file.name ? file.label + " (" + file.name + ")" : file.name)));
    const feedback = h("p", { class: "soft", role: "status" });
    const button = h("button", { class: "act sec", type: "button", disabled: true, onclick: async () => {
      button.disabled = true;
      try {
        const { documents } = await chrome.storage.local.get("documents");
        const doc = documents?.find(file => file.id === choice.value && file.kind === row.documentKind);
        const input = row.f.el;
        if (!doc || !input.isConnected || input.disabled || input.type !== "file")
          throw new Error("This upload field changed. Rescan and select the PDF again.");
        if (input.files?.length) throw new Error("This field already has a file. Remove it on the page before replacing it.");
        const selectedName = doc.label ? doc.label + " (" + doc.name + ")" : doc.name;
        if (!window.confirm("Attach " + selectedName + " to " + location.hostname + "?\nThe portal may upload it immediately.")) return;
        if (!input.isConnected || input.disabled || input.files?.length)
          throw new Error("This upload field changed. Rescan before attaching.");
        const transfer = new DataTransfer();
        transfer.items.add(new File([Uint8Array.fromBase64(doc.data)], doc.name, { type: "application/pdf" }));
        input.files = transfer.files;
        if (input.files?.[0]?.name !== doc.name) throw new Error("The field did not accept the file.");
        fire(input, "input", "change");
        feedback.textContent = "Selected " + doc.name + ". Check that the portal accepted it.";
      } catch (error) {
        feedback.textContent = error.message;
      } finally {
        button.disabled = !choice.value;
      }
    } }, "Attach selected PDF");
    choice.addEventListener("change", () => { button.disabled = !choice.value; });
    return h("div", { class: "val" }, choice, button, feedback);
  }

  function card(r) {
    const fillable = FILLABLE.has(r.status);
    const badge = r.result?.ok ? "Filled" : { ok: "Ready", verify: "Ready", flag: "Review", manual: "Manual", upload: "Attach PDF", none: "Missing" }[r.status];
    const box = fillable ? h("input", { type: "checkbox", "aria-label": `Fill ${r.label}`, checked: r.approved,
      onchange: e => {
        r.approved = e.target.checked;
        const count = S.rows.filter(row => row.approved).length;
        const action = panel.querySelector(".foot .act");
        action.textContent = "Fill " + count + " selected";
        action.disabled = !count;
      } }) : null;
    const where = r.f.section && !norm(r.label).includes(norm(r.f.section.heading)) ? h("span", { class: "where" }, `${r.f.section.heading} › `) : null;
    const lbl = h("button", { type: "button", class: "lbl", title: "Show on page", onclick: () => locate(r) }, where, r.label, r.f.required ? " *" : "");
    const el = h("div", { class: `card ${r.status}` }, h("div", { class: "top" }, box, lbl, h("span", { class: "badge" }, badge)));

    if (fillable || (r.status === "none" && r.key && r.f.type !== "file")) {
      let input;
      if (r.f.options) {
        input = h("select", { "aria-label": `Value for ${r.label}`, onchange: e => {
          const o = e.target.value === "" ? null : r.f.options[Number(e.target.value)];
          Object.assign(r, { option: o, value: o ? o.text : "", approved: !!o, status: o ? "flag" : "none" });
          if (o && !r.notes.includes("Chosen by you")) r.notes.push("Chosen by you");
          render();
        } }, h("option", { value: "" }, "— leave unchanged —"),
          r.f.options.map((o, i) => clean(o.text) ? h("option", { value: i, selected: r.option === o }, o.text) : null));
      } else {
        input = h("input", { type: "text", value: r.value, "aria-label": `Value for ${r.label}`, onchange: e => {
          Object.assign(r, { value: e.target.value, approved: !!e.target.value, status: e.target.value ? "flag" : "none" });
          if (!r.notes.includes("Typed by you")) r.notes.push("Typed by you");
          render();
        } });
      }
      el.append(h("div", { class: "val" }, input));
    }
    if (r.documentKind) el.append(documentPicker(r));
    if (r.status !== "manual" && r.status !== "upload") {
      const current = S.maps[learnKey(r.f)] || "";
      el.append(h("details", { class: "teach", open: !!current && current !== "" && r.status === "none" },
        h("summary", {}, current ? "Change saved field mapping" : "Use a different saved detail"),
        h("select", { "aria-label": `Which of your details goes in ${r.label}`, onchange: e => teach(r, e.target.value) }, teachOptions(current))));
    }
    for (const n of r.notes) el.append(h("p", { class: "note" }, "⚠ ", n));
    if (r.soft?.length) el.append(h("details", { class: "soft" }, h("summary", {}, "Why this answer"),
      r.soft.map(note => h("p", {}, note))));
    if (r.result) el.append(h("p", { class: `res ${r.result.ok ? "ok" : "bad"}` },
      r.result.ok ? `✓ Checked: page shows "${r.result.actual}"` : `✗ ${r.error || `Page shows "${r.result.actual}", expected "${r.value}"`}`));
    return el;
  }

  function locate(r) {
    const el = elOf(r);
    if (!el.isConnected) { replan(); return; }
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    mark(el, COLORS.find);
    setTimeout(() => { if (!r.result) mark(el, r.status === "flag" ? COLORS.flag : "", r.status === "flag"); }, 1800);
  }

  function guardBox() {
    const app = ((S.tracker && S.tracker.applications) || []).find(a => a.id === S.appId);
    const word = app ? app.school : "SUBMIT";
    if (S.unlocked) return h("div", { class: "guard" }, "Submit buttons are unlocked on this page. GradFill still will not click them — that is yours.");
    const inp = h("input", { type: "text", placeholder: `Type ${word} to unlock`, "aria-label": "Unlock submit" });
    return h("details", { class: "guard" }, h("summary", {}, "Ready to continue?"),
      "Review complete? Close GradFill with Done, then continue on the application.",
      h("div", { class: "row2" }, inp, h("button", { class: "act sec", onclick: () => {
        if (inp.value.trim() === word) { S.unlocked = true; render(h("div", { class: "msg" }, "Unlocked for this page only.")); }
        else inp.value = "";
      } }, "Unlock")));
  }

  // Picking another recommender / degree / job: re-read the page and fill that entry instead.
  async function switchEntry(sec, i) {
    if (S.filling) return;
    if (S.entryForms[sec] && !S.entryForms[sec].isConnected) { replan(); return; }
    S.ctx[sec] = i;
    S.chosen[sec] = true;
    S.rows.forEach(r => mark(elOf(r), ""));
    plan();
    // the new entry has nothing for a box GradFill filled from the old one: empty it, never leave the old person's value
    for (const r of S.rows) {
      const el = r.f.el;
      if (r.list !== sec || FILLABLE.has(r.status) || r.f.group || !S.ours.has(el)) continue;
      if (norm(S.ours.get(el)) !== norm(readBack(r))) continue; // you changed it yourself: leave it
      if (el.tagName === "SELECT") { const blank = [...el.options].find(o => GF.isPlaceholder(o.text)); el.value = blank ? blank.value : ""; fire(el, "input", "change"); }
      else { setNative(el, ""); fire(el, "input", "change"); }
      S.ours.delete(el);
      r.soft.push(`Emptied: ${title(sec)} #${i + 1} has nothing saved for this`);
    }
    if (S.autoFill) await doFill(); else render();
  }

  function replan() {
    if (S.filling) return;
    S.rows.forEach(r => mark(elOf(r), ""));
    plan();
    render();
  }

  async function doFill() {
    if (S.filling) return;
    S.filling = true;
    let result;
    try { result = await fillApproved(); }
    finally { S.filling = false; }
    if (!host.isConnected) return;
    const { ok, bad, newFields } = result;
    const waiting = S.rows.filter(r => r.status === "flag" && !r.result).length;
    const yours = S.rows.filter(r => (r.status === "manual" || r.status === "upload") && needsRequiredAnswer(r)).length;
    const msg = h("div", { class: `msg ${bad ? "err" : "good"}` },
      ok + " answers filled." + (bad ? " " + bad + " could not be filled." : ""),
      waiting ? " Review " + waiting + " answers under Needs your attention." : "",
      yours ? " Complete required uploads or manual answers on the application." : "",
      newFields ? " New questions appeared. Choose Rescan page." : "");
    render(msg);
    panel.querySelector(".body").scrollTop = 0;
  }

  onBlocked = text => {
    show();
    render(h("div", { class: "msg err" }, `Blocked “${text}”. Choose Done after reviewing your answers to continue on the portal.`));
  };

  async function load() {
    const got = await chrome.storage.local.get(["profile", "tracker", "settings", "mappings", "documents"]);
    S.allMaps = got.mappings || {};
    S.maps = S.allMaps[location.hostname] || {};
    S.autoFill = (got.settings || {}).autoFill !== false; // on unless you turn it off in settings
    S.profile = got.profile || null;
    S.documents = (got.documents || []).map(({ id, name, kind, label }) => ({ id, name, kind, label }));
    S.tracker = got.tracker || null;
    S.appId = matchApp();
  }

  function closePanel() {
    host.remove();
    S.unlocked = false;
    S.rows.forEach(r => mark(elOf(r), ""));
  }

  function show() {
    if (!host.isConnected) document.documentElement.append(host);
  }

  const hasProfile = () => S.profile && GF.SECTIONS.some(section => {
    const values = S.profile[section.id];
    const entries = Array.isArray(values) ? values : [values];
    return entries.some(entry => entry && section.fields.some(field => !!entry[field.k]));
  });
  // Clicking the icon = scan, and (unless turned off) fill the fields GradFill is sure about.
  async function start() {
    if (S.filling) return;
    await load();
    if (S.filling) return;
    S.rows.forEach(r => mark(elOf(r), ""));
    plan();
    show();
    if (S.autoFill && hasProfile()) await doFill(); else render();
  }
  document.addEventListener("focusin", event => {
    if (!host.isConnected || !event.target.matches?.("input, select, textarea")) return;
    const modal = event.target.closest(DIALOG);
    const section = modal && classify(clean(dialogTitle(modal)))?.sec;
    if (["employment", "research"].includes(section) && (!S.entryForms[section] || !modal.contains(S.entryForms[section]))) replan();
  });
  window.__gradfill = { show: start, state: S, fill: doFill, render };
  start();
})();
