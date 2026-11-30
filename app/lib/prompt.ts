// Turns the merchant's short choices into the full instruction sent to the engine.
// Kept pure and separate so the wording can be tuned without touching the worker.

const SHOOT: Record<string, string> = {
  product: "clean studio packshot of the product on its own, no person in frame",
  model: "the product worn by a single model, full product clearly visible",
  lookbook: "editorial lookbook frame, model posed, styled set",
  lifestyle: "lifestyle scene, model using the product in a natural everyday setting",
};

const STYLE: Record<string, string> = {
  clean: "clean and minimal, soft even lighting, uncluttered composition",
  editorial: "editorial fashion photography, directional light, confident styling",
  warm: "warm domestic atmosphere, golden natural light, lived-in textures",
  bold: "bold saturated colour, graphic composition, high contrast",
};

const ANGLE: Record<string, string> = {
  "front-full": "front view, full length",
  "three-quarter": "three-quarter view",
  back: "back view",
  "close-up": "close-up detail of the product",
};

const MODEL: Record<string, string> = {
  none: "",
  "female-20-30": "female model, approximately 20-30 years old",
  "female-30-45": "female model, approximately 30-45 years old",
  "male-20-30": "male model, approximately 20-30 years old",
  "male-30-45": "male model, approximately 30-45 years old",
  "child-2-4": "child model, approximately 2-4 years old",
  "child-5-9": "child model, approximately 5-9 years old",
};

export function buildPrompt(input: {
  shootType: string;
  style: string;
  angle: string;  // a single angle id; a job cycles through its chosen angles
  model: string;
  notes: string;
  productTitle: string;
}) {
  const parts = [
    SHOOT[input.shootType] ?? SHOOT.product,
    MODEL[input.model] ?? "",
    ANGLE[input.angle] ?? "",
    STYLE[input.style] ?? "",
    `the product is: ${input.productTitle}`,
    input.notes.trim(),
    // Guardrails that keep the product itself faithful to the source photo.
    "keep the product's shape, colour, pattern and proportions exactly as in the source image",
    "photorealistic, high detail, commercial e-commerce quality",
  ];
  return parts.filter(Boolean).join(". ");
}
