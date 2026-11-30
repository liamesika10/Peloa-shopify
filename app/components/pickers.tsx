/* Visual choosers for the create screen.
   Every option a merchant can see is shown rather than described: a background
   is its own thumbnail, a ratio is its own shape. Dropdowns are kept only where
   the options have no visual form of their own. */
import type { Copy } from "../lib/i18n";
import {
  BACKGROUNDS, CAMERA_ANGLES, MODELS, SIZES, STYLES,
} from "../lib/config";
import {
  IcAngleBack, IcAngleCloseUp, IcAngleFront, IcAngleThreeQuarter,
  IcCheck, IcRatioPortrait, IcRatioSquare, IcRatioWide,
} from "./icons";

type Ic = ({ size }: { size?: number }) => JSX.Element;

const ANGLE_ICONS: Record<string, Ic> = {
  "front-full": IcAngleFront,
  "three-quarter": IcAngleThreeQuarter,
  back: IcAngleBack,
  "close-up": IcAngleCloseUp,
};

const RATIO_ICONS: Record<string, Ic> = {
  "1:1": IcRatioSquare,
  "4:5": IcRatioPortrait,
  "16:9": IcRatioWide,
};

function Label({ children }: { children: React.ReactNode }) {
  return <span className="pl-f-label">{children}</span>;
}

/** Backgrounds, shown as the photographs they are. */
export function BackgroundPicker({
  value, onChange, copy,
}: { value: string; onChange: (v: string) => void; copy: Copy }) {
  return (
    <div>
      <Label>{copy.fBackground}</Label>
      <div className="pl-swatches">
        {BACKGROUNDS.map((b) => (
          <button
            key={b.id}
            type="button"
            className="pl-swatch"
            aria-pressed={value === b.id}
            title={copy.backgroundLabels[b.id]}
            onClick={() => onChange(b.id)}
          >
            <span className="pl-swatch-img">
              <img src={b.asset} alt="" loading="lazy" />
              {value === b.id && <span className="pl-swatch-check"><IcCheck size={12} /></span>}
            </span>
            <span className="pl-swatch-label">{copy.backgroundLabels[b.id]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Styles. The look of each is carried by its own colour treatment in CSS. */
export function StylePicker({
  value, onChange, copy,
}: { value: string; onChange: (v: string) => void; copy: Copy }) {
  return (
    <div>
      <Label>{copy.fStyle}</Label>
      <div className="pl-styles">
        {STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="pl-style"
            data-style={s.id}
            aria-pressed={value === s.id}
            onClick={() => onChange(s.id)}
          >
            <span className="pl-style-sw">
              {value === s.id && <span className="pl-swatch-check"><IcCheck size={12} /></span>}
            </span>
            <span className="pl-style-label">{copy.styleLabels[s.id]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Camera angles — multi-select, because each one adds its own set of images. */
export function AngleSelector({
  value, onChange, copy,
}: { value: string[]; onChange: (v: string[]) => void; copy: Copy }) {
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);

  return (
    <div>
      <Label>{copy.fAngle}</Label>
      <div className="pl-angles">
        {CAMERA_ANGLES.map((a) => {
          const Icon = ANGLE_ICONS[a.id] ?? IcAngleFront;
          return (
            <button
              key={a.id}
              type="button"
              className="pl-angle"
              aria-pressed={value.includes(a.id)}
              onClick={() => toggle(a.id)}
            >
              <Icon size={22} />
              <span>{copy.angleLabels[a.id]}</span>
            </button>
          );
        })}
      </div>
      <p className="pl-f-hint">{copy.fAngleHelp}</p>
      {value.length === 0 && <p className="pl-f-hint" data-tone="warn">{copy.anglesNeeded}</p>}
    </div>
  );
}

/** Aspect ratio, drawn to shape. */
export function RatioSelector({
  value, onChange, copy,
}: { value: string; onChange: (v: string) => void; copy: Copy }) {
  return (
    <div>
      <Label>{copy.fSize}</Label>
      <div className="pl-ratios">
        {SIZES.map((s) => {
          const Icon = RATIO_ICONS[s.id] ?? IcRatioSquare;
          return (
            <button
              key={s.id}
              type="button"
              className="pl-ratio"
              aria-pressed={value === s.id}
              onClick={() => onChange(s.id)}
            >
              <Icon size={24} />
              <span>{copy.sizeLabels[s.id]}</span>
              <small>{s.id}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Model presets. These have no photograph of their own, so they stay as pills. */
export function ModelSelector({
  value, onChange, copy,
}: { value: string; onChange: (v: string) => void; copy: Copy }) {
  return (
    <div>
      <Label>{copy.fModel}</Label>
      <div className="pl-options">
        {MODELS.map((m) => (
          <button
            key={m.id}
            type="button"
            className="pl-option"
            aria-pressed={value === m.id}
            onClick={() => onChange(m.id)}
          >
            {copy.modelLabels[m.id]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Spells out the arithmetic behind the total, so the number is never a surprise. */
export function GenerationSummary({
  angles, perAngle, total, copy,
}: { angles: number; perAngle: number; total: number; copy: Copy }) {
  return (
    <div className="pl-sum">
      <span className="pl-sum-part"><b>{angles}</b> {copy.sumAngles(angles)}</span>
      <span className="pl-sum-x">×</span>
      <span className="pl-sum-part"><b>{perAngle}</b> {copy.sumEach(perAngle)}</span>
      <span className="pl-sum-eq">=</span>
      <span className="pl-sum-total"><b>{total}</b> {copy.sumImages(total)}</span>
    </div>
  );
}

/** On a phone the generate action follows the merchant down the page. */
export function StickyActionBar({
  total, disabled, submitting, onGenerate, copy,
}: {
  total: number;
  disabled: boolean;
  submitting: boolean;
  onGenerate: () => void;
  copy: Copy;
}) {
  return (
    <div className="pl-sticky">
      <div className="pl-sticky-meta">
        <strong>{total}</strong>
        <span>{copy.sumImages(total)}</span>
      </div>
      <button
        type="button"
        className="pl-btn pl-btn-v"
        disabled={disabled}
        onClick={onGenerate}
      >
        {submitting ? copy.generating : copy.generateN(total)}
      </button>
    </div>
  );
}
