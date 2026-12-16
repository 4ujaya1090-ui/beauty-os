import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import Modal from "../../../shared/components/Modal/Modal";

import { useAppointments } from "../../context/AppointmentContext";
import { useClients } from "../../../clients/context/ClientContext";
import {
  getAppointmentProcedureSummary,
  getAppointmentTotalDuration,
} from "../../utils/appointmentProcedures";

import "./Calendar.css";


type DatePreview = {
  date: string;
  top: number;
  left: number;
};
const MONTHS = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const WEEKDAYS = [
  "Пн",
  "Вт",
  "Ср",
  "Чт",
  "Пт",
  "Сб",
  "Вс",
];

function toLocalIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);

  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function Calendar() {
  const navigate = useNavigate();

  const {
    appointments,
    deleteAppointment,
    cancelAppointment,
    setSelectedAppointment,
  } = useAppointments();

  const { clients } = useClients();

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();

    return new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    );
  });

  const [selectedDate, setSelectedDate] =
    useState<string | null>(null);
  const [datePreview, setDatePreview] = useState<DatePreview | null>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const previewCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (previewCloseTimer.current) clearTimeout(previewCloseTimer.current);
  }, []);


  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const firstDayOfMonth = new Date(
    year,
    month,
    1
  );

  const daysInMonth = new Date(
    year,
    month + 1,
    0
  ).getDate();

  const firstWeekday =
    (firstDayOfMonth.getDay() + 6) % 7;

  const totalCells =
  Math.ceil(
    (firstWeekday + daysInMonth) / 7
  ) * 7;

const calendarCells = Array.from(
  {
    length: totalCells,
  },
  (_, index) => {
    if (
      index < firstWeekday ||
      index >= firstWeekday + daysInMonth
    ) {
      return null;
    }

    return index - firstWeekday + 1;
  }
);

  function getAppointmentsForDate(date: string) {
    return appointments
      .filter(
        (appointment) =>
          appointment.date === date &&
          appointment.status !== "cancelled" &&
          appointment.source !== "history"
      )
      .sort((a, b) => a.time.localeCompare(b.time));
  }

  const selectedAppointments = selectedDate
    ? getAppointmentsForDate(selectedDate)
    : [];


  const previewAppointments = datePreview
    ? getAppointmentsForDate(datePreview.date)
    : [];

  function closeDatePreview() {
    if (previewCloseTimer.current) {
      clearTimeout(previewCloseTimer.current);
      previewCloseTimer.current = null;
    }
    setDatePreview(null);
  }

  function schedulePreviewClose() {
    if (previewCloseTimer.current) clearTimeout(previewCloseTimer.current);
    previewCloseTimer.current = setTimeout(() => {
      setDatePreview(null);
      previewCloseTimer.current = null;
    }, 120);
  }

  function showDatePreview(date: string, target: HTMLButtonElement) {
    if (previewCloseTimer.current) {
      clearTimeout(previewCloseTimer.current);
      previewCloseTimer.current = null;
    }
    const dayAppointments = getAppointmentsForDate(date);
    const calendarBounds = calendarRef.current?.getBoundingClientRect();
    if (!calendarBounds || dayAppointments.length === 0) {
      closeDatePreview();
      return;
    }
    const dayBounds = target.getBoundingClientRect();
    const previewWidth = Math.min(320, calendarBounds.width - 16);
    const previewHeight = Math.min(320, window.innerHeight - 24);
    const gap = 10;
    let left = dayBounds.right - calendarBounds.left + gap;
    if (left + previewWidth > calendarBounds.width - 8) {
      left = dayBounds.left - calendarBounds.left - previewWidth - gap;
    }
    left = Math.max(8, Math.min(left, calendarBounds.width - previewWidth - 8));
    const top = Math.max(
      8,
      Math.min(
        dayBounds.top - calendarBounds.top,
        calendarBounds.height - previewHeight - 8
      )
    );
    setDatePreview({ date, top, left });
  }
  function goToPreviousMonth() {
        closeDatePreview();
setCurrentMonth(
      new Date(year, month - 1, 1)
    );
    setSelectedDate(null);
  }

  function goToNextMonth() {
        closeDatePreview();
setCurrentMonth(
      new Date(year, month + 1, 1)
    );
    setSelectedDate(null);
  }

  function handleDateClick(date: string) {
        closeDatePreview();
setSelectedDate(date);
  }

  function handleEdit(appointmentId: string) {
    const appointment = appointments.find(
      (item) => item.id === appointmentId
    );

    if (!appointment) {
      return;
    }

    setSelectedAppointment(appointment);
    setSelectedDate(null);
    navigate("/appointment");
  }

  async function handleDelete(
    appointmentId: string
  ) {
    if (
      !window.confirm(
        "Удалить эту запись?"
      )
    ) {
      return;
    }

    try {
      await deleteAppointment(appointmentId);
    } catch (error) {
      console.error("Не удалось удалить запись:", error);
      window.alert(
        error instanceof Error && error.message === "cancelled-appointment-delete-blocked"
          ? "Отменённую запись нельзя удалить: она сохраняется в истории клиента."
          : "Не удалось удалить запись. Запись сохранена. Проверьте соединение и попробуйте ещё раз."
      );
    }
  }

  async function handleCancel(appointmentId: string) {
    if (!window.confirm("Отменить эту запись? Она останется в истории клиента.")) return;
    const reason = window.prompt("Причина отмены (необязательно):");
    if (reason === null) return;

    try {
      await cancelAppointment(appointmentId, reason);
    } catch (error) {
      console.error("Не удалось отменить запись:", error);
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";

      window.alert(
        code === "permission-denied"
          ? "Нет прав на отмену этой записи. Запись сохранена без изменений."
          : "Не удалось отменить запись. Запись сохранена без изменений. Проверьте соединение и попробуйте ещё раз."
      );
    }
  }

  return (
    <div className="calendar" ref={calendarRef}>
      <div className="calendar__header">
        <button
          className="calendar__month-button"
          type="button"
          onClick={goToPreviousMonth}
          aria-label="Предыдущий месяц"
        >
          ‹
        </button>

        <h2 className="calendar__title">
          {MONTHS[month]} {year}
        </h2>

        <button
          className="calendar__month-button"
          type="button"
          onClick={goToNextMonth}
          aria-label="Следующий месяц"
        >
          ›
        </button>
      </div>

      <div className="calendar__weekdays">
        {WEEKDAYS.map((weekday) => (
          <div
            className="calendar__weekday"
            key={weekday}
          >
            {weekday}
          </div>
        ))}
      </div>

      <div className="calendar__grid">
        {calendarCells.map((day, index) => {
          if (day === null) {
            return (
              <div
                className="calendar__day calendar__day--empty"
                key={`empty-${index}`}
              />
            );
          }

          const date = toLocalIsoDate(
            new Date(year, month, day)
          );

          const hasAppointments =
            appointments.some(
              (appointment) =>
                appointment.date === date &&
                appointment.status !== "cancelled" &&
                appointment.source !== "history"
            );

          const today =
            toLocalIsoDate(new Date()) === date;

          return (
            <button
              className={[
                "calendar__day",
                today
                  ? "calendar__day--today"
                  : "",
                hasAppointments
                  ? "calendar__day--has-appointments"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
              key={date}
              type="button"
              aria-label={`${day}${hasAppointments ? ", есть записи" : ""}`}
              aria-haspopup="dialog"
              aria-expanded={selectedDate === date}
              aria-describedby={datePreview?.date === date ? "calendar-date-preview" : undefined}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch" && hasAppointments) showDatePreview(date, event.currentTarget);
              }}
              onPointerLeave={schedulePreviewClose}
              onFocus={(event) => {
                if (hasAppointments) showDatePreview(date, event.currentTarget);
              }}
              onBlur={schedulePreviewClose}
              onKeyDown={(event) => {
                if (event.key === "Escape") closeDatePreview();
              }}
              onClick={() =>
                handleDateClick(date)
              }
            >
              <span className="calendar__day-number">
                {day}
              </span>

              {hasAppointments && (
                <span
                  className="calendar__appointment-dot"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>


      {datePreview && previewAppointments.length > 0 && (
        <div
          className="calendar-preview"
          id="calendar-date-preview"
          role="region"
          aria-label={"Записи на " + formatDate(datePreview.date)}
          style={{ top: datePreview.top, left: datePreview.left }}
          onPointerEnter={() => {
            if (previewCloseTimer.current) {
              clearTimeout(previewCloseTimer.current);
              previewCloseTimer.current = null;
            }
          }}
          onPointerLeave={schedulePreviewClose}
        >
          <h3 className="calendar-preview__title">{formatDate(datePreview.date)}</h3>
          <div className="calendar-preview__list">
            {previewAppointments.map((appointment) => {
              const client = clients.find((item) => item.id === appointment.clientId);
              return (
                <div className="calendar-preview__item" key={appointment.id}>
                  <strong>{appointment.time || "—"}</strong>
                  <span>{client?.name ?? "Неизвестный клиент"}</span>
                  <span className="calendar-preview__procedure">{getAppointmentProcedureSummary(appointment)}</span>
                  <span className="calendar-preview__duration">{getAppointmentTotalDuration(appointment)} мин</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {selectedDate && (
        <Modal
          title={formatDate(selectedDate)}
          onClose={() =>
            setSelectedDate(null)
          }
        >
          {selectedAppointments.length ===
          0 ? (
            <p className="calendar-modal__empty">
              На этот день записей нет.
            </p>
          ) : (
            <div className="calendar-modal__list">
              {selectedAppointments.map(
                (appointment) => {
                  const client = clients.find(
                    (item) =>
                      item.id ===
                      appointment.clientId
                  );

                  return (
                    <div
                      className="calendar-modal__item"
                      key={appointment.id}
                    >
                      <button
                        className="calendar-modal__main"
                        type="button"
                        onClick={() =>
                          handleEdit(
                            appointment.id
                          )
                        }
                      >
                        <span className="calendar-modal__time">
                          {appointment.time ||
                            "Время не указано"}
                        </span>

                        <span className="calendar-modal__client">
                          {client?.name ??
                            "Неизвестный клиент"}
                        </span>

                        <span className="calendar-modal__procedure">
                          {getAppointmentProcedureSummary(appointment)}
                          {" · "}
                          {getAppointmentTotalDuration(appointment)} мин
                        </span>
                      </button>

                      <div className="calendar-modal__actions">
                        <button
                          className="calendar-modal__action"
                          type="button"
                          onClick={() => handleCancel(appointment.id)}
                          aria-label="Отменить запись"
                        >
                          Отмена
                        </button>
                        <button
                          className="calendar-modal__action"
                          type="button"
                          onClick={() =>
                            handleEdit(
                              appointment.id
                            )
                          }
                          aria-label="Редактировать запись"
                        >
                          ✎
                        </button>

                        <button
                          className="calendar-modal__action calendar-modal__action--delete"
                          type="button"
                          onClick={() =>
                            handleDelete(
                              appointment.id
                            )
                          }
                          aria-label="Удалить запись"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

export default Calendar;
