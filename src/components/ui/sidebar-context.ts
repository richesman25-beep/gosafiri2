import { createContext, useContext } from "react";

export const SidebarContext = createContext<{ state: "expanded" | "collapsed"; toggleSidebar: () => void } | null>(null);

export function useSidebar() {
  const value = useContext(SidebarContext);
  if (!value) throw new Error("SidebarProvider manquant");
  return value;
}
