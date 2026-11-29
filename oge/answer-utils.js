/* Shared, testable answer grading for the OGE trainer. */
(function (root) {
  "use strict";
  function grade(expectedValue, actualValue, mode = "auto") {
    if (mode === "manual") return null;
    const expected = String(expectedValue ?? "").trim();
    const actual = String(actualValue ?? "").trim();
    if (!expected) return null;
    if (/^\d[\d\s,;]*$/.test(expected)) {
      const digits = value => value.replace(/\D/g, "");
      if (mode === "ordered") return digits(expected) === digits(actual);
      const sorted = value => digits(value).split("").sort().join("");
      return sorted(expected) === sorted(actual);
    }
    return expected.replace(/\s+/g, "").toLowerCase() === actual.replace(/\s+/g, "").toLowerCase();
  }
  const api = { grade };
  root.OGE_ANSWER_UTILS = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
