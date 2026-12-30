import { cn } from "@/lib/cn";

export interface IconProps {
  className?: string;
}

function base(path: React.ReactNode) {
  return function Icon({ className }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={cn("h-5 w-5 shrink-0", className)}
      >
        {path}
      </svg>
    );
  };
}

export const IconDashboard = base(
  <>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </>,
);

export const IconUsers = base(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
    <path d="M16 5.2a3.5 3.5 0 0 1 0 5.9M17.8 14.9c2 .7 3.2 2.4 3.2 5.1" />
  </>,
);

export const IconUser = base(
  <>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
  </>,
);

export const IconFolder = base(
  <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8A2 2 0 0 1 21 9.5v8A2 2 0 0 1 19 19.5H5A2 2 0 0 1 3 17.5v-10Z" />,
);

export const IconFile = base(
  <>
    <path d="M6 2.5h8L19 7.5v14H6v-19Z" />
    <path d="M14 2.5v5h5" />
  </>,
);

export const IconShield = base(
  <>
    <path d="M12 3l7 2.5V11c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V5.5L12 3Z" />
    <path d="m9 11.5 2 2 4-4.5" />
  </>,
);

export const IconSearch = base(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20.5 20.5-4.6-4.6" />
  </>,
);

export const IconPlus = base(<path d="M12 5v14M5 12h14" />);

export const IconX = base(<path d="m6 6 12 12M18 6 6 18" />);

export const IconMenu = base(<path d="M4 7h16M4 12h16M4 17h16" />);

export const IconLogout = base(
  <>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M10 8l-4 4 4 4M6 12h11" />
  </>,
);

export const IconDownload = base(
  <>
    <path d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5" />
    <path d="M4 19.5h16" />
  </>,
);

export const IconUpload = base(
  <>
    <path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5" />
    <path d="M4 19.5h16" />
  </>,
);

export const IconTrash = base(
  <>
    <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />
    <path d="M10 11v5M14 11v5" />
  </>,
);

export const IconArrowLeft = base(<path d="M20 12H5m0 0 6-6m-6 6 6 6" />);

export const IconArrowRight = base(<path d="M4 12h15m0 0-6-6m6 6-6 6" />);

export const IconCheck = base(<path d="m4.5 12.5 5 5 10-11" />);

export const IconAlert = base(
  <>
    <path d="M12 4 2.8 20h18.4L12 4Z" />
    <path d="M12 10v4.5" />
    <circle cx="12" cy="17.2" r="0.4" fill="currentColor" />
  </>,
);

export const IconEye = base(
  <>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);

export const IconEyeOff = base(
  <>
    <path d="M4 4l16 16" />
    <path d="M9.9 6.2A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17.6 17.6 0 0 1-3.3 3.7M6.6 8A16.9 16.9 0 0 0 2.5 12S6 18 12 18c1.2 0 2.3-.3 3.3-.7" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  </>,
);

export const IconLock = base(
  <>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </>,
);

export const IconChevronDown = base(<path d="m6 9.5 6 6 6-6" />);

export const IconHistory = base(
  <>
    <path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3" />
    <path d="M4.5 17.5v-5h5" />
    <path d="M12 8v4.5l3 2" />
  </>,
);

export const IconMail = base(
  <>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="m3.5 7 8.5 6 8.5-6" />
  </>,
);

export const IconBell = base(
  <>
    <path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16.5Z" />
    <path d="M10 21a2.2 2.2 0 0 0 4 0" />
  </>,
);
