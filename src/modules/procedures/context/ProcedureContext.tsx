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
} from "firebase/firestore";

import { db } from "../../../firebase/config";

export type Procedure = {
  id: string;
  name: string;
  duration: number;
  price: number;
  description: string;
  contraindications: string;
  reactions: string;
  recommendations: string;
};

type NewProcedure = Omit<Procedure, "id">;

type ProcedureContextType = {
  procedures: Procedure[];
  loading: boolean;
  addProcedure: (procedure: NewProcedure) => Promise<string>;
  updateProcedure: (procedure: Procedure) => Promise<void>;
  deleteProcedure: (id: string) => Promise<void>;
};

const ProcedureContext = createContext<ProcedureContextType | undefined>(
  undefined
);

type ProcedureProviderProps = {
  children: ReactNode;
};

const COLLECTION_NAME = "procedures";

export function ProcedureProvider({ children }: ProcedureProviderProps) {
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, COLLECTION_NAME),
      (snapshot) => {
        const items = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();

          return {
  id: docSnap.id,
  name: data.name ?? "",
  duration: data.duration ?? 0,
  price: data.price ?? 0,
  description: data.description ?? "",
  contraindications: data.contraindications ?? "",
  reactions: data.reactions ?? "",
  recommendations: data.recommendations ?? "",
};
        });

        setProcedures(items);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  async function addProcedure(procedure: NewProcedure) {
    const created = await addDoc(collection(db, COLLECTION_NAME), procedure);
    return created.id;
  }

  async function updateProcedure(procedure: Procedure) {
    const { id, ...rest } = procedure;
    await updateDoc(doc(db, COLLECTION_NAME, id), rest);
  }

  async function deleteProcedure(id: string) {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  }

  return (
    <ProcedureContext.Provider
      value={{
        procedures,
        loading,
        addProcedure,
        updateProcedure,
        deleteProcedure,
      }}
    >
      {children}
    </ProcedureContext.Provider>
  );
}

export function useProcedures() {
  const context = useContext(ProcedureContext);

  if (!context) {
    throw new Error("useProcedures must be used inside ProcedureProvider");
  }

  return context;
}
