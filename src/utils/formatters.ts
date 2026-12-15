const guaraniNumberFormatter = new Intl.NumberFormat("es-PY", {
  maximumFractionDigits: 0,
  useGrouping: true
});

export function formatCurrencyPYG(value: number): string {
  return `Gs. ${guaraniNumberFormatter.format(value || 0)}`;
}

export function formatDateShort(value: string): string {
  if (!value) {
    return "-";
  }

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("es-PY", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

export function formatDateTime(value: string): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("es-PY", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

export function getTodayInputDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatGuaraniInput(value: number | string): string {
  const numericValue = typeof value === "number" ? value : parseGuaraniInput(value);
  if (!numericValue) {
    return "";
  }

  return guaraniNumberFormatter.format(numericValue);
}

export function parseGuaraniInput(value: string): number {
  const normalized = value.replace(/[^\d]/g, "");
  if (!normalized) {
    return 0;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}
