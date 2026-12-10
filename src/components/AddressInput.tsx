import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MapPin, Navigation, Loader2 } from "lucide-react";
import { searchAddress, reverseGeocode, type GeoPlace } from "@/lib/geo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function AddressInput({
  value,
  onChange,
  placeholder,
  near,
  allowLocate = false,
  accent = "green",
}: {
  value: GeoPlace | null;
  onChange: (place: GeoPlace | null) => void;
  placeholder: string;
  near?: [number, number];
  allowLocate?: boolean;
  accent?: "green" | "dark";
}) {
  const [text, setText] = useState(value?.label ?? "");
  const [suggestions, setSuggestions] = useState<GeoPlace[]>([]);
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(null);

  const [previousLabel, setPreviousLabel] = useState(value?.label);
  if (previousLabel !== value?.label) {
    setPreviousLabel(value?.label);
    if (value) setText(value.label);
  }

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const onType = (t: string) => {
    setText(t);
    if (value && t !== value.label) onChange(null);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await searchAddress(t, near);
        setSuggestions(res);
        setOpen(true);
      } catch {
        setSuggestions([]);
        toast.error("Recherche d’adresses indisponible.");
      }
    }, 300);
  };

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const place = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          if (place) {
            onChange(place);
            setText(place.label);
          }
        } catch {
          toast.error("Adresse de la position indisponible.");
        } finally {
          setLocating(false);
        }
      },
      () => setLocating(false),
      { timeout: 8000 },
    );
  };

  return (
    <div ref={boxRef} className="relative">
      <div className="relative flex items-center">
        <MapPin
          className={`absolute left-3 h-4 w-4 ${accent === "green" ? "text-[#00C853]" : "text-slate-500"}`}
        />
        <Input
          value={text}
          onChange={(e) => onType(e.target.value)}
          onFocus={() => suggestions.length && setOpen(true)}
          placeholder={placeholder}
          className="pl-9 pr-10 h-12 bg-white/80 dark:bg-slate-900/60 backdrop-blur border-slate-200 dark:border-slate-700"
        />
        {allowLocate && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={locate}
            title="Ma position"
            className="absolute right-1 h-9 w-9 text-[#00C853]"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
          </Button>
        )}
      </div>
      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl max-h-60 overflow-auto">
          {suggestions.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                className="w-full text-left px-4 py-2.5 text-sm hover:bg-slate-100 dark:hover:bg-slate-800 flex items-start gap-2"
                onClick={() => {
                  onChange(s);
                  setText(s.label);
                  setOpen(false);
                }}
              >
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-[#00C853]" />
                <span className="line-clamp-2">{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
