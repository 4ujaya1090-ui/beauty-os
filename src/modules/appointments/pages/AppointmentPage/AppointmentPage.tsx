import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import MainLayout from "../../../../layouts/MainLayout/MainLayout";

import SectionCard from "../../../shared/components/SectionCard/SectionCard";
import TextField from "../../../shared/components/TextField/TextField";
import TextArea from "../../../shared/components/TextArea/TextArea";
import PrimaryButton from "../../../shared/components/PrimaryButton/PrimaryButton";
import Modal from "../../../shared/components/Modal/Modal";
import SearchableSelect, {
  type SearchableSelectOption,
} from "../../../shared/components/SearchableSelect/SearchableSelect";

import { useProcedures, type Procedure } from "../../../procedures/context/ProcedureContext";

import { useClients } from "../../../clients/context/ClientContext";
import { useAppointments } from "../../context/AppointmentContext";
import {
  calculateTotalDuration,
  calculateTotalPrice,
  formatProcedureSummary,
  normalizeAppointmentProcedures,
  validateNewProcedureAmounts,
  type AppointmentProcedureSnapshot,
} from "../../utils/appointmentProcedures";

import "./AppointmentPage.css";

const NEW_CLIENT_OPTION = "new";
const NEW_PROCEDURE_OPTION = "new-procedure";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("timeout"));
    }, ms);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function AppointmentPage() {
  const navigate = useNavigate();

  const { clients, addClient } = useClients();
  const {
    addAppointment,
    updateAppointment,
    getConflict,
    selectedAppointment,
    setSelectedAppointment,
  } = useAppointments();
  const { procedures, addProcedure } = useProcedures();

  const isEditing = Boolean(selectedAppointment);

  // Клиент
  const [clientId, setClientId] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newClientPhone, setNewClientPhone] = useState("");

  // Процедура
  const [procedureId, setProcedureId] = useState("");
  const [selectedProcedures, setSelectedProcedures] = useState<AppointmentProcedureSnapshot[]>([]);

  // Дата и время
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  // Комментарий
  const [comment, setComment] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [isProcedureFormOpen, setIsProcedureFormOpen] = useState(false);
  const [isProcedureSaving, setIsProcedureSaving] = useState(false);
  const [procedureFormError, setProcedureFormError] = useState("");
  const [newProcedure, setNewProcedure] = useState({
    name: "", duration: "", price: "", description: "",
    contraindications: "", reactions: "", recommendations: "",
  });
  const [createdProcedure, setCreatedProcedure] = useState<Procedure | null>(null);

  // Если пришли редактировать существующую запись — подставляем её данные
  useEffect(() => {
    if (!selectedAppointment) {
      return;
    }

    setClientId(selectedAppointment.clientId);
    setDate(selectedAppointment.date);
    setTime(selectedAppointment.time);
    setComment(selectedAppointment.comment ?? "");
    setSelectedProcedures(normalizeAppointmentProcedures(selectedAppointment));
    setProcedureId("");

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAppointment]);

  // Уходя со страницы — сбрасываем режим редактирования
  useEffect(() => {
    return () => setSelectedAppointment(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isNewClient = clientId === NEW_CLIENT_OPTION;

  const clientOptions: SearchableSelectOption[] = clients.map(
  (client) => ({
    value: client.id,
    label: `${client.name} · ${client.phone}`,
    searchText: `${client.name} ${client.phone}`,
  })
);

  const procedureOptions: SearchableSelectOption[] =
    [...procedures, ...(createdProcedure && !procedures.some((item) => item.id === createdProcedure.id) ? [createdProcedure] : [])].map((procedure) => ({
      value: procedure.id,
      label: `${procedure.name} · ${procedure.duration} мин`,
      searchText: procedure.name,
    }));

  async function handleAddProcedure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isProcedureSaving) return;

    if (!newProcedure.name.trim()) {
      setProcedureFormError("Укажите название процедуры.");
      return;
    }

    const amounts = validateNewProcedureAmounts(
      newProcedure.duration,
      newProcedure.price
    );
    if (!amounts.ok) {
      setProcedureFormError(amounts.message);
      return;
    }

    setProcedureFormError("");
    setIsProcedureSaving(true);
    try {
      const procedureData = {
        name: newProcedure.name.trim(),
        duration: amounts.duration,
        price: amounts.price,
        description: newProcedure.description.trim(),
        contraindications: newProcedure.contraindications.trim(),
        reactions: newProcedure.reactions.trim(),
        recommendations: newProcedure.recommendations.trim(),
      };
      const id = await addProcedure(procedureData);
      const created = { id, ...procedureData };
      setCreatedProcedure(created);
      appendProcedure({
        procedureId: created.id,
        name: created.name,
        duration: created.duration,
        price: created.price,
      });
      setNewProcedure({ name: "", duration: "", price: "", description: "", contraindications: "", reactions: "", recommendations: "" });
      setIsProcedureFormOpen(false);
    } catch (error) {
      console.error("Не удалось сохранить процедуру:", error);
      window.alert("Не удалось сохранить процедуру. Попробуйте ещё раз.");
    } finally {
      setIsProcedureSaving(false);
    }
  }

  function handleProcedureSelect(value: string) {
    if (value === NEW_PROCEDURE_OPTION) {
      setIsProcedureFormOpen(true);
      return;
    }
    const procedure = procedures.find((item) => item.id === value)
      ?? (createdProcedure?.id === value ? createdProcedure : undefined);
    if (!procedure) return;

    appendProcedure({
      procedureId: procedure.id,
      name: procedure.name,
      duration: procedure.duration,
      price: procedure.price,
    });
  }

  function appendProcedure(snapshot: AppointmentProcedureSnapshot) {
    const normalizedName = snapshot.name.trim().toLocaleLowerCase();
    const duplicate = selectedProcedures.some((item) => {
      const sameName = item.name.trim().toLocaleLowerCase() === normalizedName;
      const sameId = Boolean(snapshot.procedureId && item.procedureId === snapshot.procedureId);
      return sameId || ((!snapshot.procedureId || !item.procedureId) && sameName);
    });

    if (duplicate && !window.confirm(`Процедура «${snapshot.name}» уже добавлена. Добавить её повторно?`)) {
      setProcedureId("");
      return;
    }

    setSelectedProcedures((current) => [...current, snapshot]);
    setProcedureId("");
  }

  const totalDuration = calculateTotalDuration(selectedProcedures);
  const totalPrice = calculateTotalPrice(selectedProcedures);
  const procedureSummary = formatProcedureSummary(selectedProcedures);

  async function handleSave() {
    if (isSaving) {
      return;
    }

    if (!clientId) {
      window.alert("Выберите клиента");
      return;
    }

    if (isNewClient && (!newClientName.trim() || !newClientPhone.trim())) {
      window.alert("Укажите имя и телефон нового клиента");
      return;
    }

    if (selectedProcedures.length === 0) {
      window.alert("Выберите процедуру");
      return;
    }

    if (!date || !time) {
      window.alert("Укажите дату и время записи");
      return;
    }

    const conflict = getConflict(
      { date, time, duration: totalDuration },
      selectedAppointment?.id
    );

    if (conflict) {
      const conflictClient = clients.find((c) => c.id === conflict.clientId);

      window.alert(
        `На это время уже есть запись: ${
          conflictClient?.name ?? "клиент"
        } — ${conflict.procedure} (${conflict.time})`
      );

      return;
    }

    setIsSaving(true);

    try {
      let finalClientId: string;

      if (isNewClient) {
        finalClientId = await withTimeout(
          addClient({
            name: newClientName,
            phone: newClientPhone,
            birthDate: "",

            allergies: "Нет",
            contraindications: "Нет",
            skin: "Не указано",

            lastVisit: "Новый клиент",

            bonus: 0,
            photo: "/images/default.jpg",
          }),
          15000
        );
      } else {
        finalClientId = clientId;
      }

      if (isEditing && selectedAppointment) {
        await withTimeout(
          updateAppointment({
            id: selectedAppointment.id,
            clientId: finalClientId,

            procedure: procedureSummary,
            duration: totalDuration,
            procedures: selectedProcedures,
            totalPrice,

            date,
            time,

            comment: comment.trim(),
          }),
          15000
        );
      } else {
        await withTimeout(
          addAppointment({
            clientId: finalClientId,

            procedure: procedureSummary,
            duration: totalDuration,
            procedures: selectedProcedures,
            totalPrice,

            date,
            time,

            comment: comment.trim(),
          }),
          15000
        );
      }

      navigate("/calendar");
    } catch (error) {
      console.error("Не удалось сохранить запись:", error);

      if (error instanceof Error && error.message === "timeout") {
        window.alert(
          "Сохранение затянулось дольше обычного. Возможно, запись всё же прошла — сейчас открою календарь, проверьте, появилась ли она."
        );

        navigate("/calendar");
      } else {
        window.alert(
          "Не получилось сохранить запись. Проверьте интернет-соединение и попробуйте ещё раз."
        );
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <MainLayout>
      <div className="appointment-page">
        <SectionCard
          title={
            isEditing
              ? "Редактирование записи"
              : "Основная информация"
          }
        >
          <div className="appointment-field">
            <label className="appointment-field__label">
              Клиент
            </label>

           <SearchableSelect
  options={clientOptions}
  value={clientId}
  onChange={setClientId}
  placeholder="Выберите клиента"
  searchPlaceholder="Поиск клиента..."
  emptyText="Клиент не найден"
  specialOptionLabel="+ Новый клиент"
  specialOptionValue={NEW_CLIENT_OPTION}
  disabled={isEditing}
/>
          </div>

          {isNewClient && (
            <>
              <TextField
                label="Имя нового клиента"
                value={newClientName}
                onChange={setNewClientName}
              />

              <TextField
                label="Телефон"
                value={newClientPhone}
                onChange={setNewClientPhone}
              />
            </>
          )}

          <div className="appointment-field">
            <label className="appointment-field__label">
              Процедура
            </label>

            <SearchableSelect
              options={procedureOptions}
              value={procedureId}
              onChange={handleProcedureSelect}
              placeholder="Выберите процедуру"
              searchPlaceholder="Поиск процедуры..."
              emptyText="Процедура не найдена"
              specialOptionLabel="+ Добавить новую процедуру"
              specialOptionValue={NEW_PROCEDURE_OPTION}
            />
          </div>

          {selectedProcedures.length > 0 && (
            <div className="appointment-page__selected-procedures">
              {selectedProcedures.map((procedure, index) => (
                <div
                  className="appointment-page__selected-procedure"
                  key={`${procedure.procedureId ?? procedure.name}-${index}`}
                >
                  <div className="appointment-page__selected-procedure-info">
                    <strong>{procedure.name}</strong>
                    <span>{procedure.duration} мин</span>
                    <span>
                      {procedure.price === null
                        ? "Стоимость неизвестна"
                        : `${procedure.price} сум`}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="appointment-page__remove-procedure"
                    aria-label={`Убрать процедуру ${procedure.name}`}
                    onClick={() => setSelectedProcedures((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                  >
                    ×
                  </button>
                </div>
              ))}
              <div className="appointment-page__procedure-totals">
                <span>Общая длительность: {totalDuration} мин</span>
                <span>
                  Общая стоимость: {totalPrice === null ? "неизвестна для одной или нескольких процедур" : `${totalPrice} сум`}
                </span>
              </div>
            </div>
          )}

          <TextField
            label="Дата"
            type="date"
            value={date}
            onChange={setDate}
          />

          <TextField
            label="Время"
            type="time"
            value={time}
            onChange={setTime}
          />
        </SectionCard>

        <SectionCard title="Комментарий">
          <TextArea
            label="Комментарий косметолога"
            placeholder="Например: аллергия на лидокаин, уточнить перед процедурой"
            value={comment}
            onChange={setComment}
          />
        </SectionCard>

        <PrimaryButton
          onClick={handleSave}
          disabled={isSaving}
        >
          {isSaving
            ? "Сохраняем..."
            : isEditing
              ? "Сохранить изменения"
              : "Сохранить запись"}
        </PrimaryButton>
      </div>
      {isProcedureFormOpen && (
        <Modal title="Новая процедура" onClose={() => setIsProcedureFormOpen(false)}>
          <form className="appointment-page__procedure-form" onSubmit={handleAddProcedure}>
            <TextField label="Название" value={newProcedure.name} onChange={(name) => { setNewProcedure((form) => ({ ...form, name })); setProcedureFormError(""); }} />
            <TextField label="Длительность, мин" type="number" value={newProcedure.duration} onChange={(duration) => { setNewProcedure((form) => ({ ...form, duration })); setProcedureFormError(""); }} />
            <TextField label="Стоимость, сум" type="number" value={newProcedure.price} onChange={(price) => { setNewProcedure((form) => ({ ...form, price })); setProcedureFormError(""); }} />
            <TextArea label="Описание" value={newProcedure.description} onChange={(description) => setNewProcedure((form) => ({ ...form, description }))} />
            <TextArea label="Противопоказания" value={newProcedure.contraindications} onChange={(contraindications) => setNewProcedure((form) => ({ ...form, contraindications }))} />
            <TextArea label="Возможные реакции" value={newProcedure.reactions} onChange={(reactions) => setNewProcedure((form) => ({ ...form, reactions }))} />
            <TextArea label="Рекомендации" value={newProcedure.recommendations} onChange={(recommendations) => setNewProcedure((form) => ({ ...form, recommendations }))} />
            {procedureFormError && <p role="alert">{procedureFormError}</p>}
            <PrimaryButton type="submit" disabled={isProcedureSaving}>
              {isProcedureSaving ? "Сохранение..." : "Сохранить процедуру"}
            </PrimaryButton>
          </form>
        </Modal>
      )}
    </MainLayout>
  );
}

export default AppointmentPage;
