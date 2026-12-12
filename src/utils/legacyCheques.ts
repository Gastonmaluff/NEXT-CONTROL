// Temporary migration of issued cheques from the pre-existing Excel ledger.
const EXCEL_ISSUE_CUTOFF = "2026-12-12";

type LegacyChequeIdentity = {
  tipo: string;
  terceroNombre: string;
  monto: number;
  fechaEmisionCheque: string;
  fechaCobroCheque: string;
  fechaVencimientoCheque?: string;
};

export function chequeNumberError(input: {
  tipo: string;
  fechaEmisionCheque: string;
  numeroCheque: string;
  cargaHistoricaExcel: boolean;
}) {
  if (input.cargaHistoricaExcel) {
    if (
      input.tipo !== "emitido" ||
      !input.fechaEmisionCheque ||
      input.fechaEmisionCheque >= EXCEL_ISSUE_CUTOFF
    ) {
      return "La carga histórica es solo para cheques emitidos antes del 12/12/2026.";
    }
    return "";
  }
  return input.numeroCheque.trim() ? "" : "Carga el numero de cheque.";
}

export function sameExcelCheque(a: LegacyChequeIdentity, b: LegacyChequeIdentity) {
  const normalize = (value: string) =>
    value.trim().toLocaleLowerCase("es-PY").replace(/[.\s]+/g, " ").trim();
  return (
    a.tipo === b.tipo &&
    a.fechaEmisionCheque === b.fechaEmisionCheque &&
    (a.fechaVencimientoCheque || a.fechaCobroCheque) === (b.fechaVencimientoCheque || b.fechaCobroCheque) &&
    Number(a.monto) === Number(b.monto) &&
    normalize(a.terceroNombre) === normalize(b.terceroNombre)
  );
}
