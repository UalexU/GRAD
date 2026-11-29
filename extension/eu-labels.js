// Only translate complete labels. A substring such as “nom” also occurs in
// institution names, prior surnames, and questions about other people.
(() => {
  const normalized = label => (label || "").normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replace(/[’']/g, " ").replace(/[*:]/g, "").replace(/\s+/g, " ").trim();
  const labels = new Map();
  const equivalents = {
    "First name": ["vorname", "prenom", "nombre de pila", "primer nombre", "nombre"],
    "Last name": ["nachname", "familienname", "nom de famille", "nom", "apellidos", "apellido"],
    "Email": ["e-mail-adresse", "e-mail adresse", "adresse e-mail", "adresse electronique", "courriel", "correo electronico"],
    "Postal code": ["postleitzahl", "plz", "code postal", "codigo postal"],
    "Country of citizenship": ["staatsangehorigkeit", "nationalite", "nacionalidad"],
    "Country of birth": ["geburtsland", "pays de naissance", "pais de nacimiento"],
    "City of birth": ["geburtsstadt", "ville de naissance", "ciudad de nacimiento"],
  };
  for (const [english, variants] of Object.entries(equivalents)) {
    for (const text of variants) labels.set(text, english);
  }

  const otherPerson = /notfallkontakt|erziehungsberechtigte|eltern|kontaktperson im notfall|contact d.urgence|personne [àa] pr[ée]venir|contacto de emergencia|tutor legal|representante legal|\b(?:padre|madre|p[èe]re|m[èe]re|vater|mutter)\b/i;
  GF.OTHER_PERSON = new RegExp(GF.OTHER_PERSON.source + "|" + otherPerson.source, "i");
  GF.HEADINGS.unshift(
    ["other", otherPerson, "other person"],
    ["recommenders", /referenzperson|gutachter|recommandant|personne de r[ée]f[ée]rence|recomendante|persona de referencia/i, "recommender"],
    ["education", /formation acad[ée]mique|formaci[oó]n acad[ée]mica|schulbildung|hochschulbildung/i, "education"],
    ["employment", /berufserfahrung|exp[ée]rience professionnelle|experiencia profesional/i, "employment"],
    ["current_address", /adresse actuelle|direcci[oó]n actual|aktuelle (?:adresse|anschrift)/i, "current address"],
    ["address", /adresse permanente|direcci[oó]n permanente|st[äa]ndige (?:adresse|anschrift)/i, "permanent address"]
  );
  const match = GF.pickKey;
  GF.pickKey = (field, context) => {
    const label = normalized(field.label);
    if (otherPerson.test(field.label) || field.section?.sec === "other") return null;
    if (/^(?:nom de l etablissement|nombre de la institucion|name der hochschule)$/.test(label)) return null;
    const canonical = labels.get(label);
    if (!canonical) return match(field, context);
    const sec = field.section?.sec;
    if (sec === "recommenders" && /birth|citizenship/.test(canonical)) return null;
    if (["education", "employment", "research", "publications"].includes(sec)) return null;
    const translated = { ...field, label: canonical };
    const translatedContext = (field.section ? field.section.word + " " : "") + canonical;
    const result = match(translated, translatedContext);
    if (!result) return null;
    if (canonical === "Postal code" && ["current address", "permanent address"].includes(field.section?.word)) {
      return { ...result, key: (sec === "current_address" ? "current_address" : "address") + ".postal_code", conf: "high" };
    }
    if (["nom", "nombre"].includes(label)) return { ...result, conf: "low", why: "Confirm whose name the form needs" };
    return result;
  };
})();
