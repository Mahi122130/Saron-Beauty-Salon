const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  className: "shrink-0",
} as const;

export const PhoneIcon = () => (
  <svg {...base}>
    <path d="M5 4h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.500 1.500A15.500 15.500 0 0 1 3.500 5.500 1.500 1.500 0 0 1 5 4Z" />
  </svg>
);

export const ChatIcon = () => (
  <svg {...base}>
    <path d="M4 20l1.300-4A8 8 0 1 1 8.500 19L4 20Z" />
    <path d="M9 11h6M9 14h4" />
  </svg>
);

export const PinIcon = () => (
  <svg {...base}>
    <path d="M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21Z" />
    <circle cx="12" cy="9.500" r="2.500" />
  </svg>
);

export const MenuIcon = () => (
  <svg {...base} width={26} height={26}>
    <path d="M4 8.500h16M4 15.500h16" />
  </svg>
);

export const CloseIcon = () => (
  <svg {...base} width={26} height={26}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const ChevronIcon = () => (
  <svg {...base} width={16} height={16}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const ScissorsIcon = () => (
  <svg {...base} width={26} height={26}>
    <circle cx="6" cy="6.500" r="2.800" />
    <circle cx="6" cy="17.500" r="2.800" />
    <path d="M8.300 8.200 20 17.500M8.300 15.800 20 6.500" />
  </svg>
);

export const EyeIcon = () => (
  <svg {...base} width={22} height={22}>
    <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const EyeOffIcon = () => (
  <svg {...base} width={22} height={22}>
    <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z" />
    <path d="M4.500 4.500l15 15" />
  </svg>
);

export const TagIcon = () => (
  <svg {...base}>
    <path d="M4 4.500h7.500L20 13l-7 7-9-8.500Z" />
    <circle cx="8.500" cy="8.500" r="1.200" />
  </svg>
);

export const ArrowIcon = () => (
  <svg {...base}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const ClockIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="8.500" />
    <path d="M12 7.500V12l3 2" />
  </svg>
);
