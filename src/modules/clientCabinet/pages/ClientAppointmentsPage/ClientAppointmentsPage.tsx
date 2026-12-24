import MainLayout from "../../../../layouts/MainLayout/MainLayout";
import SectionCard from "../../../shared/components/SectionCard/SectionCard";

import { useRole } from "../../../auth/context/RoleContext";
import { useAppointments } from "../../../appointments/context/AppointmentContext";
import {
  getAppointmentProcedureSummary,
  getAppointmentTotalDuration,
} from "../../../appointments/utils/appointmentProcedures";

import "./ClientAppointmentsPage.css";

const MONTHS = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];

function formatDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function ClientAppointmentsPage() {
  const { clientRecord } = useRole();
  const { appointments } = useAppointments();

  if (!clientRecord) {
    return null;
  }

  const now = new Date();
  const upcoming = appointments
    .filter((a) => a.clientId === clientRecord.id)
    .filter((a) => (a.status ?? (a.source === "history" ? "completed" : "scheduled")) === "scheduled")
    .filter((a) => a.source !== "history")
    .filter((a) => new Date(`${a.date}T${a.time}`) >= now)
    .sort(
      (a, b) =>
        new Date(`${a.date}T${a.time}`).getTime() -
        new Date(`${b.date}T${b.time}`).getTime()
    );
  const cancelledAppointments = appointments
    .filter((a) => a.clientId === clientRecord.id && a.status === "cancelled")
    .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));

  return (
    <MainLayout>
      <div className="client-appointments-page">
        <SectionCard title="Мои записи">
          {upcoming.length === 0 ? (
            <p>Предстоящих записей нет.</p>
          ) : (
            <div className="client-appointments-list">
              {upcoming.map((a) => (
                <div className="client-appointments-item" key={a.id}>
                  <div>
                    <span className="client-appointments-item__date">
                      {formatDate(a.date)} · {a.time}
                    </span>
                    <span className="client-appointments-item__procedure">
                      {getAppointmentProcedureSummary(a)} · {getAppointmentTotalDuration(a)} мин
                    </span>
                  </div>

                  <p className="client-appointments-item__notice" role="status">
                    Самостоятельная отмена временно недоступна. Чтобы отменить запись, свяжитесь со специалистом.
                  </p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="История отмен">
          {cancelledAppointments.length === 0 ? (
            <p>Отменённых записей пока нет.</p>
          ) : (
            <div className="client-appointments-list">
              {cancelledAppointments.map((a) => (
                <div className="client-appointments-item" key={a.id}>
                  <div>
                    <span className="client-appointments-item__date">
                      {formatDate(a.date)} · {a.time}
                    </span>
                    <span className="client-appointments-item__procedure">
                      {getAppointmentProcedureSummary(a)} · {getAppointmentTotalDuration(a)} мин
                    </span>
                    <span className="client-appointments-item__notice">
                      Отменена{a.cancelledBy ? ` ${a.cancelledBy === "client" ? "клиентом" : "специалистом"}` : ""}
                      {a.cancellationReason ? ` · Причина: ${a.cancellationReason}` : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </MainLayout>
  );
}

export default ClientAppointmentsPage;
