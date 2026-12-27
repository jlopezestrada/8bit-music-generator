// The languages of the game. English texts are the keys of the other languages.

const languages = new Map([["en", { name: "English", texts: {} }]]);
let current = "en";
const missing = new Set();

export function addLanguage(id, name, texts) {
  languages.set(id, { name, texts });
}

export function listLanguages() {
  return [...languages].map(([id, { name }]) => ({ id, name }));
}

export function setLanguage(id) {
  current = languages.has(id) ? id : "en";
}

export function getLanguage() {
  return current;
}

/**
 * Translate a text. Values go in place of their names: tr("You have {count} notes", { count: 5 }).
 */
export function tr(text, values) {
  let result = text;
  if (current !== "en" && text) {
    result = languages.get(current).texts[text];
    if (result === undefined) {
      missing.add(text);
      result = text;
    }
  }
  return values ? result.replace(/\{(\w{2,})\}/g, (match, key) => (key in values ? tr(String(values[key])) : match)) : result;
}

/** Texts that were asked for and have no translation, for the tests. */
export function missingTexts() {
  return [...missing];
}
