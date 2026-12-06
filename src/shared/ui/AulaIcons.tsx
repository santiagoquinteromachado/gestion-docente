import type { SVGProps } from 'react';

export type AulaIconName =
  | 'school'
  | 'home'
  | 'layers'
  | 'person'
  | 'panel_close'
  | 'panel_open'
  | 'cloud_done'
  | 'cloud_upload'
  | 'arrow_back'
  | 'search'
  | 'edit_note'
  | 'mic'
  | 'mic_off'
  | 'check_circle'
  | 'check'
  | 'close'
  | 'logout'
  | 'groups'
  | 'verified'
  | 'add'
  | 'eye'
  | 'eye_off';

type AulaIconProps = SVGProps<SVGSVGElement> & {
  name: AulaIconName;
  filled?: boolean;
};

export function AulaIcon({
  name,
  filled = false,
  className = 'w-5 h-5',
  ...props
}: AulaIconProps) {
  const commonProps: SVGProps<SVGSVGElement> = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className,
    ...props,
  };

  switch (name) {
    case 'school':
      return (
        <svg {...commonProps}>
          <path d="M12 3 2 8.5 12 14l10-5.5L12 3Z" />
          <path d="M6 11v5.2c0 1.4 2.7 2.8 6 2.8s6-1.4 6-2.8V11" />
          <path d="M22 9v6" />
        </svg>
      );

    case 'home':
      return (
        <svg
          {...commonProps}
          fill={filled ? 'currentColor' : 'none'}
          stroke={filled ? 'currentColor' : 'currentColor'}
        >
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" />
        </svg>
      );

    case 'layers':
      return (
        <svg {...commonProps}>
          <path
            d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"
            fill={filled ? 'currentColor' : 'none'}
          />
          <path d="m3 12 9 4.5 9-4.5" />
          <path d="m3 16.5 9 4.5 9-4.5" />
        </svg>
      );

    case 'person':
      return (
        <svg {...commonProps} fill={filled ? 'currentColor' : 'none'}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
        </svg>
      );

    case 'panel_close':
      return (
        <svg {...commonProps}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
          <path d="m16 9-3 3 3 3" />
        </svg>
      );

    case 'panel_open':
      return (
        <svg {...commonProps}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16" />
          <path d="m13 9 3 3-3 3" />
        </svg>
      );

    case 'cloud_done':
      return (
        <svg {...commonProps}>
          <path d="M6.5 19h10.7a4.3 4.3 0 0 0 .8-8.5A5.5 5.5 0 0 0 7.4 9 4 4 0 0 0 6.5 19Z" />
          <path d="m9.5 13.8 1.8 1.8 3.6-3.8" />
        </svg>
      );

    case 'cloud_upload':
      return (
        <svg {...commonProps}>
          <path d="M6.5 19h10.7a4.3 4.3 0 0 0 .8-8.5A5.5 5.5 0 0 0 7.4 9 4 4 0 0 0 6.5 19Z" />
          <path d="M12 16v-5" />
          <path d="m9.5 13 2.5-2.5L14.5 13" />
        </svg>
      );

    case 'arrow_back':
      return (
        <svg {...commonProps}>
          <path d="M19 12H5" />
          <path d="m11 18-6-6 6-6" />
        </svg>
      );

    case 'search':
      return (
        <svg {...commonProps}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );

    case 'edit_note':
      return (
        <svg {...commonProps}>
          <path d="M4 7h10" />
          <path d="M4 12h7" />
          <path d="M4 17h6" />
          <path d="M14.5 16.5 19.8 11.2a1.4 1.4 0 1 1 2 2l-5.3 5.3-2.5.5.5-2.5Z" />
        </svg>
      );

    case 'mic':
      return (
        <svg {...commonProps}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <path d="M12 18v3" />
          <path d="M8.5 21h7" />
        </svg>
      );

    case 'mic_off':
      return (
        <svg {...commonProps}>
          <path d="M9 9v2a3 3 0 0 0 5.1 2.1" />
          <path d="M15 9.3V6a3 3 0 0 0-5.6-1.5" />
          <path d="M5 11a7 7 0 0 0 11.7 5.2" />
          <path d="M19 11a7 7 0 0 1-.4 2.3" />
          <path d="M12 18v3" />
          <path d="M3 3l18 18" />
        </svg>
      );

    case 'check_circle':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.2 2.3 2.3 4.7-5" />
        </svg>
      );

    case 'check':
      return (
        <svg {...commonProps}>
          <path d="m5 12.5 4.5 4.5 9.5-9.5" />
        </svg>
      );

    case 'close':
      return (
        <svg {...commonProps}>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      );

    case 'logout':
      return (
        <svg {...commonProps}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="m16 17 5-5-5-5" />
          <path d="M21 12H9" />
        </svg>
      );

    case 'groups':
      return (
        <svg {...commonProps}>
          <circle cx="9" cy="9" r="3" />
          <path d="M3.5 19c0-2.8 2.5-4.5 5.5-4.5s5.5 1.7 5.5 4.5" />
          <circle cx="16.5" cy="9.5" r="2.5" />
          <path d="M16.5 14.5c2.2 0 4 1.3 4 3.8" />
        </svg>
      );

    case 'verified':
      return (
        <svg {...commonProps}>
          <path d="m12 2.5 2.4 1.8 3-.3 1.2 2.7 2.6 1.5-.4 3 .9 2.9-2.2 2.1.1 3-2.9.8-2.2 2-2.9-.8-2.2-2-2.9-.8.1-3-2.2-2.1.9-2.9-.4-3 2.6-1.5 1.2-2.7 3 .3L12 2.5Z" />
          <path d="m9 12.2 2 2 4-4.2" />
        </svg>
      );

    case 'add':
      return (
        <svg {...commonProps}>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      );

    case 'eye':
      return (
        <svg {...commonProps}>
          <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );

    case 'eye_off':
      return (
        <svg {...commonProps}>
          <path d="M10.6 5.6A10.7 10.7 0 0 1 12 5.5c6.2 0 10 6.5 10 6.5a18 18 0 0 1-3.2 4.1" />
          <path d="M6.4 6.4A17.7 17.7 0 0 0 2 12s3.8 6.5 10 6.5a10.4 10.4 0 0 0 4.3-.9" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          <path d="M3 3l18 18" />
        </svg>
      );
  }
}
