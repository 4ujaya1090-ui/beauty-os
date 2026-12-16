import { useState } from "react";
import { useNavigate } from "react-router-dom";

import MainLayout from "../../../../layouts/MainLayout/MainLayout";
import SectionCard from "../../../shared/components/SectionCard/SectionCard";
import PrimaryButton from "../../../shared/components/PrimaryButton/PrimaryButton";

import { useRole } from "../../../auth/context/RoleContext";
import {
  useSpecialistProfile,
  DEFAULT_WORKING_HOURS,
  type WorkingHours,
} from "../../../auth/context/ProfileContext";

import { useProcedures } from "../../../procedures/context/ProcedureContext";
import { useAppointments } from "../../../appointments/context/AppointmentContext";
import {
  calculateTotalDuration,
  calculateTotalPrice,
  formatProcedureSummary,
  type AppointmentProcedureSnapshot,
} from "../../../appointments/utils/appointmentProcedures";

import "./ClientBookingPage.css";

const DAY_KEYS: (keyof WorkingHours)[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const SLOT_STEP_MINUTES = 30;

const CONSENT_CHECKBOX_TEXT =
  "Я ознакомился(ась) с информацией о процедуре, возможных реакциях и противопоказаниях и подтверждаю своё добровольное согласие на её проведение.";

function toLocalIsoDate(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function toMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

function toTimeString(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function ClientBookingPage() {
  const navigate = useNavigate();

  const { clientRecord } = useRole();

  const {
    specialistProfile,
    loading: specialistLoading,
  } = useSpecialistProfile();

  const { procedures } = useProcedures();

  const {
    addAppointment,
    getConflict,
  } = useAppointments();

  const [selectedProcedures, setSelectedProcedures] =
    useState<AppointmentProcedureSnapshot[]>([]);

  const [date, setDate] =
    useState("");

  const [selectedTime, setSelectedTime] =
    useState("");

  const [consentConfirmed, setConsentConfirmed] =
    useState(false);

  const [openInfoBlock, setOpenInfoBlock] =
    useState<string | null>(null);

  const [isSaving, setIsSaving] =
    useState(false);

  const totalDuration = calculateTotalDuration(selectedProcedures);
  const totalPrice = calculateTotalPrice(selectedProcedures);
  const procedureSummary = formatProcedureSummary(selectedProcedures);
  const selectedProcedureDetails = selectedProcedures.map((snapshot) => ({
    snapshot,
    procedure: procedures.find((procedure) => procedure.id === snapshot.procedureId),
  }));

  const workingHours =
    specialistProfile?.workingHours ??
    DEFAULT_WORKING_HOURS;

  const today =
    toLocalIsoDate(new Date());

  const daySchedule = date
    ? workingHours[
        DAY_KEYS[
          new Date(
            `${date}T00:00:00`
          ).getDay()
        ]
      ]
    : null;

  function getAvailableSlots(): string[] {
    if (
      !date ||
      !daySchedule ||
      !daySchedule.enabled ||
      selectedProcedures.length === 0
    ) {
      return [];
    }

    const startMinutes =
      toMinutes(daySchedule.start);

    const endMinutes =
      toMinutes(daySchedule.end);

    const duration = totalDuration;

    const now = new Date();

    const isToday =
      date === today;

    const nowMinutes =
      now.getHours() * 60 +
      now.getMinutes();

    const slots: string[] = [];

    for (
      let t = startMinutes;
      t + duration <= endMinutes;
      t += SLOT_STEP_MINUTES
    ) {
      if (
        isToday &&
        t <= nowMinutes
      ) {
        continue;
      }

      const timeStr =
        toTimeString(t);

      const conflict =
        getConflict({
          date,
          time: timeStr,
          duration,
        });

      if (conflict) {
        continue;
      }

      slots.push(timeStr);
    }

    return slots;
  }

  const availableSlots =
    getAvailableSlots();

  function toggleInfoBlock(
    block: string
  ) {
    setOpenInfoBlock(
      (current) =>
        current === block
          ? null
          : block
    );
  }

  function renderInfoBlock(
    key: string,
    title: string,
    value: string | undefined,
    emptyText: string
  ) {
    const isOpen = openInfoBlock === key;

    return (
      <div key={key}>
        <button
          type="button"
          className="client-booking__info-button"
          onClick={() => toggleInfoBlock(key)}
        >
          <span>{title}</span>
          <span>{isOpen ? "⌃" : "⌄"}</span>
        </button>
        {isOpen && (
          <div className="client-booking__info-content">
            {value || emptyText}
          </div>
        )}
      </div>
    );
  }

  async function handleBook() {
    if (
      !clientRecord ||
      selectedProcedures.length === 0 ||
      !date ||
      !selectedTime
    ) {
      window.alert(
        "Выберите процедуру, дату и время"
      );

      return;
    }

    if (!consentConfirmed) {
      window.alert(
        "Для записи необходимо подтвердить согласие на процедуру."
      );

      return;
    }

    setIsSaving(true);

    try {
      // Проверяем ещё раз прямо перед сохранением — вдруг
      // это время заняли, пока клиент выбирал.
      const conflict =
        getConflict({
          date,
          time: selectedTime,
          duration:
            totalDuration,
        });

      if (conflict) {
        window.alert(
          "Это время только что заняли. Пожалуйста, выберите другое."
        );

        setSelectedTime("");

        return;
      }

      const consentText =
        specialistProfile?.consentTemplate?.trim() ??
        "";

      await addAppointment({
        clientId:
          clientRecord.id,

        procedure: procedureSummary,

        duration: totalDuration,
        procedures: selectedProcedures,
        totalPrice,

        date,

        time:
          selectedTime,

        comment: "",

        consentConfirmed: true,

        consentConfirmedAt:
          new Date().toISOString(),

        consentText,
      });

      navigate(
        "/my/appointments"
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <MainLayout>
      <div className="client-booking-page">
        <SectionCard title="Записаться на приём">
          <div className="client-booking__field">
            <label className="client-booking__label">
              Процедура
            </label>

            <select
              className="client-booking__select"
              value=""
              onChange={(e) => {
                const procedure = procedures.find(
                  (item) => item.id === e.target.value
                );

                if (!procedure) return;

                const alreadySelected = selectedProcedures.some(
                  (item) => item.procedureId === procedure.id
                );

                if (
                  alreadySelected &&
                  !window.confirm(
                    `Процедура «${procedure.name}» уже выбрана. Добавить её повторно?`
                  )
                ) {
                  return;
                }

                setSelectedProcedures((current) => [
                  ...current,
                  {
                    procedureId: procedure.id,
                    name: procedure.name,
                    duration: procedure.duration,
                    price: procedure.price,
                  },
                ]);

                setSelectedTime("");

                setConsentConfirmed(
                  false
                );

                setOpenInfoBlock(
                  null
                );
              }}
            >
              <option
                value=""
                disabled
              >
                Выберите процедуру для добавления
              </option>

              {procedures.map(
                (procedure) => (
                  <option
                    key={
                      procedure.id
                    }
                    value={
                      procedure.id
                    }
                  >
                    {procedure.name} ·{" "}
                    {
                      procedure.duration
                    }{" "}
                    мин
                  </option>
                )
              )}
            </select>
          </div>

          {selectedProcedures.length > 0 && (
            <div className="client-booking__selected">
              <div className="client-booking__selected-list">
                {selectedProcedureDetails.map(({ snapshot }, index) => (
                  <div
                    className="client-booking__selected-item"
                    key={String(snapshot.procedureId ?? snapshot.name) + "-" + index}
                  >
                    <div className="client-booking__selected-main">
                      <strong>{snapshot.name}</strong>
                      <span>{snapshot.duration} {"\u043c\u0438\u043d"}</span>
                      <span>{snapshot.price === null ? "\u0421\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u0430" : snapshot.price + " \u0441\u0443\u043c"}</span>
                    </div>
                    <button
                      className="client-booking__remove"
                      type="button"
                      aria-label={"\u0423\u0434\u0430\u043b\u0438\u0442\u044c \u043f\u0440\u043e\u0446\u0435\u0434\u0443\u0440\u0443 " + snapshot.name}
                      onClick={() => {
                        setSelectedProcedures((current) => current.filter((_, itemIndex) => itemIndex !== index));
                        setSelectedTime("");
                        setConsentConfirmed(false);
                        setOpenInfoBlock(null);
                      }}
                    >
                      {"\u0423\u0434\u0430\u043b\u0438\u0442\u044c"}
                    </button>
                  </div>
                ))}
              </div>
              <div className="client-booking__totals">
                <span>{"\u041e\u0431\u0449\u0430\u044f \u0434\u043b\u0438\u0442\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c:"} {totalDuration} {"\u043c\u0438\u043d"}</span>
                <strong>{"\u041e\u0431\u0449\u0430\u044f \u0441\u0442\u043e\u0438\u043c\u043e\u0441\u0442\u044c:"} {totalPrice === null ? "\u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u0430" : totalPrice + " \u0441\u0443\u043c"}</strong>
              </div>
            </div>
          )}

          {selectedProcedures.length > 0 && (
            <div className="client-booking__info">
              {selectedProcedureDetails.map(({ snapshot, procedure }, index) => (
                <section
                  className="client-booking__procedure-info"
                  key={String(snapshot.procedureId ?? snapshot.name) + "-info-" + index}
                >
                  <h3>{snapshot.name}</h3>
                  {renderInfoBlock("description-" + index, "\u041e\u043f\u0438\u0441\u0430\u043d\u0438\u0435 \u043f\u0440\u043e\u0446\u0435\u0434\u0443\u0440\u044b", procedure?.description, "\u0418\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f \u043e \u043f\u0440\u043e\u0446\u0435\u0434\u0443\u0440\u0435 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0434\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u0430.")}
                  {renderInfoBlock("contraindications-" + index, "\u041f\u0440\u043e\u0442\u0438\u0432\u043e\u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u044f", procedure?.contraindications, "\u0418\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f \u043e \u043f\u0440\u043e\u0442\u0438\u0432\u043e\u043f\u043e\u043a\u0430\u0437\u0430\u043d\u0438\u044f\u0445 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0434\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u0430.")}
                  {renderInfoBlock("reactions-" + index, "\u0412\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0435 \u0440\u0435\u0430\u043a\u0446\u0438\u0438", procedure?.reactions, "\u0418\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u044f \u043e \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u0440\u0435\u0430\u043a\u0446\u0438\u044f\u0445 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0434\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u0430.")}
                  {renderInfoBlock("recommendations-" + index, "\u0420\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0430\u0446\u0438\u0438", procedure?.recommendations, "\u0420\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0430\u0446\u0438\u0438 \u043f\u043e\u043a\u0430 \u043d\u0435 \u0434\u043e\u0431\u0430\u0432\u043b\u0435\u043d\u044b.")}
                </section>
              ))}
              <button
                type="button"
                className="client-booking__info-button"
                onClick={() =>
                  toggleInfoBlock(
                    "consent"
                  )
                }
              >
                <span>
                  Согласие на процедуру
                </span>

                <span>
                  {openInfoBlock ===
                  "consent"
                    ? "⌃"
                    : "⌄"}
                </span>
              </button>

              {openInfoBlock ===
                "consent" && (
                <div className="client-booking__consent">
                  {specialistLoading ? (
                    <p className="client-booking__hint">
                      Загрузка текста согласия...
                    </p>
                  ) : specialistProfile?.consentTemplate ? (
                    <div className="client-booking__consent-text">
                      {specialistProfile.consentTemplate}
                    </div>
                  ) : (
                    <p className="client-booking__hint">
                      Текст согласия пока не добавлен специалистом.
                    </p>
                  )}

                  <label className="client-booking__checkbox">
                    <input
                      type="checkbox"
                      checked={
                        consentConfirmed
                      }
                      onChange={(e) =>
                        setConsentConfirmed(
                          e.target.checked
                        )
                      }
                      disabled={
                        specialistLoading ||
                        !specialistProfile?.consentTemplate
                      }
                    />

                    <span>
                      {
                        CONSENT_CHECKBOX_TEXT
                      }
                    </span>
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="client-booking__field">
            <label className="client-booking__label">
              Дата
            </label>

            <input
              className="client-booking__date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => {
                setDate(
                  e.target.value
                );

                setSelectedTime("");
              }}
            />
          </div>

          {date &&
            selectedProcedures.length === 0 && (
              <p className="client-booking__hint">
                Сначала выберите процедуру.
              </p>
            )}

          {date &&
            selectedProcedures.length > 0 &&
            specialistLoading && (
              <p className="client-booking__hint">
                Загрузка расписания...
              </p>
            )}

          {date &&
            selectedProcedures.length > 0 &&
            !specialistLoading &&
            daySchedule &&
            !daySchedule.enabled && (
              <p className="client-booking__hint">
                В этот день нет свободных окон.
              </p>
            )}

          {date &&
            selectedProcedures.length > 0 &&
            !specialistLoading &&
            daySchedule?.enabled && (
              <div className="client-booking__field">
                <label className="client-booking__label">
                  Время
                </label>

                {availableSlots.length ===
                0 ? (
                  <p className="client-booking__hint">
                    На эту дату свободного времени не осталось.
                  </p>
                ) : (
                  <div className="client-booking__slots">
                    {availableSlots.map(
                      (slot) => (
                        <button
                          key={slot}
                          type="button"
                          className={
                            slot ===
                            selectedTime
                              ? "client-booking__slot client-booking__slot--active"
                              : "client-booking__slot"
                          }
                          onClick={() =>
                            setSelectedTime(
                              slot
                            )
                          }
                        >
                          {slot}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
        </SectionCard>

        <PrimaryButton
          onClick={handleBook}
          disabled={
            isSaving ||
            selectedProcedures.length === 0 ||
            !selectedTime ||
            !consentConfirmed
          }
        >
          {isSaving
            ? "Записываем..."
            : "Записаться"}
        </PrimaryButton>
      </div>
    </MainLayout>
  );
}

export default ClientBookingPage;
