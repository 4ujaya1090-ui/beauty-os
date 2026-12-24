import { useAuth } from "../../context/AuthContext";
import GlassCard from "../../../shared/components/GlassCard/GlassCard";
import PrimaryButton from "../../../shared/components/PrimaryButton/PrimaryButton";

import "./RegistrationPendingPage.css";

function RegistrationPendingPage() {
  const { logout } = useAuth();

  return (
    <div className="registration-pending-page">
      <GlassCard>
        <div className="registration-pending-card">
          <h1>Заявка отправлена</h1>
          <p>Доступ появится после подтверждения специалистом.</p>
          <PrimaryButton onClick={() => void logout()}>Выйти</PrimaryButton>
        </div>
      </GlassCard>
    </div>
  );
}

export default RegistrationPendingPage;
