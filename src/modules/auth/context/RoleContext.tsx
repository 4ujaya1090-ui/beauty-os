import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { collection, query, where, onSnapshot, doc } from "firebase/firestore";

import { db } from "../../../firebase/config";
import { useAuth } from "./AuthContext";

import type { Client } from "../../clients/context/ClientContext";

type RoleContextType = {
  loading: boolean;
  clientRecord: Client | null;
  registrationRequest: RegistrationRequest | null;
  error: boolean;
  requestError: boolean;
};

export type RegistrationRequest = {
  uid: string;
  name: string;
  phone: string;
  email: string;
  status: string;
  createdAt?: unknown;
};

type RoleState = {
  uid: string | null;
  clientRecord: Client | null;
  registrationRequest: RegistrationRequest | null;
  loading: boolean;
  error: boolean;
  requestError: boolean;
};

const emptyRoleState: RoleState = {
  uid: null,
  clientRecord: null,
  registrationRequest: null,
  loading: true,
  error: false,
  requestError: false,
};

const RoleContext = createContext<RoleContextType | undefined>(undefined);

type RoleProviderProps = {
  children: ReactNode;
};

export function RoleProvider({ children }: RoleProviderProps) {
  const { user } = useAuth();
  const [roleState, setRoleState] = useState<RoleState>(emptyRoleState);

  useEffect(() => {
    if (!user) {
      setRoleState({ ...emptyRoleState, loading: false });
      return;
    }

    const uid = user.uid;
    let active = true;
    let clientLoaded = false;
    let requestLoaded = false;

    setRoleState({ ...emptyRoleState, uid, loading: true });

    const markLoaded = () => {
      if (!active) {
        return;
      }

      setRoleState((current) =>
        current.uid === uid
          ? { ...current, loading: clientLoaded === false || requestLoaded === false }
          : current
      );
    };

    const clientsQuery = query(
      collection(db, "clients"),
      where("authUid", "==", uid)
    );

    const unsubscribeClients = onSnapshot(
      clientsQuery,
      (snapshot) => {
        if (!active) {
          return;
        }

        const clientRecord = snapshot.empty
          ? null
          : {
              id: snapshot.docs[0].id,
              ...(snapshot.docs[0].data() as Omit<Client, "id">),
            };

        setRoleState((current) =>
          current.uid === uid ? { ...current, clientRecord, error: false } : current
        );
        clientLoaded = true;
        markLoaded();
      },
      () => {
        if (!active) {
          return;
        }

        setRoleState((current) =>
          current.uid === uid ? { ...current, clientRecord: null, error: true } : current
        );
        clientLoaded = true;
        markLoaded();
      }
    );

    const unsubscribeRequest = onSnapshot(
      doc(db, "registrationRequests", uid),
      (snapshot) => {
        if (!active) {
          return;
        }

        setRoleState((current) =>
          current.uid === uid
            ? {
                ...current,
                registrationRequest: snapshot.exists()
                  ? (snapshot.data() as RegistrationRequest)
                  : null,
                requestError: false,
              }
            : current
        );
        requestLoaded = true;
        markLoaded();
      },
      () => {
        if (!active) {
          return;
        }

        setRoleState((current) =>
          current.uid === uid
            ? { ...current, registrationRequest: null, requestError: true }
            : current
        );
        requestLoaded = true;
        markLoaded();
      }
    );

    return () => {
      active = false;
      unsubscribeClients();
      unsubscribeRequest();
    };
  }, [user]);

  const currentUid = user?.uid;
  const stateMatchesUser = currentUid !== undefined && roleState.uid === currentUid;

  return (
    <RoleContext.Provider
      value={{
        loading: user ? !stateMatchesUser || roleState.loading : false,
        clientRecord: stateMatchesUser ? roleState.clientRecord : null,
        registrationRequest: stateMatchesUser ? roleState.registrationRequest : null,
        error: stateMatchesUser && roleState.error,
        requestError: stateMatchesUser && roleState.requestError,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);

  if (!context) {
    throw new Error("useRole must be used inside RoleProvider");
  }

  return context;
}
