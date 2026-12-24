import { useState } from "react";
import { FirebaseError } from "firebase/app";
import { sendPasswordResetEmail } from "firebase/auth";

import GlassCard from "../../../shared/components/GlassCard/GlassCard";
import TextField from "../../../shared/components/TextField/TextField";
import PrimaryButton from "../../../shared/components/PrimaryButton/PrimaryButton";

import { useAuth } from "../../context/AuthContext";
import { auth } from "../../../../firebase/config";

import "./LoginPage.css";

function LoginPage() {
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [isSendingReset, setIsSendingReset] = useState(false);

  async function handleSubmit() {
    setError("");
    setResetMessage("");

    if (!email.trim() || !password.trim()) {
      setError("Введите email и пароль");
      return;
    }

    setIsSubmitting(true);

    try {
      await login(email.trim(), password);
    } catch {
      setError("Неверный email или пароль");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePasswordReset() {
    setError("");
    setResetMessage("");

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setError("Введите email, чтобы запросить восстановление пароля.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Введите корректный email.");
      return;
    }

    setIsSendingReset(true);
    try {
      auth.languageCode = "ru";
      await sendPasswordResetEmail(auth, normalizedEmail);
      setResetMessage("Если аккаунт с таким email существует, инструкция по восстановлению пароля отправлена.");
    } catch (resetError) {
      if (resetError instanceof FirebaseError && resetError.code === "auth/network-request-failed") {
        setError("Не удалось подключиться. Проверьте интернет и попробуйте снова.");
      } else if (resetError instanceof FirebaseError && resetError.code === "auth/invalid-email") {
        setError("Введите корректный email.");
      } else {
        // Keep the response identical for existing and unknown accounts.
        setResetMessage("Если аккаунт с таким email существует, инструкция по восстановлению пароля отправлена.");
      }
    } finally {
      setIsSendingReset(false);
    }
  }

  return (
    <div className="login-page">
      <GlassCard>
        <div className="login-card">
          <h1 className="login-title">Beauty OS</h1>
          
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
          />

          <TextField
            label="Пароль"
            type="password"
            value={password}
            onChange={setPassword}
          />

          {error && <p className="login-error">{error}</p>}

          <PrimaryButton onClick={handleSubmit}>
            {isSubmitting ? "Входим..." : "Войти"}
          </PrimaryButton>

          <button
            className="login-reset-link"
            type="button"
            onClick={() => void handlePasswordReset()}
            disabled={isSendingReset}
          >
            {isSendingReset ? "Отправляем…" : "Забыли пароль?"}
          </button>

          {resetMessage && <p className="login-reset-message" role="status">{resetMessage}</p>}
        </div>
      </GlassCard>
    </div>
  );
}

export default LoginPage;
