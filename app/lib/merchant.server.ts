import prisma from "../db.server";

export type MerchantContact = {
  email: string;
  phone: string;
  /** True once the merchant has checked the details themselves. */
  confirmed: boolean;
  /** True when the values came from Shopify and nobody has looked at them yet. */
  fromShopify: boolean;
};

// Structural, so both the admin and the unauthenticated clients fit.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminClient = { graphql: (query: string, options?: any) => Promise<Response> };

const SHOP_QUERY = `#graphql
  query shopContact {
    shop {
      name
      email
      contactEmail
      myshopifyDomain
      billingAddress { phone }
      plan { displayName }
    }
  }`;

export type ShopProfile = {
  name: string;
  domain: string;
  plan: string;
  email: string;
  phone: string;
};

/** Reads what Shopify already knows, so the merchant is never asked to retype it. */
export async function shopProfile(admin: AdminClient): Promise<ShopProfile> {
  try {
    const res = await admin.graphql(SHOP_QUERY);
    const { data } = (await res.json()) as any;
    const s = data?.shop ?? {};
    return {
      name: s.name ?? "",
      domain: s.myshopifyDomain ?? "",
      plan: s.plan?.displayName ?? "",
      email: s.contactEmail || s.email || "",
      phone: s.billingAddress?.phone || "",
    };
  } catch {
    // The page is still useful without these; the merchant can type them in.
    return { name: "", domain: "", plan: "", email: "", phone: "" };
  }
}

/**
 * The contact we hold for a shop. On first call the row is seeded from Shopify,
 * so every merchant has an email and phone on file from the moment they install
 * without being shown a sign-up form — which Shopify's requirement 3.1.3 forbids.
 */
export async function getContact(shop: string, admin: AdminClient): Promise<MerchantContact> {
  const existing = await prisma.merchant.findUnique({ where: { shop } });
  if (existing) {
    return {
      email: existing.email ?? "",
      phone: existing.phone ?? "",
      confirmed: existing.confirmedAt !== null,
      fromShopify: existing.confirmedAt === null,
    };
  }
  const fromShop = await shopProfile(admin);
  const created = await prisma.merchant.create({
    data: { shop, email: fromShop.email || null, phone: fromShop.phone || null },
  });
  return {
    email: created.email ?? "",
    phone: created.phone ?? "",
    confirmed: false,
    fromShopify: true,
  };
}

/** A contact is complete once both fields are filled and the merchant has confirmed them. */
export function contactComplete(c: MerchantContact) {
  return c.confirmed && isEmail(c.email) && isPhone(c.phone);
}

// Deliberately permissive: phone numbers differ by country, and rejecting a
// valid number is worse than storing an odd one.
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v: string) => v.replace(/[^\d]/g, "").length >= 7;

export async function saveContact(shop: string, email: string, phone: string) {
  const data = { email: email.trim(), phone: phone.trim(), confirmedAt: new Date() };
  await prisma.merchant.upsert({ where: { shop }, create: { shop, ...data }, update: data });
}
