const fold = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function jobSearchTerms(query) {
  return fold(query).match(/\.?[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)*[+#]*/gu) || [];
}

export function matchesJobSearch(terms, ...fields) {
  if (!terms.length) return true;
  const haystack = fold(fields.join(" "));
  return terms.every((term) => haystack.includes(term));
}
