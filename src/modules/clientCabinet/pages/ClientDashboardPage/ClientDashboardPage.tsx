import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import MainLayout from "../../../../layouts/MainLayout/MainLayout";

import GlassCard from "../../../shared/components/GlassCard/GlassCard";
import SectionCard from "../../../shared/components/SectionCard/SectionCard";

import { createTelegramLink } from "../../../clients/services/telegramService";
import {
  disconnectTelegram,
  getTelegramSubscription,
} from "../../../clients/services/telegramSubscriptionService";

import { useAuth } from "../../../auth/context/AuthContext";
import { useRole } from "../../../auth/context/RoleContext";
import { useAppointments } from "../../../appointments/context/AppointmentContext";
import {
  getAppointmentProcedureSummary,
  getAppointmentTotalDuration,
} from "../../../appointments/utils/appointmentProcedures";
import { useArticles } from "../../../articles/context/ArticleContext";

import "./ClientDashboardPage.css";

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

function formatDate(isoDate: string) {
  const [year, month, day] = isoDate
    .split("-")
    .map(Number);

  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function formatAppointmentCount(count: number) {
  const last = count % 10;
  const lastTwo = count % 100;
  const noun = lastTwo >= 11 && lastTwo <= 14
    ? "записей"
    : last === 1
      ? "запись"
      : last >= 2 && last <= 4
        ? "записи"
        : "записей";

  return `${count} ${noun}`;
}

function ClientDashboardPage() {
  const navigate = useNavigate();

  const { logout } = useAuth();
  const { clientRecord } = useRole();
  const { appointments } = useAppointments();
  const { articles, setSelectedArticle } = useArticles();

  const [
    telegramConnected,
    setTelegramConnected,
  ] = useState(false);

  const [
    telegramLoading,
    setTelegramLoading,
  ] = useState(true);

  const [
    isHistoryOpen,
    setIsHistoryOpen,
  ] = useState(false);

  const [
    isArticlesOpen,
    setIsArticlesOpen,
  ] = useState(false);

  const clientId =
    clientRecord?.id ?? "";

  useEffect(() => {
    if (!clientId) {
      setTelegramConnected(false);
      setTelegramLoading(false);
      return;
    }

    let cancelled = false;

    async function loadTelegramSubscription() {
      try {
        const subscription =
          await getTelegramSubscription(
            clientId
          );

        if (!cancelled) {
          setTelegramConnected(
            subscription?.connected === true
          );
        }
      } catch (error) {
        console.error(
          "Telegram subscription load error:",
          error
        );

        if (!cancelled) {
          setTelegramConnected(false);
        }
      } finally {
        if (!cancelled) {
          setTelegramLoading(false);
        }
      }
    }

    loadTelegramSubscription();

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientRecord) {
    return null;
  }

  async function handleTelegramConnect() {
    try {
      setTelegramLoading(true);

      const telegramUrl =
        await createTelegramLink(clientId);

      window.location.href =
        telegramUrl;
    } catch (error) {
      console.error(
        "Telegram connection error:",
        error
      );

      setTelegramLoading(false);

      alert(
        "Не удалось подготовить подключение Telegram."
      );
    }
  }

  async function handleTelegramDisconnect() {
    const confirmed = window.confirm(
      "Отключить уведомления Telegram?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setTelegramLoading(true);

      await disconnectTelegram(clientId);

      setTelegramConnected(false);
    } catch (error) {
      console.error(
        "Telegram disconnection error:",
        error
      );

      alert(
        "Не удалось отключить Telegram."
      );
    } finally {
      setTelegramLoading(false);
    }
  }

  const now = new Date();

  const myAppointments =
    appointments.filter(
      (appointment) =>
        appointment.clientId ===
          clientRecord.id &&
          appointment.status !== "cancelled"
    );

  const upcomingAppointments =
    [...myAppointments]
      .filter(
        (appointment) =>
          appointment.source !== "history" &&
          (appointment.status ?? "scheduled") === "scheduled" &&
          new Date(
            `${appointment.date}T${appointment.time}`
          ) >= now
      )
      .sort(
        (a, b) =>
          new Date(
            `${a.date}T${a.time}`
          ).getTime() -
          new Date(
            `${b.date}T${b.time}`
          ).getTime()
      );

  const nextAppointment =
    upcomingAppointments[0];

  const pastAppointments =
    [...myAppointments]
      .filter(
        (appointment) =>
          new Date(
            `${appointment.date}T${appointment.time}`
          ) < now
      )
      .sort((a, b) =>
        `${b.date}T${b.time}`.localeCompare(
          `${a.date}T${a.time}`
        )
      );

  const publishedArticles =
    [...articles]
      .filter(
        (article) => article.published
      )
      .sort((a, b) =>
        b.createdAt.localeCompare(
          a.createdAt
        )
      )
      .slice(0, 5);

  function handleOpenArticle(
    articleId: string
  ) {
    const article = articles.find(
      (item) =>
        item.id === articleId
    );

    if (!article) {
      return;
    }

    setSelectedArticle(article);
    navigate("/my/article");
  }

  return (
    <MainLayout>
      <div className="client-dashboard">
        <div className="client-dashboard__header">
          <div>
            <h1 className="client-dashboard__title">
              Здравствуйте,{" "}
              {clientRecord.name}
            </h1>

            <p className="client-dashboard__subtitle">
              Ваш личный кабинет
            </p>
          </div>

          <button
            className="client-dashboard__logout"
            onClick={() => logout()}
          >
            Выйти
          </button>
        </div>

        <div
          className="client-dashboard__clickable"
          onClick={() =>
            navigate("/my/appointments")
          }
        >
          <SectionCard title="Мои записи">
            {nextAppointment ? (
              <>
                <div className="client-dashboard__appointment-summary">
                  <p className="client-dashboard__appointment-date">
                    {formatDate(nextAppointment.date)} · {nextAppointment.time}
                  </p>
                  <p className="client-dashboard__appointment-details">
                    {getAppointmentProcedureSummary(nextAppointment)} · {getAppointmentTotalDuration(nextAppointment)} мин
                  </p>
                </div>

                {upcomingAppointments.length > 1 && (
                  <p className="client-dashboard__more">
                    Ещё {formatAppointmentCount(upcomingAppointments.length - 1)} →
                  </p>
                )}
              </>
            ) : (
              <p>
                Пока ничего не
                запланировано.
              </p>
            )}
          </SectionCard>
        </div>

        <div className="client-dashboard__quick-grid">
          <section className="glass-card client-dashboard__bonus-tile">
            <p className="client-dashboard__bonus-label">
              Ваши бонусы
            </p>
            <h2 className="client-dashboard__bonus-value">
              {clientRecord.bonus}
            </h2>
          </section>

          <button
            type="button"
            className="client-dashboard__book"
            onClick={() => navigate("/my/booking")}
          >
            <span className="client-dashboard__book-icon" aria-hidden="true">+</span>
            <span>Записаться<br />на приём</span>
          </button>
        </div>

        <SectionCard title="">
          <button
            type="button"
            className="client-dashboard__history-toggle"
            onClick={() =>
              setIsHistoryOpen(
                (current) => !current
              )
            }
            aria-expanded={
              isHistoryOpen
            }
          >
            <span>
              История посещений
            </span>

            <span
              className={`client-dashboard__history-arrow ${
                isHistoryOpen
                  ? "client-dashboard__history-arrow--open"
                  : ""
              }`}
            >
              ▾
            </span>
          </button>

          {isHistoryOpen && (
            <div className="client-dashboard__history">
              {pastAppointments.length ===
              0 ? (
                <p>
                  История пока пуста.
                </p>
              ) : (
                pastAppointments.map(
                  (appointment) => (
                    <div
                      className="client-dashboard__history-item"
                      key={
                        appointment.id
                      }
                    >
                      <span>
                        {formatDate(
                          appointment.date
                        )}
                        {appointment.time
                          ? ` · ${appointment.time}`
                          : ""}
                      </span>

                      <span>
                        {getAppointmentProcedureSummary(appointment)}
                      </span>
                    </div>
                  )
                )
              )}
            </div>
          )}
        </SectionCard>

        <SectionCard title="">
          <button
            type="button"
            className="client-dashboard__history-toggle"
            onClick={() =>
              setIsArticlesOpen(
                (current) => !current
              )
            }
            aria-expanded={
              isArticlesOpen
            }
          >
            <span>
              Статьи специалиста
            </span>

            <span
              className={`client-dashboard__history-arrow ${
                isArticlesOpen
                  ? "client-dashboard__history-arrow--open"
                  : ""
              }`}
            >
              ▾
            </span>
          </button>

          {isArticlesOpen && (
            <div className="client-dashboard__articles">
              {publishedArticles.length ===
              0 ? (
                <p>
                  Пока нет публикаций.
                </p>
              ) : (
                <>
                  {publishedArticles.map(
                    (article) => (
                      <div
                        key={article.id}
                        className="client-dashboard__article"
                        onClick={() =>
                          handleOpenArticle(
                            article.id
                          )
                        }
                      >
                        <strong>
                          {article.title}
                        </strong>

                        <span>
                          {article.category}
                        </span>
                      </div>
                    )
                  )}

                  <button
                    className="client-dashboard__show-all"
                    onClick={() =>
                      navigate(
                        "/my/articles"
                      )
                    }
                  >
                    Показать все →
                  </button>
                </>
              )}
            </div>
          )}
        </SectionCard>

        <div className="client-dashboard__telegram-grid">
          <GlassCard>
            <div className="client-dashboard__telegram">
              <p className="client-dashboard__telegram-label">
                Уведомления с Telegram
              </p>

              <button
                className="client-dashboard__telegram-button"
                onClick={
                  telegramConnected
                    ? handleTelegramDisconnect
                    : handleTelegramConnect
                }
                disabled={telegramLoading}
              >
                {telegramLoading
                  ? "Проверка..."
                  : telegramConnected
                    ? "Отключить"
                    : "Подключить"}
              </button>
            </div>
          </GlassCard>

        </div>
      </div>
    </MainLayout>
  );
}

export default ClientDashboardPage;
