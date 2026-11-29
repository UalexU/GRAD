// Read the portal the applicant opened. University branding identifies a site;
// document instructions belong only to the current page and application cycle.
(() => {
  const knownHosts = new Map(Object.entries({
    "columbia.edu": "Columbia University", "stanford.edu": "Stanford University",
    "mit.edu": "Massachusetts Institute of Technology", "yale.edu": "Yale University",
    "msu.edu": "Michigan State University", "jhu.edu": "Johns Hopkins University",
    "ox.ac.uk": "University of Oxford", "cam.ac.uk": "University of Cambridge",
    "ucl.ac.uk": "University College London", "ethz.ch": "ETH Zurich",
    "epfl.ch": "EPFL", "tum.de": "Technical University of Munich",
    "tudelft.nl": "Delft University of Technology", "kuleuven.be": "KU Leuven",
  }));
  const institution = /(?<!\p{L})(?:university|universit[aä]t|universit[eé]|universidad|universiteit|università|universidade|college|institute of technology|école polytechnique)(?!\p{L})/iu;
  const generic = /\b(?:apply|choose|select|attended|list|previous|prior|search|which|other|portal|application|admission|requirements?|history|documents?|code|name of|your|my|home page)\b/i;
  const clean = text => (text || "").replace(/\s+/g, " ").trim();
  function visible(node) {
    return !node.closest("#gradfill-host, [hidden], [aria-hidden=true], [inert]") &&
      node.getClientRects().length > 0 && getComputedStyle(node).visibility === "visible";
  }
  function schoolName(text) {
    const names = [];
    for (const part of text.split(/\s*[|–—]\s*|\s+-\s+/)) {
      const name = clean(part).replace(/\s+logo$/i, "").replace(/\s+(?:Graduate |Postgraduate |Doctoral )?(?:Admissions|Application Portal)$/i, "");
      if (/^(?:graduate|undergraduate|doctoral|previous|your) (?:school|college|university)$/i.test(name)) continue;
      if (name.length < 5 || name.length > 90 || !institution.test(name) || generic.test(name) ||
          !/^[\p{Lu}][\p{L}\p{M}\s.,&’'-]*$/u.test(name) || name.split(/\s+/).length < 2) continue;
      names.push(name);
    }
    return names;
  }
  function detectSchool(doc) {
    const host = doc.location.hostname.toLowerCase();
    for (const [domain, university] of knownHosts) {
      if (host === domain || host.endsWith("." + domain)) return { university, source: host };
    }
    // Shared portals have many school names in prior education and choices. Use
    // only branding, never an applicant entry, program list or domain substring.
    const candidates = new Map();
    function add(text) {
      for (const name of schoolName(text)) candidates.set(name.toLowerCase(), name);
    }
    add(doc.title);
    for (const node of doc.querySelectorAll("header h1, [role=banner] h1, main > h1, body > h1, header img[alt], [role=banner] img[alt]")) {
      if (visible(node)) add(node.alt || node.innerText);
    }
    let source = "Page title or heading";
    for (const select of doc.querySelectorAll("select")) {
      if (!visible(select)) continue;
      const label = clean(select.getAttribute("aria-label") || [...select.labels].map(el => el.innerText).join(" "));
      if (!/\b(?:destination|receiving|target) (?:university|institution)|(?:university|institution) (?:you are |you're )?(?:applying to|of application)/i.test(label)) continue;
      const names = schoolName(select.selectedOptions[0]?.text || "");
      if (names.length && !candidates.size) source = "Destination selected on this page";
      for (const name of names) candidates.set(name.toLowerCase(), name);
    }
    if (candidates.size === 1) return { university: candidates.values().next().value, source };
    return { university: "", source: "" };
  }
  const requirement = /\b(?:must|require[ds]?|optional|waived?|exempt|deadline|upload|submit|provide|mandatory|include|erforderlich|einreichen|frist|obligatoire|requis|facultatif|obligatorio|requerido|opcional|verplicht)\b/i;
  const material = /\b(?:transcripts?|degrees?|diplomas?|references?|referees?|recommend\w*|cv|r[eé]sum[eé]|statements?|proposals?|fellowships?|fees?|funding|scholarships?|applications?|test|scores?|ielts|toefl|gre|english|certific\w*|ects|credit[s]?|deadline|writing sample|portfolios?|zeugnis\w*|lebenslauf|relev[eé]s?|lettres?|expediente|t[ií]tulo|cijferlijst)\b/i;
  function readRequirements(doc) {
    const result = new Set();
    for (const node of doc.querySelectorAll("p, li, .form_label, .instructions, [role=note]")) {
      if (!visible(node) || node.closest("nav, footer, [role=navigation]") ||
          node.querySelector("p, li, input, textarea, select, [contenteditable=true]")) continue;
      const text = clean(node.innerText);
      if (!text || text.length > 600 || !material.test(text)) continue;
      if (requirement.test(text)) result.add(text);
      else if (node.matches("li")) {
        // A short list item can inherit its meaning from the immediately preceding heading.
        const heading = node.parentElement.previousElementSibling;
        if (heading?.matches("h2, h3, h4, legend, [role=heading]") && visible(heading) &&
            /^(?:(?:required|optional) (?:application )?(?:materials|documents)|(?:application|admission) requirements)[:.]?$/i.test(clean(heading.innerText))) {
          result.add(clean(heading.innerText) + " · " + text);
        }
      }
      if (result.size >= 16) break;
    }
    return [...result];
  }
  GF.detectPortal = doc => ({ ...detectSchool(doc), requirements: readRequirements(doc) });
})();
