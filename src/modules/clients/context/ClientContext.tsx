import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut,
} from "firebase/auth";

import { deleteApp } from "firebase/app";

import { db, createSecondaryApp } from "../../../firebase/config";
import { useProfile } from "../../auth/context/ProfileContext";

export type SkinDiagnosis = {
  visual: {
    blackheads: boolean;
    openComedones: boolean;
    milia: boolean;
    rosacea: boolean;
    hyperemia: boolean;
    damagedCapillaries: boolean;
    largePores: boolean;
    acneScars: boolean;
    ageSpots: boolean;
    nevi: boolean;
    papules: boolean;
    pustules: boolean;
    cysticAcne: boolean;
    dryness: boolean;
    dehydration: boolean;
    fineLines: boolean;
    freckles: boolean;
    hyperpigmentation: boolean;
    mimicWrinkles: boolean;
  };

  wrinkles: {
    fine: string;
    deep: string;
  };

  skinType:
    | "normal"
    | "dry"
    | "oily"
    | "combination"
    | "sensitive"
    | "";

  tone: "excellent" | "good" | "reduced" | "poor" | "";

  hydration: "low" | "medium" | "high" | "";

  circulation: "reduced" | "medium" | "good" | "";

  phototype: "I" | "II" | "III" | "IV" | "V" | "";
};

export type Client = {
  id: string;

  // Основная информация
  name: string;
  phone: string;
  birthDate: string;

  // Медицинская карта
  allergies: string;
  contraindications: string;
  skin: string;

    // Диагностика кожи
  skinDiagnosis?: SkinDiagnosis;

  // История
  lastVisit: string;

  // Программа лояльности
  bonus: number;
  photo: string;

  // Связь с логином клиента в Firebase Auth (если создан)
  authUid?: string;

  // Telegram
telegramChatId?: string;
telegramConnected?: boolean;
};

type NewClient = Omit<Client, "id">;

export type RegistrationRequestDetails = {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
  createdAt?: import("firebase/firestore").Timestamp;
};

type ClientContextType = {
  clients: Client[];
  loading: boolean;
  selectedClient: Client | null;
  setSelectedClient: (client: Client) => void;
  addClient: (client: NewClient) => Promise<string>;
  updateClient: (client: Client) => Promise<void>;
  deleteClient: (id: string) => Promise<void>;
  approveRegistrationForClient: (requestId: string, clientId: string, reviewedBy: string) => Promise<void>;
  createClientFromRegistration: (requestId: string, reviewedBy: string) => Promise<string>;
  createClientLogin: (
    clientId: string,
    email: string,
    password: string
  ) => Promise<void>;
};

const ClientContext = createContext<ClientContextType | undefined>(undefined);

type ClientProviderProps = {
  children: ReactNode;
};

const COLLECTION_NAME = "clients";

export function ClientProvider({ children }: ClientProviderProps) {
  const { profile, loading: profileLoading } = useProfile();

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  useEffect(() => {
    if (profileLoading) {
      return;
    }

    if (!profile) {
      setClients([]);
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAME),
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<Client, "id">),
        }));

        setClients(items);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [profile, profileLoading]);

  async function addClient(client: NewClient) {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), client);
    return docRef.id;
  }

  async function updateClient(updatedClient: Client) {
    const { id, ...rest } = updatedClient;
    await updateDoc(doc(db, COLLECTION_NAME, id), rest);

    setSelectedClient(updatedClient);
  }

  async function deleteClient(id: string) {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    setSelectedClient(null);
  }

  async function approveRegistrationForClient(requestId: string, clientId: string, reviewedBy: string) {
    await runTransaction(db, async (transaction) => {
      const requestRef = doc(db, "registrationRequests", requestId);
      const clientRef = doc(db, COLLECTION_NAME, clientId);
      const [requestSnapshot, clientSnapshot] = await Promise.all([
        transaction.get(requestRef),
        transaction.get(clientRef),
      ]);

      if (!requestSnapshot.exists() || requestSnapshot.data().status !== "pending") {
        throw new Error("Заявка уже обработана или не найдена. Обновите список.");
      }
      if (!clientSnapshot.exists()) {
        throw new Error("Карточка клиента не найдена. Обновите список.");
      }
      if (clientSnapshot.data().authUid) {
        throw new Error("У этой карточки уже есть связанный аккаунт.");
      }

      const requestData = requestSnapshot.data();
      const requestUid = requestData.uid;
      if (typeof requestUid !== "string" || !requestUid) {
        throw new Error("В заявке отсутствует UID клиента.");
      }

      transaction.update(clientRef, { authUid: requestUid });
      transaction.update(requestRef, {
        status: "approved",
        matchedClientId: clientId,
        reviewedAt: serverTimestamp(),
        reviewedBy,
      });
    });
  }

  async function createClientFromRegistration(requestId: string, reviewedBy: string) {
    const clientRef = doc(collection(db, COLLECTION_NAME));
    await runTransaction(db, async (transaction) => {
      const requestRef = doc(db, "registrationRequests", requestId);
      const requestSnapshot = await transaction.get(requestRef);
      if (!requestSnapshot.exists() || requestSnapshot.data().status !== "pending") {
        throw new Error("Заявка уже обработана или не найдена. Обновите список.");
      }
      const requestData = requestSnapshot.data();
      const requestUid = requestData.uid;
      if (typeof requestUid !== "string" || !requestUid) {
        throw new Error("В заявке отсутствует UID клиента.");
      }

      transaction.set(clientRef, {
        name: typeof requestData.name === "string" ? requestData.name : "",
        phone: typeof requestData.phone === "string" ? requestData.phone : "",
        birthDate: "",
        allergies: "Нет",
        contraindications: "Нет",
        skin: "Не указано",
        lastVisit: "Новый клиент",
        bonus: 0,
        photo: "/images/default.jpg",
        authUid: requestUid,
      });
      transaction.update(requestRef, {
        status: "approved",
        matchedClientId: clientRef.id,
        reviewedAt: serverTimestamp(),
        reviewedBy,
      });
    });
    return clientRef.id;
  }

  async function createClientLogin(
    clientId: string,
    email: string,
    password: string
  ) {
    // Создаём пользователя через ОТДЕЛЬНОЕ подключение к Firebase,
    // чтобы не потерять собственную сессию специалиста.
    const secondaryApp = createSecondaryApp();
    const secondaryAuth = getAuth(secondaryApp);

    try {
      const credential = await createUserWithEmailAndPassword(
        secondaryAuth,
        email,
        password
      );

      const newUid = credential.user.uid;

      await signOut(secondaryAuth);

      await updateDoc(doc(db, COLLECTION_NAME, clientId), {
        authUid: newUid,
      });
    } finally {
      await deleteApp(secondaryApp);
    }
  }

  return (
    <ClientContext.Provider
      value={{
        clients,
        loading,
        selectedClient,
        setSelectedClient,
        addClient,
        updateClient,
        deleteClient,
        approveRegistrationForClient,
        createClientFromRegistration,
        createClientLogin,
      }}
    >
      {children}
    </ClientContext.Provider>
  );
}

export function useClients() {
  const context = useContext(ClientContext);

  if (!context) {
    throw new Error("useClients must be used inside ClientProvider");
  }

  return context;
}
