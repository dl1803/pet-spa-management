import type { ReactNode } from "react";
import type { Species } from "@/lib/api/types";

const SPECIES_PATHS: Record<Species, ReactNode> = {
  Dog: (
    <>
      <path d="M6 13c0 4.6 2.2 7 6 7s6-2.4 6-7M7.5 6c2.5-1.3 6.5-1.3 9 0" />
      <path d="M7.5 6C5 3.5 3 6.5 2.2 10.8c-.6 3.5 1 4.9 2.8 3.3C6.6 12.7 7 9.7 7.5 6ZM16.5 6c2.5-2.5 4.5.5 5.3 4.8.6 3.5-1 4.9-2.8 3.3-1.6-1.4-2-4.4-2.5-8.1Z" />
      <path d="M9 11.5h.1m5.8 0h.1m-4.3 3 1.3 1.4 1.3-1.4Z" />
    </>
  ),
  Cat: (
    <>
      <path d="m4.5 11-.3-7.4 5 3.1a13 13 0 0 1 5.6 0l5-3.1-.3 7.4c1.4 5.2-1.9 9.2-7.5 9.2S3.1 16.2 4.5 11Z" />
      <path d="M8.5 11.8h.1m6.8 0h.1m-4.6 2.8 1.1 1.2 1.1-1.2ZM2 14l4.5.5M2.5 17l4-.9M22 14l-4.5.5m4 2.5-4-.9" />
    </>
  ),
  Rabbit: (
    <>
      <path d="M8.1 10.5C6.4 8.2 5.6 2.2 7.6 1.9c2.1-.3 3.3 4.4 3.6 7.1h1.6c.3-2.7 1.5-7.4 3.6-7.1 2 .3 1.2 6.3-.5 8.6 2.3 1.4 3.4 3.4 3.1 5.8-.4 3.5-3.4 5.1-7 5.1s-6.6-1.6-7-5.1c-.3-2.4.8-4.4 3.1-5.8Z" />
      <path d="M8.7 14.1h.1m6.4 0h.1m-4.4 2.8 1.1 1 1.1-1" />
    </>
  ),
  GuineaPig: (
    <>
      <path d="M4.3 9.3C1 5.9 4.8 3 7.4 6c2.9-1.5 6.3-1.5 9.2 0C19.2 3 23 5.9 19.7 9.3c1.9 2.3 2.3 5.1 1.1 7.3-1.5 2.7-4.7 3.9-8.8 3.9s-7.3-1.2-8.8-3.9c-1.2-2.2-.8-5 1.1-7.3Z" />
      <path d="M7.6 11.5h.1m8.6 0h.1m-5.7 3.6 1.3 1.2 1.3-1.2m-1.3 1.2v1.5" />
    </>
  ),
};

export function PetGlyph({ species, className }: { species: Species; className: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className}
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {SPECIES_PATHS[species]}
    </svg>
  );
}

const SIZE_CLASS = {
  sm: { box: "size-[34px]", glyph: "size-6" },
  md: { box: "size-11", glyph: "size-8" },
  lg: { box: "size-[72px]", glyph: "size-12" },
} as const;

export function PetAvatar({ species, size = "md" }: { species: Species; size?: keyof typeof SIZE_CLASS }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-mist text-lagoon ${SIZE_CLASS[size].box}`}>
      <PetGlyph species={species} className={SIZE_CLASS[size].glyph} />
    </span>
  );
}
