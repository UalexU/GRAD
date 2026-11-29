const assert = require("node:assert/strict");
globalThis.GF = {};
for (const file of ["schema", "matcher", "eu-labels"]) require("../extension/" + file + ".js");
function match(label, section = null, autocomplete = "") {
  return GF.pickKey({ label, section, autocomplete, id: "", name: "", type: "text" }, label);
}
for (const [label, key] of [
  ["Vorname", "personal.first_name"], ["Prénom", "personal.first_name"], ["Apellidos", "personal.last_name"],
  ["Adresse électronique", "contact.email"], ["Correo electrónico", "contact.email"], ["E-Mail-Adresse", "contact.email"],
  ["Nationalité", "citizenship.country_of_citizenship"], ["País de nacimiento", "citizenship.country_of_birth"],
  ["Geburtsstadt", "citizenship.city_of_birth"], ["Geburtsland", "citizenship.country_of_birth"],
]) assert.equal(match(label)?.key, key, label);
assert.equal(match("Nom")?.conf, "low");
assert.equal(match("Nombre")?.conf, "low");
assert.equal(match("Code postal")?.conf, "low");
assert.equal(match("Postleitzahl", {sec:"current_address", word:"current address", heading:"Aktuelle Adresse"})?.key, "current_address.postal_code");
assert.equal(match("Código postal", {sec:"address", word:"permanent address", heading:"Dirección permanente"})?.key, "address.postal_code");
assert.equal(match("Prénom", {sec:"recommenders", word:"recommender"})?.key, "recommenders.*.first_name");
assert.equal(match("Courriel", {sec:"other", word:"other person"}, "email"), null);
assert.equal(match("Nom de l’établissement", null, "name"), null);
assert.equal(match("Correo electrónico de contacto de emergencia", null, "email"), null);
assert.equal(match("Geburtsland", {sec:"recommenders", word:"recommender"}), null);
console.log("PASS: localized identity labels, scoped addresses, and other-person exclusions");
