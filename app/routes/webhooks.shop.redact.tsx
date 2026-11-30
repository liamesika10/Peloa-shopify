import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

// Shop data is deleted 48h after uninstall. Remove everything we hold for this shop.
export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop } = await authenticate.webhook(request);
  await prisma.job.deleteMany({ where: { shop } });
  await prisma.session.deleteMany({ where: { shop } });
  return new Response();
};
