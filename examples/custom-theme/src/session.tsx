import { createContext, useContext } from "@mygo-tsx/core";

export interface SessionValue {
  clicks: number;
  lastAction: string;
}

export const SessionContext = createContext<SessionValue>({
  clicks: 0,
  lastAction: "idle",
});

export function useSession(): SessionValue {
  return useContext(SessionContext);
}
