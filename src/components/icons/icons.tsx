import type { ReactNode } from "react";

/** The small signs inside buttons: 20 × 20, thick, in the colour of the text. */
export interface IconProps {
  size?: number;
}

function icon(drawing: ReactNode) {
  return function Icon({ size = 20 }: IconProps) {
    return (
      <svg
        viewBox="0 0 20 20"
        width={size}
        height={size}
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {drawing}
      </svg>
    );
  };
}
const solid = { fill: "currentColor", stroke: "none" } as const;

export const PlayIcon = icon(<path d="M6 3.500v13l11-6.500z" fill="currentColor" strokeWidth="1.500" />);
export const PauseIcon = icon(<path d="M4.500 3.500h4v13h-4zM11.500 3.500h4v13h-4z" {...solid} />);
export const BackIcon = icon(<path d="M16.500 10h-13M9 4l-6 6 6 6" />);
export const CloseIcon = icon(<path d="M4.500 4.500l11 11M15.500 4.500l-11 11" />);
export const PlusIcon = icon(<path d="M10 3.500v13M3.500 10h13" />);
export const CheckIcon = icon(<path d="M3.500 10.500l4.500 4.500 8.500-10" />);
export const SearchIcon = icon(<path d="M14 14l3.500 3.500M8.500 14.500a6 6 0 1 0 0-12 6 6 0 0 0 0 12z" />);
export const InfoIcon = icon(<path d="M10 9v7M10 4v.1" strokeWidth="3.400" />);
export const EjectIcon = icon(<><path d="M10 3l7.500 8h-15z" {...solid} /><path d="M3 14.500h14v3H3z" {...solid} /></>);
export const HeartIcon = icon(<path d="M10 17.500C4 13 1.500 10 1.500 6.800A4.300 4.300 0 0 1 10 5.300a4.300 4.300 0 0 1 8.500 1.500C18.500 10 16 13 10 17.500z" {...solid} />);
export const DownloadIcon = icon(<path d="M10 2.500v9.500M5.500 8l4.500 4.500L14.500 8M3 17h14" />);
export const TrashIcon = icon(<path d="M3 5.500h14M8 2.500h4M5 5.500l1 12h8l1-12" />);
export const UndoIcon = icon(<path d="M3 4v5h5M3.500 9a7 7 0 1 1 1 6" />);
export const DiceIcon = icon(<><path d="M5 2h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zM6.500 5a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM10 8.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm3.500 3.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z" fillRule="evenodd" {...solid} /></>);
export const FileIcon = icon(<><path d="M4 1.500h8l4.500 4.500v12.500H4z" {...solid} /><path d="M7.500 15v-5l5-1v4.500" stroke="var(--icon-hole, var(--sun))" strokeWidth="1.800" /></>);
export const MutedIcon = icon(<><path d="M2 7h3l5-4v14l-5-4H2z" {...solid} /><path d="M13 8l4.500 4.500M17.500 8L13 12.500" strokeWidth="2.200" /></>);
export const AlertIcon = icon(<path d="M10 3v8M10 16v.1" strokeWidth="3.600" />);

export const WindowMinimizeIcon = icon(<path d="M4 10h12" strokeWidth="1.500" />);
export const WindowMaximizeIcon = icon(<path d="M4.500 4.500h11v11h-11z" strokeWidth="1.500" />);
export const WindowRestoreIcon = icon(<path d="M3.500 7h9.500v9.500H3.500zM7 7V3.500h9.500V13H13" strokeWidth="1.500" />);
export const WindowCloseIcon = icon(<path d="M4.500 4.500l11 11M15.500 4.500l-11 11" strokeWidth="1.500" />);
