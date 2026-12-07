import { Flag } from "@/components/Flag";

// A team's flag in a white circle, like a club crest on a match card.
const SIZES = { xs: "size-8 text-lg", sm: "size-10 text-xl", md: "size-12 text-2xl", lg: "size-16 text-4xl", xl: "size-20 text-5xl" } as const;

export function Crest({ flag, size = "md", className = "" }: { flag: string; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-plate leading-none shadow-[0_6px_16px_-6px_rgb(0_0_0/0.6)] ${SIZES[size]} ${className}`} aria-hidden>
      <Flag emoji={flag} className="w-[62%]" />
    </span>
  );
}

/** Two crests with "vs" between them, for match lists. */
export function CrestPair({ flags, size = "sm" }: { flags: [string, string]; size?: keyof typeof SIZES }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5" aria-hidden>
      <Crest flag={flags[0]} size={size} />
      <span className="rounded-full bg-pitch/45 px-1.5 py-px text-[11px] font-semibold text-white">vs</span>
      <Crest flag={flags[1]} size={size} />
    </span>
  );
}
