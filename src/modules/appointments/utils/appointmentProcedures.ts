/** A procedure snapshot captured on an appointment. A null price means unknown. */
export type AppointmentProcedureSnapshot = Readonly<{
  procedureId?: string;
  name: string;
  duration: number;
  price: number | null;
}>;

export type AppointmentProcedureSource = Readonly<{
  procedures?: unknown;
  procedure?: unknown;
  duration?: unknown;
}>;

export type NewProcedureAmountsResult =
  | { ok: true; duration: number; price: number }
  | { ok: false; message: string };

/** Validate the raw form strings before a new procedure is persisted. */
export function validateNewProcedureAmounts(
  durationInput: string,
  priceInput: string,
): NewProcedureAmountsResult {
  if (!durationInput.trim()) {
    return { ok: false, message: "Укажите длительность процедуры." };
  }

  const duration = Number(durationInput);
  if (!Number.isFinite(duration) || duration <= 0) {
    return {
      ok: false,
      message: "Длительность должна быть конечным числом больше нуля.",
    };
  }

  if (!priceInput.trim()) {
    return { ok: false, message: "Укажите стоимость процедуры." };
  }

  const price = Number(priceInput);
  if (!Number.isFinite(price) || price < 0) {
    return {
      ok: false,
      message: "Стоимость должна быть конечным числом не меньше нуля.",
    };
  }

  return { ok: true, duration, price };
}

function nonNegativeFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${field} must be a finite non-negative number.`);
  }

  return value;
}

function normalizeSnapshot(value: unknown): AppointmentProcedureSnapshot {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError("Each appointment procedure must be an object.");
  }

  const record = value as Record<string, unknown>;
  if (typeof record.name !== "string" || !record.name.trim()) {
    throw new TypeError("Appointment procedure name must be a non-empty string.");
  }

  if (!("duration" in record)) {
    throw new TypeError("Appointment procedure duration is required.");
  }

  const duration = nonNegativeFiniteNumber(record.duration, "duration");
  const rawPrice = record.price;
  const price = rawPrice === undefined || rawPrice === null
    ? null
    : nonNegativeFiniteNumber(rawPrice, "price");

  const snapshot: {
    procedureId?: string;
    name: string;
    duration: number;
    price: number | null;
  } = {
    name: record.name.trim(),
    duration,
    price,
  };

  if (record.procedureId !== undefined && record.procedureId !== null) {
    if (typeof record.procedureId !== "string") {
      throw new TypeError("procedureId must be a string when provided.");
    }

    const procedureId = record.procedureId.trim();
    if (procedureId) snapshot.procedureId = procedureId;
  }

  return snapshot;
}

/**
 * Read both the new array format and legacy appointments with a single
 * `procedure` string. Legacy prices remain unknown; the catalog is not queried.
 */
export function normalizeAppointmentProcedures(
  appointment: AppointmentProcedureSource
): AppointmentProcedureSnapshot[] {
  if (appointment.procedures !== undefined && appointment.procedures !== null) {
    if (!Array.isArray(appointment.procedures)) {
      throw new TypeError("procedures must be an array when provided.");
    }

    return appointment.procedures.map(normalizeSnapshot);
  }

  if (appointment.procedure === undefined || appointment.procedure === null) {
    return [];
  }

  if (typeof appointment.procedure !== "string") {
    throw new TypeError("Legacy procedure must be a string.");
  }

  const name = appointment.procedure.trim();
  if (!name) return [];

  const duration = appointment.duration === undefined
    ? 0
    : nonNegativeFiniteNumber(appointment.duration, "duration");

  return [{ name, duration, price: null }];
}

/** Return the aggregate booked duration in minutes. */
export function calculateTotalDuration(
  procedures: readonly AppointmentProcedureSnapshot[]
): number {
  const total = procedures.reduce(
    (sum, procedure) => sum + nonNegativeFiniteNumber(procedure.duration, "duration"),
    0
  );

  if (!Number.isFinite(total)) {
    throw new RangeError("Total duration must be finite.");
  }

  return total;
}

/** Return null if no procedures or any procedure price is unknown. */
export function calculateTotalPrice(
  procedures: readonly AppointmentProcedureSnapshot[]
): number | null {
  if (procedures.length === 0) return null;

  let total = 0;
  let hasUnknownPrice = false;

  for (const procedure of procedures) {
    if (procedure.price === null) {
      hasUnknownPrice = true;
      continue;
    }

    total += nonNegativeFiniteNumber(procedure.price, "price");
    if (!Number.isFinite(total)) {
      throw new RangeError("Total price must be finite.");
    }
  }

  return hasUnknownPrice ? null : total;
}

/** Format a summary from snapshots, falling back to the legacy string. */
export function formatProcedureSummary(
  procedures: readonly AppointmentProcedureSnapshot[],
  legacyProcedure?: string | null
): string {
  const names = procedures.map((procedure) => procedure.name.trim()).filter(Boolean);
  if (names.length > 0) return names.join(" · ");
  return legacyProcedure?.trim() ?? "";
}

/** Format names from either the array model or a legacy single-string record. */
export function getAppointmentProcedureSummary(
  appointment: AppointmentProcedureSource
): string {
  const procedures = normalizeAppointmentProcedures(appointment);
  const legacyProcedure = typeof appointment.procedure === "string"
    ? appointment.procedure
    : null;

  return formatProcedureSummary(procedures, legacyProcedure);
}

/** Return the aggregate duration for either the array or legacy model. */
export function getAppointmentTotalDuration(
  appointment: AppointmentProcedureSource
): number {
  return calculateTotalDuration(normalizeAppointmentProcedures(appointment));
}
