import { useState } from "react";

import MainLayout from "../../../../layouts/MainLayout/MainLayout";
import SectionCard from "../../../shared/components/SectionCard/SectionCard";
import PrimaryButton from "../../../shared/components/PrimaryButton/PrimaryButton";
import TextArea from "../../../shared/components/TextArea/TextArea";
import ProcedureCard from "../../components/ProcedureCard/ProcedureCard";

import { useProcedures } from "../../context/ProcedureContext";

import "./ProceduresPage.css";

function ProceduresPage() {
  const {
    procedures,
    loading,
    addProcedure,
    updateProcedure,
    deleteProcedure,
  } = useProcedures();

  const [isAdding, setIsAdding] = useState(false);

  const [name, setName] = useState("");
  const [duration, setDuration] = useState("");
  const [price, setPrice] = useState("");

  const [description, setDescription] = useState("");
  const [contraindications, setContraindications] = useState("");
  const [reactions, setReactions] = useState("");
  const [recommendations, setRecommendations] = useState("");
  

  function handleAdd() {
    if (!name.trim() || !duration || !price) {
      window.alert("Заполните все обязательные поля");
      return;
    }

    addProcedure({
      name: name.trim(),
      duration: Number(duration),
      price: Number(price),
      description: description.trim(),
      contraindications: contraindications.trim(),
      reactions: reactions.trim(),
      recommendations: recommendations.trim(),
    });

    setName("");
    setDuration("");
    setPrice("");
    setDescription("");
    setContraindications("");
    setReactions("");
    setRecommendations("");
    setIsAdding(false);
  }

  function handleCancelAdd() {
    setName("");
    setDuration("");
    setPrice("");
    setDescription("");
    setContraindications("");
    setReactions("");
    setRecommendations("");
    setIsAdding(false);
  }

  return (
    <MainLayout>
      <div className="procedures-page">
        {isAdding ? (
          <SectionCard title="Новая процедура">
            <div className="procedures-page__form">
              <input
                className="procedures-page__input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Название"
              />

              <input
                className="procedures-page__input"
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Длительность, мин"
              />

              <input
                className="procedures-page__input"
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Цена, сум"
              />

              <TextArea
                label="Описание"
                placeholder="Что представляет собой процедура"
                value={description}
                onChange={setDescription}
              />

              <TextArea
                label="Противопоказания"
                placeholder="Кому процедура не рекомендуется"
                value={contraindications}
                onChange={setContraindications}
              />

              <TextArea
                label="Возможные реакции"
                placeholder="Какие реакции могут возникнуть после процедуры"
                value={reactions}
                onChange={setReactions}
              />

              <TextArea
                label="Рекомендации"
                placeholder="Что рекомендуется до и после процедуры"
                value={recommendations}
                onChange={setRecommendations}
              />

              <div className="procedures-page__form-actions">
                <PrimaryButton onClick={handleAdd}>
                  Сохранить
                </PrimaryButton>

                <button
                  className="procedures-page__cancel"
                  onClick={handleCancelAdd}
                >
                  Отмена
                </button>
              </div>
            </div>
          </SectionCard>
        ) : (
          <PrimaryButton onClick={() => setIsAdding(true)}>
            + Новая процедура
          </PrimaryButton>
        )}

        {loading && <p>Загрузка...</p>}

        {!loading && procedures.length === 0 && (
          <p>Процедур пока нет — добавьте первую.</p>
        )}

        {procedures.map((procedure) => (
          <ProcedureCard
            key={procedure.id}
            procedure={procedure}
            onUpdate={updateProcedure}
            onDelete={deleteProcedure}
          />
        ))}
      </div>
    </MainLayout>
  );
}

export default ProceduresPage;