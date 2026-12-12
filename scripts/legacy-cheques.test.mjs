import assert from "node:assert/strict";
import test from "node:test";
import { chequeNumberError, sameExcelCheque } from "../src/utils/legacyCheques.ts";

const issued = { tipo: "emitido", fechaEmisionCheque: "2026-11-10", numeroCheque: "", cargaHistoricaExcel: true };
const row = { ...issued, terceroNombre: "Ejemplo S.A.", monto: 120000, fechaCobroCheque: "2027-01-15" };

test("legacy issued cheque can leave the number genuinely blank", () => {
  assert.equal(chequeNumberError(issued), "");
});

test("regular issued and received cheques still require a number", () => {
  for (const tipo of ["emitido", "recibido"]) {
    assert.match(chequeNumberError({ ...issued, tipo, cargaHistoricaExcel: false, numeroCheque: " " }), /numero/);
    assert.equal(chequeNumberError({ ...issued, tipo, cargaHistoricaExcel: false, numeroCheque: "00123" }), "");
  }
});

test("exception does not apply to received cheques, missing dates, or cheques issued on or after the cutoff", () => {
  assert.match(chequeNumberError({ ...issued, tipo: "recibido" }), /histórica/);
  for (const fechaEmisionCheque of ["", "2026-12-12", "2026-12-13"]) {
    assert.match(chequeNumberError({ ...issued, fechaEmisionCheque }), /histórica/);
  }
});

test("existing numbered or unnumbered record matches by beneficiary, amount and both dates", () => {
  assert.equal(sameExcelCheque(row, { ...row, numeroCheque: "123", terceroNombre: " ejemplo S A " }), true);
  assert.equal(sameExcelCheque(row, { ...row, fechaCobroCheque: "2027-01-18", fechaVencimientoCheque: row.fechaCobroCheque }), true);
  assert.equal(sameExcelCheque(row, { ...row, fechaCobroCheque: "2027-02-15" }), false);
  assert.equal(sameExcelCheque(row, { ...row, monto: 1 }), false);
  assert.equal(sameExcelCheque(row, { ...row, tipo: "recibido" }), false);
  assert.equal(sameExcelCheque(row, { ...row, fechaEmisionCheque: "2026-11-11" }), false);
});
