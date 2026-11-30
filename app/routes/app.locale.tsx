import type { ActionFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { authenticate } from "../shopify.server";
import { DICTIONARIES, LOCALE_COOKIE } from "../lib/i18n";

/**
 * Stores the merchant's language choice. The cookie takes precedence over the
 * admin's own language, so the preference survives navigation and reloads.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  await authenticate.admin(request);

  const form = await request.formData();
  const locale = String(form.get("locale") ?? "");
  if (!(locale in DICTIONARIES)) throw new Response("Unknown locale", { status: 400 });

  // Only ever a return path inside the app, never an arbitrary URL.
  const raw = String(form.get("returnTo") ?? "/app");
  const returnTo = raw.startsWith("/app") ? raw : "/app";

  return redirect(returnTo, {
    headers: {
      // SameSite=None is required: the app renders inside Shopify's iframe.
      "Set-Cookie":
        `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; Path=/; Max-Age=31536000; ` +
        `SameSite=None; Secure`,
    },
  });
};
