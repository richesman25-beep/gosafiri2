import { useState, type ComponentProps } from "react";
import { PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { SidebarContext, useSidebar } from "./sidebar-context";

export function SidebarProvider({ className, children, ...props }: ComponentProps<"div">) {
  const [expanded, setExpanded] = useState(true);
  return (
    <SidebarContext.Provider value={{ state: expanded ? "expanded" : "collapsed", toggleSidebar: () => setExpanded((value) => !value) }}>
      <div className={cn("flex min-h-screen", className)} {...props}>{children}</div>
    </SidebarContext.Provider>
  );
}

export function Sidebar({ collapsible, className, ...props }: ComponentProps<"aside"> & { collapsible: "icon" }) {
  const { state } = useSidebar();
  return <aside data-collapsible={state === "collapsed" ? collapsible : undefined}
    className={cn("group flex h-full flex-col bg-muted", state === "collapsed" ? "w-14" : "w-[var(--sidebar-width)] max-w-[60vw]", className)} {...props} />;
}

export function SidebarContent(props: ComponentProps<"nav">) { return <nav {...props} />; }
export function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex p-2", className)} {...props} />;
}
export function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mt-auto", className)} {...props} />;
}
export function SidebarInset({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("min-w-0 flex-1", className)} {...props} />;
}
export function SidebarMenu(props: ComponentProps<"ul">) { return <ul {...props} />; }
export function SidebarMenuItem(props: ComponentProps<"li">) { return <li {...props} />; }
export function SidebarMenuButton({ isActive, tooltip, className, ...props }: ComponentProps<"button"> & { isActive: boolean; tooltip: string }) {
  return <button type="button" title={tooltip} aria-current={isActive ? "page" : undefined}
    className={cn("flex w-full items-center gap-2 overflow-hidden rounded px-2 text-left", isActive && "bg-accent", className)} {...props} />;
}
export function SidebarTrigger(props: ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();
  return <button type="button" aria-label="Afficher ou réduire le menu" onClick={toggleSidebar} {...props}><PanelLeft size={18} /></button>;
}
