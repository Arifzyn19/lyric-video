import { MESSAGES, type Locale } from "./messages";

// Locale reaktif global (satu sumber), dibuat lazy di dalam useI18n.
let locale: ReturnType<typeof useState<Locale>> | undefined;

export const useI18n = () => {
  if (!locale) locale = useState<Locale>("locale", () => "id");
  const l = locale;
  const t = computed(() => MESSAGES[l.value]);
  const setLocale = (next: Locale) => {
    l.value = next;
    if (process.client) document.documentElement.lang = next;
  };
  return { locale: l, t, setLocale };
};