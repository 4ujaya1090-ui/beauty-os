import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, Timestamp, where } from "firebase/firestore";
import { FirebaseError } from "firebase/app";

import { useAuth } from "../auth/context/AuthContext";
import { SPECIALIST_UID } from "../auth/specialistUid";
import { db } from "../../firebase/config";
import { useClients, type Client } from "../clients/context/ClientContext";
import Modal from "../shared/components/Modal/Modal";
import PrimaryButton from "../shared/components/PrimaryButton/PrimaryButton";
import TextField from "../shared/components/TextField/TextField";

import "./RegistrationRequestsWidget.css";

type RegistrationRequest = {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  uid?: string;
  createdAt?: Timestamp;
};

function createdAtMillis(createdAt?: Timestamp) {
  return createdAt instanceof Timestamp ? createdAt.toMillis() : 0;
}

function formatCreatedAt(createdAt?: Timestamp) {
  if (!(createdAt instanceof Timestamp)) return "Дата не указана";
  return createdAt.toDate().toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
}

function getOperationError(error: unknown) {
  if (error instanceof FirebaseError && error.code === "permission-denied") {
    return "Firestore отклонил операцию (permission-denied). Текущие правила не разрешают обновлять заявки; требуется публикация правил с getAfter().";
  }
  return error instanceof Error ? error.message : "Не удалось обработать заявку. Попробуйте ещё раз.";
}

function RegistrationRequestsWidget() {
  const { user } = useAuth();
  const { clients, approveRegistrationForClient, createClientFromRegistration } = useClients();
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<RegistrationRequest | null>(null);
  const [search, setSearch] = useState("");
  const [operationError, setOperationError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user?.uid !== SPECIALIST_UID) {
      setRequests([]);
      setLoading(false);
      setHasError(false);
      return;
    }
    let active = true;
    setRequests([]);
    setLoading(true);
    setHasError(false);
    const pendingRequestsQuery = query(collection(db, "registrationRequests"), where("status", "==", "pending"));
    const unsubscribe = onSnapshot(pendingRequestsQuery, (snapshot) => {
      if (!active) return;
      setRequests(snapshot.docs.map((requestDoc) => ({ id: requestDoc.id, ...requestDoc.data() } as RegistrationRequest))
        .sort((a, b) => createdAtMillis(b.createdAt) - createdAtMillis(a.createdAt)));
      setHasError(false);
      setLoading(false);
    }, () => {
      if (!active) return;
      setRequests([]);
      setHasError(true);
      setLoading(false);
    });
    return () => { active = false; unsubscribe(); };
  }, [user?.uid]);

  const availableClients = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("ru-RU");
    return clients.filter((client) => !client.authUid && (!term || `${client.name} ${client.phone}`.toLocaleLowerCase("ru-RU").includes(term)));
  }, [clients, search]);

  function selectRequest(request: RegistrationRequest) {
    setSelectedRequest(request);
    setSearch("");
    setOperationError("");
  }

  async function linkClient(client: Client) {
    if (!selectedRequest || !user?.uid) return;
    const confirmed = window.confirm(`Привязать заявку «${selectedRequest.name || "Без имени"}» к карточке «${client.name}» (${client.phone})?`);
    if (!confirmed) return;
    setIsSaving(true);
    setOperationError("");
    try {
      await approveRegistrationForClient(selectedRequest.id, client.id, user.uid);
      setSelectedRequest(null);
    } catch (error) {
      setOperationError(getOperationError(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function createClient() {
    if (!selectedRequest || !user?.uid) return;
    setIsSaving(true);
    setOperationError("");
    try {
      await createClientFromRegistration(selectedRequest.id, user.uid);
      setSelectedRequest(null);
    } catch (error) {
      setOperationError(getOperationError(error));
    } finally {
      setIsSaving(false);
    }
  }

  if (user?.uid !== SPECIALIST_UID) return null;

  return (
    <>
      <button className="registration-requests-widget__trigger" type="button" aria-label={`Открыть заявки на регистрацию. Ожидают: ${requests.length}`} onClick={() => setIsOpen(true)}>
        <span className="registration-requests-widget__label">Заявки на регистрацию</span>
        <span className="registration-requests-widget__count">{requests.length}</span>
      </button>

      {isOpen && (
        <Modal title={selectedRequest ? "Заявка на регистрацию" : "Заявки на регистрацию"} onClose={() => { setIsOpen(false); setSelectedRequest(null); }}>
          {selectedRequest ? (
            <div className="registration-requests-widget__details">
              <button type="button" className="registration-requests-widget__back" onClick={() => { setSelectedRequest(null); setOperationError(""); }}>← К списку заявок</button>
              <h3>{selectedRequest.name || "Имя не указано"}</h3>
              <p><strong>Телефон:</strong> {selectedRequest.phone || "Не указан"}</p>
              <p><strong>Email:</strong> {selectedRequest.email || "Не указан"}</p>
              <p className="registration-requests-widget__date"><strong>Дата регистрации:</strong> {formatCreatedAt(selectedRequest.createdAt)}</p>

              <div className="registration-requests-widget__actions">
                <h4>Найти существующую карточку</h4>
                <TextField label="Имя или телефон" value={search} onChange={setSearch} />
                {availableClients.length ? (
                  <div className="registration-requests-widget__matches">
                    {availableClients.map((client) => (
                      <div className="registration-requests-widget__match" key={client.id}>
                        <span><strong>{client.name}</strong><small>{client.phone || "Телефон не указан"}</small></span>
                        <PrimaryButton onClick={() => void linkClient(client)} disabled={isSaving}>Привязать</PrimaryButton>
                      </div>
                    ))}
                  </div>
                ) : <p className="registration-requests-widget__message">Свободные карточки не найдены.</p>}
                <PrimaryButton onClick={() => void createClient()} disabled={isSaving}>{isSaving ? "Сохраняем…" : "Создать новую карточку"}</PrimaryButton>
              </div>
              {operationError && <p className="registration-requests-widget__error" role="alert">{operationError}</p>}
            </div>
          ) : loading ? (
            <p className="registration-requests-widget__message">Загрузка заявок…</p>
          ) : hasError ? (
            <p className="registration-requests-widget__message" role="alert">Не удалось загрузить заявки. Проверьте доступ и попробуйте позже.</p>
          ) : requests.length === 0 ? (
            <p className="registration-requests-widget__message">Новых заявок нет.</p>
          ) : (
            <div className="registration-requests-widget__list">
              {requests.map((request) => (
                <button className="registration-requests-widget__item" key={request.id} type="button" onClick={() => selectRequest(request)}>
                  <h3>{request.name || "Имя не указано"}</h3>
                  <p><strong>Телефон:</strong> {request.phone || "Не указан"}</p>
                  <p><strong>Email:</strong> {request.email || "Не указан"}</p>
                  <p className="registration-requests-widget__date">{formatCreatedAt(request.createdAt)}</p>
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

export default RegistrationRequestsWidget;
