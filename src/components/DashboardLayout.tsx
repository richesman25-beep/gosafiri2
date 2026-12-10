import { type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, LogOut, Home, Check } from "lucide-react";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";
import { LOGIN_PATH } from "@/const";

export type NavItem = { id: string; label: string; icon: ReactNode };

export default function DashboardLayout({
  title,
  items = [],
  active,
  onSelect,
  children,
}: {
  title: string;
  items?: NavItem[];
  active?: string;
  onSelect?: (id: string) => void;
  children: ReactNode;
}) {
  const { user, isLoading, error, logout } = useAuth({
    redirectOnUnauthenticated: true,
    redirectPath: LOGIN_PATH,
  });
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const { data: unread } = trpc.notification.unreadCount.useQuery(undefined, {
    refetchInterval: 10000,
    enabled: !!user,
  });
  const { data: notifications } = trpc.notification.list.useQuery(undefined, {
    enabled: !!user,
  });
  const markAll = trpc.notification.markAllRead.useMutation({
    onSuccess: () => utils.notification.invalidate(),
  });

  if (error && error.data?.code !== "UNAUTHORIZED") {
    return <main className="p-6" role="alert">La session est indisponible. <Link className="underline" to="/login">Retour à la connexion</Link></main>;
  }

  if (isLoading || !user) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <Logo size={48} className="animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Topbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/">
              <Logo size={34} />
            </Link>
            <Badge variant="secondary" className="hidden sm:inline-flex">{title}</Badge>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} title="Accueil">
              <Home className="h-5 w-5" />
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative" title="Notifications">
                  <Bell className="h-5 w-5" />
                  {!!unread && unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-[#00C853] text-white text-[10px] font-bold grid place-items-center">
                      {unread}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="font-semibold text-sm">Notifications</span>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => markAll.mutate()}>
                    <Check className="h-3 w-3 mr-1" /> Tout lire
                  </Button>
                </div>
                <div className="max-h-80 overflow-auto">
                  {!notifications?.length && (
                    <p className="text-sm text-slate-500 p-4">Aucune notification.</p>
                  )}
                  {notifications?.map((n) => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-0 ${
                        n.read ? "opacity-60" : ""
                      }`}
                    >
                      <p className="text-sm font-medium">{n.title}</p>
                      {n.body && <p className="text-xs text-slate-500 mt-0.5">{n.body}</p>}
                      <p className="text-[10px] text-slate-400 mt-1">
                        {new Date(n.createdAt).toLocaleString("fr-FR")}
                      </p>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <ThemeToggle />
            <div className="hidden sm:flex items-center gap-2 pl-2">
              <div className="h-8 w-8 rounded-full bg-[#00C853]/15 text-[#00A344] dark:text-[#00C853] grid place-items-center font-bold text-sm">
                {user.name?.[0]?.toUpperCase() ?? "U"}
              </div>
              <span className="text-sm font-medium max-w-28 truncate">{user.name}</span>
            </div>
            <Button variant="ghost" size="icon" onClick={() => logout()} title="Se déconnecter">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
        {/* Nav onglets */}
        {items.length > 0 && <nav className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto pb-2 -mb-px">
          {items.map((it) => (
            <button
              key={it.id}
              onClick={() => onSelect?.(it.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                active === it.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              }`}
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </nav>}
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
