import type { ReactNode } from "react";

/* The few drawings of the buttons, all with the same pen. */
const Line = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/** The mark: the star of the tree. */
export const Spark = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .8c.7 6.6 3.3 10.3 10 11.2-6.7.9-9.3 4.6-10 11.2-.7-6.6-3.3-10.3-10-11.2C8.7 11.1 11.3 7.4 12 .8Z" />
  </svg>
);

export const Globe = () => (
  <Line size={26}>
    <circle cx="12" cy="10.2" r="7.8" />
    <path d="M6.8 16.2 5.7 20c-.2.6.2 1.2.9 1.2h10.8c.7 0 1.1-.6.9-1.2l-1.1-3.8" />
    <path d="m12 5.4 3.9 7.6H8.1L12 5.4Z" fill="currentColor" stroke="none" />
    <path d="M7.7 8.3h.01M16.6 8.9h.01" strokeWidth="1.9" />
  </Line>
);
export const Close = () => (
  <Line>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </Line>
);
export const Back = () => (
  <Line>
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </Line>
);
export const Arrow = () => (
  <Line>
    <path d="M5 12h13.5M13 6.5l5.5 5.5-5.5 5.5" />
  </Line>
);
export const Brush = () => (
  <Line>
    <path d="M19.8 4.2c-1.3-1.3-3-.6-4.3.7l-6.2 6.7 3.1 3.1 6.7-6.2c1.3-1.3 2-3 .7-4.3Z" />
    <path d="M9 12.2c-2.4-.4-4.3 1.2-4.3 3.5 0 1.9-1 2.9-2.1 3.2 2.9 1.9 8.9 1.4 9.4-3.3" />
  </Line>
);
export const Present = () => (
  <Line>
    <path d="M4.5 11.5h15v7.2c0 .9-.7 1.6-1.6 1.6H6.1c-.9 0-1.6-.7-1.6-1.6v-7.2ZM3.3 7.8h17.4v3.7H3.3zM12 7.8v12.5" />
    <path d="M12 7.6C10.9 4.7 9.2 3.4 7.7 3.9c-1.9.7-1.5 3.7 1.5 3.7H12Zm0 0c1.1-2.9 2.8-4.2 4.3-3.7 1.9.7 1.5 3.7-1.5 3.7H12Z" />
  </Line>
);
export const Share = () => (
  <Line>
    <path d="M12 14.5V3.8M8 7.4l4-3.9 4 3.9" />
    <path d="M7.2 10.8H6c-.9 0-1.6.7-1.6 1.6v6.3c0 .9.7 1.6 1.6 1.6h12c.9 0 1.6-.7 1.6-1.6v-6.3c0-.9-.7-1.6-1.6-1.6h-1.2" />
  </Line>
);
export const Save = () => (
  <Line>
    <path d="M12 4v11M7.8 11.2 12 15.3l4.2-4.1M4.8 19.8h14.4" />
  </Line>
);
export const LinkedIn = () => (
  <Line>
    <rect x="3.4" y="3.4" width="17.2" height="17.2" rx="4.8" />
    <path d="M8 10.9v5.3M11.7 16.2v-5.3M11.7 13.3c0-1.5 1-2.5 2.3-2.5s2.2 1 2.2 2.5v2.9" />
    <path d="M8 7.9v.01" strokeWidth="2.3" />
  </Line>
);
export const Instagram = () => (
  <Line>
    <rect x="3.4" y="3.4" width="17.2" height="17.2" rx="5.2" />
    <circle cx="12" cy="12" r="4" />
    <path d="M16.6 7.4v.01" strokeWidth="2.3" />
  </Line>
);
export const GitHub = () => (
  <Line>
    <path
      transform="translate(1.9 1.9) scale(0.85)"
      strokeWidth="1.88"
      d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"
    />
  </Line>
);
/** A picture, as everywhere. */
export const Picture = ({ size = 24 }: { size?: number }) => (
  <Line size={size}>
    <rect x="3.6" y="4.6" width="16.8" height="14.8" rx="3.4" />
    <circle cx="8.7" cy="9.6" r="1.6" />
    <path d="m4.2 17.4 4.4-4a1.6 1.6 0 0 1 2.1 0l2.3 2.1 2.2-2a1.6 1.6 0 0 1 2.1 0l3 2.7" />
  </Line>
);
export const Camera = () => (
  <Line>
    <path d="M4.2 8.4h2.9l1.4-2.3h7l1.4 2.3h2.9a1.4 1.4 0 0 1 1.4 1.4v7.6a1.4 1.4 0 0 1-1.4 1.4H4.2a1.4 1.4 0 0 1-1.4-1.4V9.8a1.4 1.4 0 0 1 1.4-1.4Z" />
    <circle cx="12" cy="13.2" r="3.3" />
  </Line>
);
export const Link = () => (
  <Line>
    <path d="M10.2 13.8a3.8 3.8 0 0 0 5.4 0l3-3a3.8 3.8 0 0 0-5.4-5.4l-1 1" />
    <path d="M13.8 10.2a3.8 3.8 0 0 0-5.4 0l-3 3a3.8 3.8 0 0 0 5.4 5.4l1-1" />
  </Line>
);
export const Key = () => (
  <Line>
    <circle cx="8.2" cy="15.8" r="4.2" />
    <path d="m11.2 12.8 8.3-8.3M16.5 7.5l2.6 2.6M14 10l1.8 1.8" />
  </Line>
);
export const Dice = () => (
  <Line>
    <rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4.2" />
    <path d="M8.7 8.7h.01M15.3 8.7h.01M12 12h.01M8.7 15.3h.01M15.3 15.3h.01" strokeWidth="2.4" />
  </Line>
);
export const Check = ({ size = 24 }: { size?: number }) => (
  <Line size={size}>
    <path d="m5.5 12.5 4.2 4.2 8.8-9.4" />
  </Line>
);
export const Bin = () => (
  <Line size={20}>
    <path d="M5 7h14M9.5 7V5.2c0-.6.4-1 1-1h3c.6 0 1 .4 1 1V7M7 7l.8 11.3c.1.8.7 1.5 1.6 1.5h5.2c.9 0 1.5-.7 1.6-1.5L17 7" />
  </Line>
);
/** Two notes, as in any songbook: the music. */
export const Note = ({ size = 24 }: { size?: number }) => (
  <Line size={size}>
    <path d="M9.2 17.5V6.6l9.6-2.2v10.8M9.2 9.9l9.6-2.2" strokeWidth="1.9" />
    <ellipse cx="6.6" cy="17.7" rx="2.7" ry="2.25" transform="rotate(-14 6.6 17.7)" fill="currentColor" stroke="none" />
    <ellipse cx="16.2" cy="15.5" rx="2.7" ry="2.25" transform="rotate(-14 16.2 15.5)" fill="currentColor" stroke="none" />
  </Line>
);
/** Bars that move while the music plays. */
export const Bars = () => (
  <span className="bars" aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
  </span>
);
export const Mute = () => (
  <Line>
    <path d="M4.2 9.8v4.4c0 .5.4.9.9.9h2.7l4 3.4c.4.3.9 0 .9-.5V6c0-.5-.5-.8-.9-.5l-4 3.4H5.1c-.5 0-.9.4-.9.9Z" />
    <path d="m16.2 9.7 4.6 4.6M20.8 9.7l-4.6 4.6" />
  </Line>
);
export const MusicBox = () => (
  <Line>
    <rect x="3.8" y="9.5" width="16.4" height="10.2" rx="2.2" />
    <path d="M20.2 13.5h1.6M7 13h10M7 16.2h6M8.5 9.5C8.5 6 10 4 12 4s3.5 2 3.5 5.5" />
  </Line>
);
export const WhatsApp = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 3a8.9 8.9 0 0 0-7.7 13.4L3 21l4.7-1.2A8.9 8.9 0 1 0 12 3Zm0 1.6a7.3 7.3 0 1 1-3.9 13.5l-.3-.2-2.5.7.7-2.5-.2-.3A7.3 7.3 0 0 1 12 4.6Zm-3 3.5c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.1 0 1.3.9 2.5 1.1 2.6.1.2 1.8 2.8 4.4 3.8 2.2.9 2.6.7 3.1.6.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2-1.3-.8-.7-1.3-1.5-1.4-1.8-.2-.2 0-.4.1-.5l.4-.4.2-.4v-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4H9Z" />
  </svg>
);
export const Lock = () => (
  <Line size={19}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2.8" />
    <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
  </Line>
);
export const Bells = () => (
  <Line>
    <path d="M12 3.6v1.8M6.2 16.2c1.3-1.6 1.5-3.3 1.6-5.2.1-3.3 1.8-5.6 4.2-5.6s4.1 2.3 4.2 5.6c.1 1.9.3 3.6 1.6 5.2.4.5.1 1.2-.6 1.2H6.8c-.7 0-1-.7-.6-1.2Z" />
    <path d="M10 20c.5.7 1.2 1 2 1s1.5-.3 2-1" />
  </Line>
);
