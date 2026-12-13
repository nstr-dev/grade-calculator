"use client";
import { Gradebook } from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import {
  getAllGradebooks,
  getCurrentGradebookElseInsert,
  selectGradebook,
} from "@/lib/services/gradebook-service";
import { useSession } from "next-auth/react";
import { createContext, useContext, useEffect, useState } from "react";

type GradebookContextType = {
  gradebook: Gradebook | undefined;
  setGradebook: (gradebook: Gradebook) => void;
  setGradebooks: (gradebooks: Gradebook[]) => void;
  gradebooks: Gradebook[];
  loading: boolean;
};

const defaultContextValue: GradebookContextType = {
  gradebook: undefined,
  setGradebook: () => void 0,
  setGradebooks: () => void 0,
  gradebooks: [],
  loading: true,
};

const GradebookContext = createContext(defaultContextValue);

export function GradebookProvider({ children }: { children: React.ReactNode }) {
  const [gradebook, setGradebook] = useState<Gradebook>();
  const [gradebooks, setGradebooks] = useState<Gradebook[]>([]);
  const [loading, setLoading] = useState(true);
  const session = useSession();

  useEffect(() => {
    if (session.status === "authenticated") {
      getCurrentGradebookElseInsert().then((result): void => {
        setGradebook(catchProblem(result));
        setLoading(false);
      });
    }
  }, [session, gradebooks]);

  useEffect(() => {
    if (session.status === "authenticated") {
      getAllGradebooks().then((result) => {
        setGradebooks([...catchProblem(result)]);
      });
    }
  }, [session]);

  useEffect(() => {
    if (session.status === "authenticated") {
      if (gradebook?.id) {
        selectGradebook(gradebook.id);
        gradebooks.forEach((iteratedGradebook) => {
          if (iteratedGradebook.id === gradebook.id) {
            iteratedGradebook.selected = true;
          } else {
            iteratedGradebook.selected = false;
          }
        });
      }
    }
  }, [gradebook, session, gradebooks]);

  return (
    <GradebookContext.Provider
      value={{
        gradebook,
        setGradebook,
        setGradebooks,
        loading,
        gradebooks,
      }}
    >
      {children}
    </GradebookContext.Provider>
  );
}

export const useGradebook = () => useContext(GradebookContext);
