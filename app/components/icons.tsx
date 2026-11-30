/* Inline icon set. Stroke-based, 1.6px, sized by the `size` prop so icons
   stay crisp at any density without pulling in an icon package. */
type P = { size?: number };
const base = (size = 16) => ({
  width: size,
  height: size,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export const IcSearch = ({ size }: P) => (
  <svg {...base(size)}><circle cx="9" cy="9" r="5.4" /><path d="M13.2 13.2 17 17" /></svg>
);
export const IcLayers = ({ size }: P) => (
  <svg {...base(size)}><path d="M10 2.6 2.8 6.4 10 10.2l7.2-3.8L10 2.6Z" /><path d="M2.8 10.4 10 14.2l7.2-3.8" /><path d="M2.8 14.2 10 18l7.2-3.8" /></svg>
);
export const IcPlus = ({ size }: P) => (
  <svg {...base(size)}><path d="M10 4.4v11.2M4.4 10h11.2" /></svg>
);
export const IcChevronDown = ({ size }: P) => (
  <svg {...base(size)}><path d="m5.5 8 4.5 4.4L14.5 8" /></svg>
);
export const IcExternal = ({ size }: P) => (
  <svg {...base(size)}><path d="M11 3.4h5.6V9" /><path d="M16.6 3.4 9 11" /><path d="M15.2 11.8v3.6a1.2 1.2 0 0 1-1.2 1.2H4.6a1.2 1.2 0 0 1-1.2-1.2V6a1.2 1.2 0 0 1 1.2-1.2h3.6" /></svg>
);
export const IcCamera = ({ size }: P) => (
  <svg {...base(size)}><path d="M3 7.4A1.4 1.4 0 0 1 4.4 6h1.9l1-1.8h5.4l1 1.8h1.9A1.4 1.4 0 0 1 17 7.4v7.2a1.4 1.4 0 0 1-1.4 1.4H4.4A1.4 1.4 0 0 1 3 14.6V7.4Z" /><circle cx="10" cy="10.8" r="2.8" /></svg>
);
export const IcBook = ({ size }: P) => (
  <svg {...base(size)}><path d="M10 5.6 3.2 8.2 10 10.8l6.8-2.6L10 5.6Z" /><path d="M3.2 11.6 10 14.2l6.8-2.6" /></svg>
);
export const IcMegaphone = ({ size }: P) => (
  <svg {...base(size)}><path d="M3.4 8.4v3.2a1.2 1.2 0 0 0 1.2 1.2h1.6L13 16.4V3.6L6.2 7.2H4.6a1.2 1.2 0 0 0-1.2 1.2Z" /><path d="M15.6 7.6a3.4 3.4 0 0 1 0 4.8" /></svg>
);
export const IcSparkle = ({ size }: P) => (
  <svg {...base(size)}><path d="M10 3.2 11.5 7l3.8 1.5-3.8 1.5L10 13.8 8.5 10 4.7 8.5 8.5 7 10 3.2Z" /><path d="M15.4 13.2l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6.6-1.5Z" /></svg>
);
export const IcBox = ({ size }: P) => (
  <svg {...base(size)}><path d="M17 6.8 10 3.4 3 6.8v6.4L10 16.6l7-3.4V6.8Z" /><path d="M3 6.8 10 10.2l7-3.4M10 10.2v6.4" /></svg>
);
export const IcTag = ({ size }: P) => (
  <svg {...base(size)}><path d="M3.4 9.6V4.2a.8.8 0 0 1 .8-.8h5.4l7 7-6.2 6.2-7-6.2Z" /><circle cx="6.6" cy="6.6" r="1" /></svg>
);
export const IcImage = ({ size }: P) => (
  <svg {...base(size)}><rect x="3" y="4.4" width="14" height="11.2" rx="1.6" /><circle cx="7.4" cy="8.4" r="1.3" /><path d="m3.6 14 3.8-3.6 3.2 3 2.4-2.2 3.4 3.2" /></svg>
);
export const IcActivity = ({ size }: P) => (
  <svg {...base(size)}><path d="M2.8 10h3l2-5 4 10 2-5h3.4" /></svg>
);
export const IcGrid = ({ size }: P) => (
  <svg {...base(size)}><rect x="3.2" y="3.2" width="5.8" height="5.8" rx="1.4" /><rect x="11" y="3.2" width="5.8" height="5.8" rx="1.4" /><rect x="3.2" y="11" width="5.8" height="5.8" rx="1.4" /><rect x="11" y="11" width="5.8" height="5.8" rx="1.4" /></svg>
);
export const IcList = ({ size }: P) => (
  <svg {...base(size)}><path d="M7 5.4h10M7 10h10M7 14.6h10" /><circle cx="3.6" cy="5.4" r=".9" fill="currentColor" stroke="none" /><circle cx="3.6" cy="10" r=".9" fill="currentColor" stroke="none" /><circle cx="3.6" cy="14.6" r=".9" fill="currentColor" stroke="none" /></svg>
);
export const IcDots = ({ size }: P) => (
  <svg {...base(size)}><circle cx="5" cy="10" r="1.1" fill="currentColor" stroke="none" /><circle cx="10" cy="10" r="1.1" fill="currentColor" stroke="none" /><circle cx="15" cy="10" r="1.1" fill="currentColor" stroke="none" /></svg>
);
export const IcCheck = ({ size }: P) => (
  <svg {...base(size)} strokeWidth={2.2}><path d="m4.6 10.4 3.4 3.3 7.4-7.4" /></svg>
);
export const IcHeart = ({ size }: P) => (
  <svg {...base(size)}><path d="M10 16.2S3.4 12.3 3.4 7.9A3.4 3.4 0 0 1 10 6.4a3.4 3.4 0 0 1 6.6 1.5c0 4.4-6.6 8.3-6.6 8.3Z" /></svg>
);
export const IcExpand = ({ size }: P) => (
  <svg {...base(size)}><path d="M12.2 3.6h4.2v4.2M7.8 16.4H3.6v-4.2" /><path d="M16.4 3.6 11.4 8.6M3.6 16.4l5-5" /></svg>
);
export const IcDownload = ({ size }: P) => (
  <svg {...base(size)}><path d="M10 3.4v8.4" /><path d="m6.6 8.6 3.4 3.4 3.4-3.4" /><path d="M3.8 14.2v1.4a1.2 1.2 0 0 0 1.2 1.2h10a1.2 1.2 0 0 0 1.2-1.2v-1.4" /></svg>
);
export const IcRefresh = ({ size }: P) => (
  <svg {...base(size)}><path d="M16.3 8.4A6.4 6.4 0 0 0 5.2 5.8L3.4 7.6" /><path d="M3.7 11.6a6.4 6.4 0 0 0 11.1 2.6l1.8-1.8" /><path d="M3.4 4.2v3.4h3.4M16.6 15.8v-3.4h-3.4" /></svg>
);
export const IcArrowBack = ({ size }: P) => (
  <svg {...base(size)}><path d="M16 10H4.4" /><path d="m9 4.6-4.6 5.4L9 15.4" /></svg>
);
export const IcArrowNext = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 10h11.6" /><path d="m11 4.6 4.6 5.4L11 15.4" /></svg>
);
export const IcSwap = ({ size }: P) => (
  <svg {...base(size)}><path d="M4 7.2h11l-2.6-2.6M16 12.8H5l2.6 2.6" /></svg>
);
export const IcShopify = ({ size }: P) => (
  <svg {...base(size)}><path d="M5.6 5.6 4 16.4l6 1.2 6-1.2-1.6-10.8-4.4-1.2-4.4 1.2Z" /><path d="M8 7.6V6.2a2 2 0 0 1 4 0v1.4" /></svg>
);

/* --- camera angles --------------------------------------------------------
   Each is a frame with a figure posed inside it, so the choice reads at a
   glance without the merchant having to parse the label. */
export const IcAngleFront = ({ size }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="2.6" width="14" height="14.8" rx="2" />
    <circle cx="10" cy="7.4" r="1.9" />
    <path d="M6.6 15.2c0-2.3 1.5-3.6 3.4-3.6s3.4 1.3 3.4 3.6" />
  </svg>
);
export const IcAngleThreeQuarter = ({ size }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="2.6" width="14" height="14.8" rx="2" />
    <circle cx="11.2" cy="7.4" r="1.9" />
    <path d="M7.2 15.2c.3-2.2 1.9-3.6 3.9-3.6 1.4 0 2.4.5 3 1.3" />
  </svg>
);
export const IcAngleBack = ({ size }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="2.6" width="14" height="14.8" rx="2" />
    <circle cx="10" cy="7.4" r="1.9" />
    <path d="M6.6 15.2c0-2.3 1.5-3.6 3.4-3.6s3.4 1.3 3.4 3.6" />
    <path d="M10 11.8v3.4" />
  </svg>
);
export const IcAngleCloseUp = ({ size }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="2.6" width="14" height="14.8" rx="2" />
    <circle cx="10" cy="8.6" r="3.4" />
    <path d="M5.2 17.4c.8-2.1 2.6-3.3 4.8-3.3s4 1.2 4.8 3.3" />
  </svg>
);

/* --- aspect ratios --------------------------------------------------------
   Drawn to their real proportions, so the shape itself is the label. */
export const IcRatioSquare = ({ size }: P) => (
  <svg {...base(size)}><rect x="4" y="4" width="12" height="12" rx="1.8" /></svg>
);
export const IcRatioPortrait = ({ size }: P) => (
  <svg {...base(size)}><rect x="5.6" y="2.8" width="8.8" height="14.4" rx="1.8" /></svg>
);
export const IcRatioWide = ({ size }: P) => (
  <svg {...base(size)}><rect x="2.4" y="5.8" width="15.2" height="8.4" rx="1.8" /></svg>
);
