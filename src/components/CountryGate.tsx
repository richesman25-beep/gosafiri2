import { useMemo, useState, type ReactNode } from "react";
import { Globe, Loader2, Search } from "lucide-react";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { trpc } from "@/providers/trpc";
import { formatMoney } from "@/lib/geo";

/**
 * Écran de choix du pays affiché à la première connexion (et tant qu'aucun
 * pays n'est choisi). Le barème tarifaire et la devise en dépendent.
 */
export default function CountryGate({ children }: { children: ReactNode }) {
  const utils = trpc.useUtils();
  const { data: me, isLoading } = trpc.profile.me.useQuery();
  const { data: countries } = trpc.country.list.useQuery();
  const [selected, setSelected] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const setCountry = trpc.profile.setCountry.useMutation({
    onSuccess: () => {
      toast.success("Pays enregistré. Bienvenue sur GOSAFIRI !");
      utils.profile.me.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const filtered = useMemo(
    () =>
      countries?.filter((c) =>
        `${c.name} ${c.currency}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [countries, q],
  );

  if (isLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <Logo size={48} className="animate-pulse" />
      </div>
    );
  }

  // Pays déjà choisi → accès normal
  if (me?.profile.countryCode) return <>{children}</>;

  const sel = countries?.find((c) => c.code === selected);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center px-4 py-10">
      <Logo size={44} />
      <div className="mt-8 w-full max-w-2xl">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#00C853]/30 bg-[#00C853]/10 px-4 py-1.5 text-xs font-semibold text-[#00A344] dark:text-[#00C853]">
            <Globe className="h-3.5 w-3.5" /> Première étape
          </span>
          <h1 className="mt-4 text-2xl md:text-3xl font-extrabold tracking-tight">
            Dans quel pays utilisez-vous GOSAFIRI ?
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Les prix et la devise de vos courses seront calculés selon le barème de votre pays.
          </p>
        </div>

        <div className="relative mt-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un pays…"
            className="pl-9 h-12 rounded-2xl"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[46vh] overflow-y-auto pr-1">
          {filtered?.map((c) => (
            <button
              key={c.code}
              onClick={() => setSelected(c.code)}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                selected === c.code
                  ? "border-[#00C853] bg-[#00C853]/10 ring-2 ring-[#00C853]/30"
                  : "border-slate-200 dark:border-slate-700 hover:border-[#00C853]/50 bg-white dark:bg-slate-900"
              }`}
            >
              <span className="text-2xl">{c.flag}</span>
              <p className="mt-1.5 text-sm font-bold leading-tight">{c.name}</p>
              <p className="text-xs text-slate-500">
                {c.currency} · {formatMoney(c.perKm, c.currencySymbol, c.decimals)}/km
              </p>
            </button>
          ))}
          {filtered?.length === 0 && (
            <p className="col-span-full text-center text-sm text-slate-500 py-8">
              Aucun pays ne correspond à votre recherche.
            </p>
          )}
        </div>

        <Button
          size="lg"
          className="mt-6 w-full h-14 rounded-2xl bg-[#00C853] hover:bg-[#00A344] text-white font-bold text-base"
          disabled={!sel || setCountry.isPending}
          onClick={() => sel && setCountry.mutate({ code: sel.code })}
        >
          {setCountry.isPending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : sel ? (
            <>Continuer — {sel.flag} {sel.name} ({sel.currency})</>
          ) : (
            "Choisissez votre pays pour continuer"
          )}
        </Button>
      </div>
    </div>
  );
}
