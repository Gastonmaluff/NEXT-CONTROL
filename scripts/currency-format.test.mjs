import assert from "node:assert/strict";
import test from "node:test";

import { formatCurrencyPYG, formatGuaraniInput, parseGuaraniInput } from "../src/utils/formatters.ts";

test("formats complete guaraní amounts with the same prefix and dot grouping", () => {
  assert.equal(formatCurrencyPYG(34_500_000), "Gs. 34.500.000");
  assert.equal(formatCurrencyPYG(1_245_680_000), "Gs. 1.245.680.000");
  assert.equal(formatCurrencyPYG(999), "Gs. 999");
  assert.equal(formatCurrencyPYG(1_000), "Gs. 1.000");
  assert.equal(formatCurrencyPYG(-34_500_000), "Gs. -34.500.000");
  assert.equal(formatCurrencyPYG(0), "Gs. 0");
  assert.equal(formatCurrencyPYG(1_000.5), "Gs. 1.001");
});

test("editable monetary inputs remain numeric and retain their separate currency prefix", () => {
  assert.equal(formatGuaraniInput(34_500_000), "34.500.000");
  assert.equal(formatGuaraniInput(0), "");
  assert.equal(parseGuaraniInput("Gs. 34.500.000"), 34_500_000);
});
