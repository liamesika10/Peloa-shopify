// Single source of truth for the image flows.
// Values marked TODO are pending owner decisions; the UI reads them, so changing
// them here updates every screen at once.

// Packs the merchant BUYS. One credit = one delivered image.
// Priced in USD because Shopify bills apps in USD and converts at charge time;
// the shekel is not one of the currencies it prices apps in.
// `id` must match a key in the billing config in shopify.server.ts.
export const PACKS = [
  { id: "pack-20", images: 20, usd: 69, tag: "starter" },
  { id: "pack-50", images: 50, usd: 149, tag: null },
  { id: "pack-100", images: 100, usd: 279, tag: "popular" },
  { id: "pack-200", images: 200, usd: 499, tag: null },
  { id: "pack-500", images: 500, usd: 999, tag: "pro" },
] as const;
export type PackId = (typeof PACKS)[number]["id"];

export const packById = (id: string) => PACKS.find((p) => p.id === id);
export const perImageUsd = (p: (typeof PACKS)[number]) => p.usd / p.images;

// How many images one generation job produces. Not the same thing as a pack:
// a merchant buys 100 credits, then spends a few of them per product.
export const DEFAULT_JOB_COUNT = 1;

// NOTE: this module is imported by browser components, so it must never read
// process.env at module scope — that throws in the browser and stops the whole
// app from hydrating. Server-only values live in *.server.ts.

/** What kind of shoot to produce. Drives the prompt the worker builds. */
// Display text for every option below lives in the i18n dictionaries, keyed by
// id, so the whole screen follows the merchant's admin language.
export const SHOOT_TYPES = [
  { id: "product", thumb: "/shoots/product.jpg", needsModel: false },
  { id: "model", thumb: "/shoots/model.jpg", needsModel: true },
  { id: "lookbook", thumb: "/shoots/lookbook.jpg", needsModel: true },
  { id: "lifestyle", thumb: "/shoots/lifestyle.jpg", needsModel: true },
] as const;
export type ShootTypeId = (typeof SHOOT_TYPES)[number]["id"];
export const DEFAULT_SHOOT_TYPE: ShootTypeId = "product";

/** Background plates shipped with the app. `asset` is served from /public. */
export const BACKGROUNDS = [
  { id: "soft-white", asset: "/backgrounds/soft-white.jpg" },
  { id: "warm-light", asset: "/backgrounds/warm-light.jpg" },
  { id: "arch-studio", asset: "/backgrounds/arch-studio.jpg" },
  { id: "blush-poppy", asset: "/backgrounds/blush-poppy.jpg" },
  { id: "sky-arches", asset: "/backgrounds/sky-arches.jpg" },
] as const;
export const DEFAULT_BACKGROUND = "soft-white";

/** Model presets. "none" keeps the product on its own. */
export const MODELS = [
  { id: "none" }, { id: "female-20-30" }, { id: "female-30-45" },
  { id: "male-20-30" }, { id: "male-30-45" },
  { id: "child-2-4" }, { id: "child-5-9" },
] as const;
export const DEFAULT_MODEL = "none";

export const STYLES = [
  { id: "clean" }, { id: "editorial" }, { id: "warm" }, { id: "bold" },
] as const;
export const DEFAULT_STYLE = "clean";

export const CAMERA_ANGLES = [
  { id: "front-full" }, { id: "three-quarter" }, { id: "back" }, { id: "close-up" },
] as const;
// Angles are multi-select: the job stores them comma-separated in Job.angle,
// and the total image count is (number of angles) x (images per angle).
export const DEFAULT_ANGLES = ["front-full"];
export const IMAGES_PER_ANGLE_PRESETS = [1, 2, 4] as const;
export const MIN_PER_ANGLE = 1;
export const MAX_PER_ANGLE = 8;
export const MAX_TOTAL_IMAGES = 32;

export const SIZES = [
  { id: "1:1", isDefault: true }, { id: "4:5" }, { id: "16:9" },
] as const;
export const DEFAULT_SIZE = "1:1";

// TODO: match the maximum media resolution Shopify accepts, so outputs are
// never downscaled or rejected on upload.
export const MAX_OUTPUT_PX: number | null = null;

export const MAX_PROMPT_CHARS = 280;

export const backgroundAsset = (id: string) =>
  BACKGROUNDS.find((b) => b.id === id)?.asset ?? BACKGROUNDS[0].asset;


// A shopper try-on costs us about a quarter of a generated product image
// (1 FASHN credit vs 4), so one of the merchant's credits covers four try-ons.
export const TRYONS_PER_CREDIT = 4;

// Soft ceiling per shopper per day, enforced server-side against the browser id
// the storefront sends. Stops one visitor draining a merchant's balance.
export const TRYONS_PER_SHOPPER_PER_DAY = 10;

// Largest shopper photo we accept, before base64 encoding.
export const MAX_SHOPPER_PHOTO_BYTES = 8 * 1024 * 1024;
