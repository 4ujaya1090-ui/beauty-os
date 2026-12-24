import ScheduleSettingsPage from "./modules/auth/pages/ScheduleSettingsPage/ScheduleSettingsPage";
import LoginPage from "./modules/auth/pages/LoginPage/LoginPage";
import ProfileSetupPage from "./modules/auth/pages/ProfileSetupPage/ProfileSetupPage";
import RegisterPage from "./modules/auth/pages/RegisterPage/RegisterPage";
import RegistrationPendingPage from "./modules/auth/pages/RegistrationPendingPage/RegistrationPendingPage";
import { useAuth } from "./modules/auth/context/AuthContext";
import { useProfile } from "./modules/auth/context/ProfileContext";
import { useRole } from "./modules/auth/context/RoleContext";
import { SPECIALIST_UID } from "./modules/auth/specialistUid";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import HomePage from "./modules/shared/pages/HomePage/HomePage";
import AppointmentPage from "./modules/appointments/pages/AppointmentPage/AppointmentPage";
import CalendarPage from "./modules/appointments/pages/CalendarPage/CalendarPage";
import ProceduresPage from "./modules/procedures/pages/ProceduresPage/ProceduresPage";

import ClientsPage from "./modules/clients/pages/ClientsPage/ClientsPage";
import ClientProfilePage from "./modules/clients/pages/ClientProfilePage/ClientProfilePage";
import NewClientPage from "./modules/clients/pages/NewClientPage/NewClientPage";
import EditClientPage from "./modules/clients/pages/EditClientPage/EditClientPage";

import ArticlesPage from "./modules/articles/pages/ArticlesPage/ArticlesPage";
import NewArticlePage from "./modules/articles/pages/NewArticlePage/NewArticlePage";
import ArticlePage from "./modules/articles/pages/ArticlePage/ArticlePage";
import EditArticlePage from "./modules/articles/pages/EditArticlePage/EditArticlePage";

import ClientDashboardPage from "./modules/clientCabinet/pages/ClientDashboardPage/ClientDashboardPage";
import ClientArticlePage from "./modules/clientCabinet/pages/ClientArticlePage/ClientArticlePage";
import ClientAppointmentsPage from "./modules/clientCabinet/pages/ClientAppointmentsPage/ClientAppointmentsPage";
import ClientArticlesPage from "./modules/clientCabinet/pages/ClientArticlesPage/ClientArticlesPage";
import ClientBookingPage from "./modules/clientCabinet/pages/ClientBookingPage/ClientBookingPage";

function AppContent() {
  const { user, loading, logout } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const { clientRecord, registrationRequest, loading: roleLoading, error: roleError } = useRole();

  if (loading) {
    return null;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  if (profileLoading || roleLoading) {
    return (
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={null} />
      </Routes>
    );
  }

  if (roleError) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p>Не удалось проверить доступ. Проверьте подключение и войдите снова.</p>
        <button onClick={() => logout()}>Выйти</button>
      </div>
    );
  }

  if (clientRecord) {
    return (
      <Routes>
        <Route path="/register" element={<Navigate to="/" replace />} />
        <Route path="/" element={<ClientDashboardPage />} />
        <Route path="/my/article" element={<ClientArticlePage />} />
        <Route path="/my/appointments" element={<ClientAppointmentsPage />} />
        <Route path="/my/articles" element={<ClientArticlesPage />} />
        <Route path="/my/booking" element={<ClientBookingPage />} />
      </Routes>
    );
  }

  if (user.uid === SPECIALIST_UID && !profile) {
    return <ProfileSetupPage />;
  }

  if (!profile && registrationRequest?.status === "pending") {
    return (
      <Routes>
        <Route path="/register" element={<RegistrationPendingPage />} />
        <Route path="*" element={<RegistrationPendingPage />} />
      </Routes>
    );
  }

  if (!profile && !registrationRequest) {
    return (
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<RegisterPage />} />
      </Routes>
    );
  }

  if (!profile) {
    return (
      <div style={{ padding: 32, textAlign: "center" }}>
        <p>Доступ не настроен.</p>
        <p>Обратитесь к специалисту, чтобы вам создали вход в систему.</p>
        <button onClick={() => logout()}>Выйти</button>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/register" element={<Navigate to="/" replace />} />
      <Route path="/" element={<HomePage />} />
      <Route path="/settings/schedule" element={<ScheduleSettingsPage />} />
      <Route path="/appointment" element={<AppointmentPage />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/procedures" element={<ProceduresPage />} />
      <Route path="/clients" element={<ClientsPage />} />
      <Route path="/client" element={<ClientProfilePage />} />
      <Route path="/new-client" element={<NewClientPage />} />
      <Route path="/edit-client" element={<EditClientPage />} />
      <Route path="/articles" element={<ArticlesPage />} />
      <Route path="/articles/new" element={<NewArticlePage />} />
      <Route path="/article" element={<ArticlePage />} />
      <Route path="/edit-article" element={<EditArticlePage />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
