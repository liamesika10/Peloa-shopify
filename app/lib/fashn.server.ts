// Server-only client for FASHN's product-to-model endpoint.
// Failed predictions are not billed by FASHN, so we only count and charge successful outputs.
const API_BASE = "https://api.fashn.ai/v1";
const POLL_EVERY_MS = 3_000;
const TIMEOUT_MS = 180_000;

// Credits per output at 2K/quality = 4 (see FASHN pricing). Face reference adds 3 credits.
// Try-on v1.6 is a flat 1 credit per image, which is why a shopper try-on costs us
// about a quarter of what a product-to-model image costs.
export const FASHN_CREDITS_PER_OUTPUT = { standard: 4, withFace: 7, tryOn: 1 } as const;

type Prediction = {
  id: string;
  status: "starting" | "in_queue" | "processing" | "completed" | "failed";
  output?: string[];
  error?: { message?: string } | string | null;
};

export type TryOnInput = {
  /** The garment or product, usually the product's featured image. */
  productUrl: string;
  /** The shopper's own photo. */
  personUrl: string;
};

export type ProductToModelInput = {
  garmentUrl: string;
  backgroundUrl: string;
  prompt: string;
  aspectRatio: string;
  faceReferenceUrl?: string;
  seed: number;
};

function apiKey() {
  const key = process.env.FASHN_API_KEY;
  if (!key) throw new Error("FASHN_API_KEY is not set");
  return key;
}

async function submit(body: unknown): Promise<string> {
  const response = await fetch(`${API_BASE}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey()}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string; error?: string };
  if (!response.ok || !data.id) throw new Error(data.message ?? data.error ?? `FASHN submit failed (${response.status})`);
  return data.id;
}

async function poll(id: string): Promise<Prediction> {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, POLL_EVERY_MS));
    const response = await fetch(`${API_BASE}/status/${id}`, {
      headers: { Authorization: `Bearer ${apiKey()}` },
      signal: AbortSignal.timeout(15_000),
    });
    const status = (await response.json()) as Prediction;
    if (!response.ok) throw new Error(`FASHN status failed (${response.status})`);
    if (status.status === "completed") return status;
    if (status.status === "failed") {
      const message = typeof status.error === "string" ? status.error : status.error?.message;
      throw new Error(message ?? "FASHN generation failed");
    }
  }
  throw new Error("FASHN generation timed out");
}

/** Returns the URL of one generated JPEG. Download it promptly: FASHN output links expire. */
export async function generateProductToModel(input: ProductToModelInput): Promise<string> {
  const id = await submit({
    model_name: "product-to-model",
    inputs: {
      product_image: input.garmentUrl,
      background_reference: input.backgroundUrl,
      ...(input.faceReferenceUrl
        ? { face_reference: input.faceReferenceUrl, face_reference_mode: "match_base" }
        : {}),
      prompt: input.prompt,
      aspect_ratio: input.aspectRatio,
      resolution: "2k",
      generation_mode: "quality",
      seed: input.seed,
      num_images: 1,
      output_format: "jpeg",
      return_base64: false,
    },
  });
  const done = await poll(id);
  const url = done.output?.[0];
  if (!url) throw new Error("FASHN completed without an output");
  return url;
}


/**
 * Shopper-facing try-on. Uses tryon-v1.6: the fast, lightweight model meant for
 * real-time storefront use, at a flat 1 credit per successful image.
 * Returns the URL of one generated JPEG; download it promptly, the link expires.
 */
export async function generateTryOn(input: TryOnInput): Promise<string> {
  const id = await submit({
    model_name: "tryon-v1.6",
    inputs: {
      model_image: input.personUrl,
      garment_image: input.productUrl,
      output_format: "jpeg",
      return_base64: false,
    },
  });
  const done = await poll(id);
  const url = done.output?.[0];
  if (!url) throw new Error("FASHN returned no try-on image");
  return url;
}
