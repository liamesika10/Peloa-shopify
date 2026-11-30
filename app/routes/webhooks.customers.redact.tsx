import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

// Shopper photos are never stored by the app, so there is nothing to redact yet.
export const action = async ({ request }: ActionFunctionArgs) => {
  await authenticate.webhook(request);
  return new Response();
};
