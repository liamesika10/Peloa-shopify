import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

// We do not store customer personal data beyond the merchant's own Shopify files, so there is nothing to export here.
export const action = async ({ request }: ActionFunctionArgs) => {
  await authenticate.webhook(request);
  return new Response();
};
