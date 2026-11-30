import { he } from "./he";
import { en } from "./en";

/** Widens the literal types `as const` produces, while keeping the shape and
 *  every helper's argument list intact. */
type Widen<T> = {
  // A helper is matched on its arguments and on returning *a* string, never on
  // the exact words: a Hebrew helper returning "זווית" | "זוויות" must still
  // accept an English one returning "angle" | "angles".
  [K in keyof T]: T[K] extends (...args: infer A) => string
    ? (...args: A) => string
    : T[K] extends Record<string, string>
      ? Record<string, string>
      : string;
};

/** The dictionary shape. Hebrew is the reference, so English must match it. */
export type Copy = Widen<typeof he>;

// These two assignments are the guard: if either file drifts — a missing key, a
// renamed one, a helper that takes different arguments — the build fails here
// rather than showing a blank label to a merchant.
const hebrew: Copy = he;
const english: Copy = en;

export const DICTIONARIES = { he: hebrew, en: english };
export type Locale = keyof typeof DICTIONARIES;
export const DEFAULT_LOCALE: Locale = "en";

export const isRtl = (locale: Locale) => locale === "he";

/** Shopify passes the merchant's admin language as ?locale=xx-YY. */
export function resolveLocale(input?: string | null): Locale {
  const tag = (input ?? "").toLowerCase().split("-")[0];
  return tag in DICTIONARIES ? (tag as Locale) : DEFAULT_LOCALE;
}

export const LOCALE_COOKIE = "peloa_locale";

function localeFromCookie(request: Request): Locale | null {
  const header = request.headers.get("Cookie") ?? "";
  const match = header.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]+)`));
  if (!match) return null;
  const tag = decodeURIComponent(match[1]).toLowerCase();
  return tag in DICTIONARIES ? (tag as Locale) : null;
}

/** An explicit choice in the app wins; otherwise follow the admin's language. */
export function localeFromRequest(request: Request): Locale {
  return (
    localeFromCookie(request) ??
    resolveLocale(new URL(request.url).searchParams.get("locale"))
  );
}

export function getCopy(locale: Locale): Copy {
  return DICTIONARIES[locale];
}
