import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateTotalDuration,
  calculateTotalPrice,
  formatProcedureSummary,
  getAppointmentProcedureSummary,
  getAppointmentTotalDuration,
  normalizeAppointmentProcedures,
  validateNewProcedureAmounts,
  type AppointmentProcedureSnapshot,
} from "../../src/modules/appointments/utils/appointmentProcedures.ts";

const snapshots: AppointmentProcedureSnapshot[] = [
  { procedureId: "cleanse", name: "Очищение", duration: 30, price: 120_000 },
  { procedureId: "mask", name: "Маска", duration: 20, price: 80_000 },
];

test("normalizes a legacy single-string appointment without inventing an ID or price", () => {
  assert.deepEqual(
    normalizeAppointmentProcedures({ procedure: "  Чистка лица  ", duration: 45 }),
    [{ name: "Чистка лица", duration: 45, price: null }]
  );
});

test("normalizes new procedure snapshots and preserves zero as a known price", () => {
  assert.deepEqual(
    normalizeAppointmentProcedures({
      procedures: [
        { procedureId: "consult", name: "Консультация", duration: 0, price: 0 },
      ],
      procedure: "ignored legacy summary",
      duration: 99,
    }),
    [{ procedureId: "consult", name: "Консультация", duration: 0, price: 0 }]
  );
});

test("calculates total duration and price across one appointment's procedures", () => {
  assert.equal(calculateTotalDuration(snapshots), 50);
  assert.equal(calculateTotalPrice(snapshots), 200_000);
});

test("validates new procedure amounts and allows a zero price", () => {
  assert.deepEqual(validateNewProcedureAmounts("30", "0"), {
    ok: true,
    duration: 30,
    price: 0,
  });
});

test("rejects blank amount strings before numeric conversion", () => {
  assert.deepEqual(validateNewProcedureAmounts("", "10"), {
    ok: false,
    message: "Укажите длительность процедуры.",
  });
  assert.deepEqual(validateNewProcedureAmounts("   ", "10"), {
    ok: false,
    message: "Укажите длительность процедуры.",
  });
  assert.deepEqual(validateNewProcedureAmounts("30", ""), {
    ok: false,
    message: "Укажите стоимость процедуры.",
  });
  assert.deepEqual(validateNewProcedureAmounts("30", "  "), {
    ok: false,
    message: "Укажите стоимость процедуры.",
  });
});

test("rejects non-positive or non-finite procedure durations", () => {
  for (const duration of ["0", "-1", "NaN", "Infinity", "1e309", "invalid"]) {
    assert.equal(validateNewProcedureAmounts(duration, "0").ok, false, duration);
  }
});

test("rejects negative or non-finite procedure prices", () => {
  for (const price of ["-1", "NaN", "Infinity", "1e309", "invalid"]) {
    assert.equal(validateNewProcedureAmounts("30", price).ok, false, price);
  }
});

test("an unknown price stays distinct from zero and makes the total unknown", () => {
  const procedures = [
    { name: "Бесплатная процедура", duration: 10, price: 0 },
    { name: "Историческая процедура", duration: 15, price: null },
  ];

  assert.equal(calculateTotalPrice(procedures), null);
  assert.equal(calculateTotalPrice([{ name: "Бесплатная процедура", duration: 10, price: 0 }]), 0);
});

test("empty procedure lists have zero duration and unknown total price", () => {
  assert.equal(calculateTotalDuration([]), 0);
  assert.equal(calculateTotalPrice([]), null);
});

test("formats names in order and falls back to the legacy summary", () => {
  assert.equal(formatProcedureSummary(snapshots), "Очищение · Маска");
  assert.equal(formatProcedureSummary([], "  Старая запись  "), "Старая запись");
  assert.equal(formatProcedureSummary([]), "");
});

test("appointment display helpers support both array and legacy formats", () => {
  assert.equal(
    getAppointmentProcedureSummary({ procedures: snapshots, procedure: "Legacy" }),
    "Очищение · Маска"
  );
  assert.equal(getAppointmentTotalDuration({ procedures: snapshots, duration: 999 }), 50);
  assert.equal(getAppointmentProcedureSummary({ procedure: "Чистка", duration: 40 }), "Чистка");
  assert.equal(getAppointmentTotalDuration({ procedure: "Чистка", duration: 40 }), 40);
});

test("rejects invalid duration and price values during normalization", () => {
  for (const duration of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => normalizeAppointmentProcedures({ procedures: [{ name: "X", duration, price: 0 }] }),
      RangeError
    );
  }

  for (const price of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => normalizeAppointmentProcedures({ procedures: [{ name: "X", duration: 10, price }] }),
      RangeError
    );
  }
});

test("rejects invalid values in aggregate calculations and overflow", () => {
  assert.throws(
    () => calculateTotalDuration([{ name: "X", duration: -2, price: 0 }]),
    RangeError
  );
  assert.throws(
    () => calculateTotalPrice([{ name: "X", duration: 1, price: Number.NaN }]),
    RangeError
  );
  assert.throws(
    () => calculateTotalPrice([
      { name: "Unknown", duration: 1, price: null },
      { name: "Invalid", duration: 1, price: -1 },
    ]),
    RangeError
  );
  assert.throws(
    () => calculateTotalPrice([
      { name: "A", duration: 1, price: Number.MAX_VALUE },
      { name: "B", duration: 1, price: Number.MAX_VALUE },
    ]),
    RangeError
  );
  assert.throws(
    () => calculateTotalDuration([
      { name: "A", duration: Number.MAX_VALUE, price: 0 },
      { name: "B", duration: Number.MAX_VALUE, price: 0 },
    ]),
    RangeError
  );
});

test("rejects malformed procedure arrays and missing snapshot names or durations", () => {
  assert.throws(() => normalizeAppointmentProcedures({ procedures: "not-an-array" }), TypeError);
  assert.throws(() => normalizeAppointmentProcedures({ procedures: [{ name: " ", duration: 1 }] }), TypeError);
  assert.throws(() => normalizeAppointmentProcedures({ procedures: [{ name: "X" }] }), TypeError);
});
