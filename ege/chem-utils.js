/* Chemical notation helpers. The editor uses Unicode indexes and charges. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ChemUtils = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const subs = "₀₁₂₃₄₅₆₇₈₉";
  const supers = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  function convertChars(text, kind) {
    const digits = kind === "sub" ? subs : supers;
    return String(text).replace(/[0-9+-]/g, c => {
      if (/[0-9]/.test(c)) return digits[Number(c)];
      if (kind === "super") return c === "+" ? "⁺" : "⁻";
      return c;
    });
  }
  function formatFormula(raw) {
    // Charged groups use ^: SO4^2- -> SO₄²⁻. Bare digits are chemical indexes.
    // A number at the start of the formula is a stoichiometric coefficient.
    let value = String(raw || "").trim().replace(/<->/g, "⇄").replace(/->/g, "→");
    value = value.replace(/\^(\d*)([+-])/g, (_whole, number, sign) => convertChars(number + sign, "super"));
    value = value.replace(/([A-Za-z\)\]])(\d+)/g, (_whole, atom, number) => atom + convertChars(number, "sub"));
    return value;
  }
  return { convertChars, formatFormula };
});
