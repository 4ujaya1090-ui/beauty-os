import { useState, type FormEvent } from "react";
import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { Link } from "react-router-dom";

import { auth, db } from "../../../../firebase/config";
import { useAuth } from "../../context/AuthContext";
import { useProfile } from "../../context/ProfileContext";
import { useRole } from "../../context/RoleContext";
import { SPECIALIST_UID } from "../../specialistUid";
import GlassCard from "../../../shared/components/GlassCard/GlassCard";
import PrimaryButton from "../../../shared/components/PrimaryButton/PrimaryButton";
import TextField from "../../../shared/components/TextField/TextField";

import "./RegisterPage.css";

function getRegistrationError(error: unknown, accountCreated: boolean) {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "Аккаунт с таким email уже существует. Войдите, чтобы завершить регистрацию.";
      case "auth/invalid-email":
        return "Проверьте адрес email.";
      case "auth/weak-password":
        return "Пароль должен содержать не менее 6 символов.";
      case "auth/network-request-failed":
        return "Нет соединения. Проверьте интернет и попробуйте снова.";
      case "auth/operation-not-allowed":
        return "Регистрация по email сейчас недоступна. Обратитесь к специалисту.";
      case "permission-denied":
        return "Аккаунт создан, но заявку не удалось отправить. Войдите в этот аккаунт и повторите отправку.";
    }
  }

  return accountCreated
    ? "Аккаунт создан, но заявку не удалось отправить. Войдите в этот аккаунт и повторите отправку."
    : "Не удалось создать аккаунт. Проверьте данные и попробуйте снова.";
}

function RegisterPage() {
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const { clientRecord, registrationRequest, loading: roleLoading, error: roleError, requestError } = useRole();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const isRecovering = Boolean(user);
  const accessCheckLoading = Boolean(user) && (profileLoading || roleLoading);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (accessCheckLoading || clientRecord || profile || user?.uid === SPECIALIST_UID) {
      return;
    }
    if (registrationRequest) {
      setError("Заявка уже существует. Обновите страницу, чтобы проверить её статус.");
      return;
    }

    const normalizedName = name.trim();
    const normalizedPhone = phone.trim();

    if (!normalizedName || !normalizedPhone || (!user && !email.trim())) {
      setError("Заполните имя, телефон и email.");
      return;
    }
    if (normalizedName.length > 100) {
      setError("Имя должно содержать не более 100 символов.");
      return;
    }
    if (normalizedPhone.length < 7 || normalizedPhone.length > 20) {
      setError("Номер телефона должен содержать от 7 до 20 символов.");
      return;
    }
    if (!user && password.length < 6) {
      setError("Пароль должен содержать не менее 6 символов.");
      return;
    }

    setIsSubmitting(true);

    let accountCreated = Boolean(user);
    try {
      const credential = user
        ? null
        : await createUserWithEmailAndPassword(auth, email.trim(), password);
      accountCreated = accountCreated || Boolean(credential);
      const registrationUser = user ?? credential?.user;

      if (!registrationUser?.email) {
        throw new Error("Для аккаунта не задан email.");
      }

      accountCreated = true;
      await runTransaction(db, async (transaction) => {
        const requestRef = doc(db, "registrationRequests", registrationUser.uid);
        const existingRequest = await transaction.get(requestRef);

        if (existingRequest.exists()) {
          if (existingRequest.data().status === "pending") {
            return;
          }
          throw new Error("A registration request already exists with another status.");
        }

        transaction.set(requestRef, {
          uid: registrationUser.uid,
          name: normalizedName,
          phone: normalizedPhone,
          email: registrationUser.email,
          status: "pending",
          createdAt: serverTimestamp(),
        });
      });

      setIsSubmitted(true);
    } catch (registrationError) {
      setError(getRegistrationError(registrationError, accountCreated));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (accessCheckLoading) {
    return <div className="register-page__status">Проверяем доступ…</div>;
  }

  if (clientRecord || profile || user?.uid === SPECIALIST_UID) {
    return <div className="register-page__status">Для этого аккаунта регистрация недоступна.</div>;
  }

  if (registrationRequest?.status === "pending" || isSubmitted) {
    return (
      <div className="register-page">
        <GlassCard>
          <div className="register-card register-card--message">
            <h1 className="register-title">Заявка отправлена</h1>
            <p>Мы сообщим, когда специалист подтвердит доступ.</p>
          </div>
        </GlassCard>
      </div>
    );
  }

  if (roleError) {
    return <div className="register-page__status">Не удалось проверить заявку. Обновите страницу и попробуйте снова.</div>;
  }

  return (
    <div className="register-page">
      <GlassCard>
        <form className="register-card" onSubmit={handleSubmit}>
          <h1 className="register-title">Регистрация Beauty OS</h1>
          {isRecovering && (
            <p className="register-description">
              Аккаунт уже создан. Заполните данные, чтобы отправить заявку, не создавая новый аккаунт.
            </p>
          )}

          <TextField label="Имя" value={name} onChange={setName} />
          <TextField label="Телефон" type="tel" value={phone} onChange={setPhone} />
          {isRecovering ? (
            <div className="text-field">
              <label className="text-field__label">Email аккаунта</label>
              <input className="text-field__input" type="email" value={user?.email ?? ""} disabled />
            </div>
          ) : (
            <TextField label="Email" type="email" value={email} onChange={setEmail} />
          )}
          {!isRecovering && (
            <TextField label="Пароль (не менее 6 символов)" type="password" value={password} onChange={setPassword} />
          )}

          {error && <p className="register-error" role="alert">{error}</p>}
          {requestError && (
            <p className="register-error" role="status">
              Не удалось проверить заявку. Отправка будет безопасно проверена по UID аккаунта.
            </p>
          )}

          <PrimaryButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Отправляем…" : isRecovering ? "Отправить заявку" : "Создать аккаунт"}
          </PrimaryButton>

          <Link className="register-login-link" to="/">Уже есть аккаунт? Войти</Link>
        </form>
      </GlassCard>
    </div>
  );
}

export default RegisterPage;
