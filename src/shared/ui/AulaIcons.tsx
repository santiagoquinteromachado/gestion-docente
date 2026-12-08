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
  | 'eye_off'
  | 'calendar'
  | 'inbox'
  | 'trash'
  | 'link'
  | 'external_link'
  | 'pencil'
  | 'clipboard_list'
  | 'download'
  | 'printer'
  | 'upload'
  | 'file_text'
  | 'sparkles';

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

    case 'calendar':
      return (
        <svg {...commonProps}>
          <rect
            x="3"
            y="4.5"
            width="18"
            height="16.5"
            rx="2"
            fill={filled ? 'currentColor' : 'none'}
            fillOpacity={filled ? 0.14 : 0}
          />
          <path d="M8 2.5v4" />
          <path d="M16 2.5v4" />
          <path d="M3 9.5h18" />
          <path d="M8 14h.01" />
          <path d="M12 14h.01" />
          <path d="M16 14h.01" />
        </svg>
      );

    case 'inbox':
      return (
        <svg {...commonProps}>
          <path
            d="M4 13.5 6.2 5h11.6L20 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-5.5Z"
            fill={filled ? 'currentColor' : 'none'}
            fillOpacity={filled ? 0.14 : 0}
          />
          <path d="M4 13.5h5l1.5 2.5h3l1.5-2.5h5" />
        </svg>
      );

    case 'trash':
      return (
        <svg {...commonProps}>
          <path d="M4 7h16" />
          <path d="M9.5 4h5" />
          <path d="M6.5 7 7.3 19a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />
          <path d="M10 11v5.5" />
          <path d="M14 11v5.5" />
        </svg>
      );

    case 'link':
      return (
        <svg {...commonProps}>
          <path d="M10 13.5a4.5 4.5 0 0 0 6.4 0l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" />
          <path d="M14 10.5a4.5 4.5 0 0 0-6.4 0L5.5 12.6a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
        </svg>
      );

    case 'external_link':
      return (
        <svg {...commonProps}>
          <path d="M14 4h6v6" />
          <path d="M10 14 20 4" />
          <path d="M19 14v5a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V7.5A1.5 1.5 0 0 1 5.5 6H10" />
        </svg>
      );

    case 'pencil':
      return (
        <svg {...commonProps}>
          <path d="M15.5 5.5 18.5 8.5" />
          <path d="M4 20l1.2-4.4L16.4 4.4a2.1 2.1 0 0 1 3 3L8.2 18.6 4 20Z" />
        </svg>
      );

    case 'clipboard_list':
      return (
        <svg {...commonProps}>
          <rect
            x="5"
            y="4"
            width="14"
            height="17"
            rx="2"
            fill={filled ? 'currentColor' : 'none'}
            fillOpacity={filled ? 0.14 : 0}
          />
          <path d="M9 4.5h6a1 1 0 0 0-1-1.5h-4a1 1 0 0 0-1 1.5Z" />
          <path d="M9 10h6" />
          <path d="M9 14h6" />
          <path d="M9 18h4" />
        </svg>
      );

    case 'download':
      return (
        <svg {...commonProps}>
          <path d="M12 4v11" />
          <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
          <path d="M4 19h16" />
        </svg>
      );

    case 'printer':
      return (
        <svg {...commonProps}>
          <path d="M7 9V4h10v5" />
          <rect x="4" y="9" width="16" height="8" rx="2" />
          <path d="M7 15h10v5H7z" />
          <path d="M17 12h.01" />
        </svg>
      );

    case 'upload':
      return (
        <svg {...commonProps}>
          <path d="M12 16V5" />
          <path d="m7.5 9.5 4.5-4.5 4.5 4.5" />
          <path d="M4 19h16" />
        </svg>
      );

    case 'file_text':
      return (
        <svg {...commonProps}>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
          <path d="M14 3v5h5" />
          <path d="M9 13h6" />
          <path d="M9 17h4" />
        </svg>
      );

    case 'sparkles':
      return (
        <svg {...commonProps}>
          <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
          <path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z" />
          <path d="M5 16l.6 1.4L7 18l-1.4.6L5 20l-.6-1.4L3 18l1.4-.6L5 16Z" />
        </svg>
      );
  }
}
