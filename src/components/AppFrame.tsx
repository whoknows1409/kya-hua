"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";

// On phones the app fills the screen. On a laptop (where reviewers will
// usually open it) setup sits in a phone frame, with a short guide beside it;
// once a match is open, the frame and the guide give way to the full screen,
// so the explanations get the room (the watch screen lays itself out wide).
export function AppFrame({ children }: { children: React.ReactNode }) {
  const watching = usePathname().startsWith("/watch");
  if (watching) {
    return (
      <div className="relative h-dvh w-full lg:bg-[radial-gradient(90%_70%_at_0%_0%,#5a0a0e_0%,#140708_60%)]">
        <div className="absolute inset-0 overflow-hidden bg-pitch lg:bg-transparent">{children}</div>
      </div>
    );
  }
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-16 lg:bg-[radial-gradient(120%_90%_at_0%_0%,#b5121b_0%,#5a0a0e_38%,#140708_75%)] lg:px-16 xl:px-24">
      <aside className="hidden lg:block lg:max-w-xl">
        <p className="text-lg text-chalk">For the friend on the couch</p>
        <p className="caps mt-1 flex items-center gap-5 font-display text-8xl font-semibold text-plate">
          <Logo size={88} className="drop-shadow-[0_12px_30px_rgb(0_0_0/0.45)]" />
          Kya Hua?
        </p>
        <p className="mt-4 text-2xl leading-snug text-plate">
          Big matches are watched together. Usually one person on the couch really follows cricket, and someone next to
          them doesn&apos;t. This app is for that second person.
        </p>
        <p className="mt-4 text-lg text-chalk">
          It explains the stakes and the story as the match happens, in their language, so the fan can keep watching
          instead of explaining.
        </p>
        <h2 className="caps mt-10 font-display text-4xl font-semibold text-plate">Try it in a minute</h2>
        <ol className="mt-4 space-y-3 text-lg text-chalk">
          <li>
            <span className="mr-2 inline-grid size-8 place-items-center rounded-full bg-plate pt-0.5 font-display text-xl font-semibold text-hot" aria-hidden>1</span> Pick a language, the match, how much you know and a side.
          </li>
          <li>
            <span className="mr-2 inline-grid size-8 place-items-center rounded-full bg-plate pt-0.5 font-display text-xl font-semibold text-hot" aria-hidden>2</span> Tap <em>Try the final 5 overs</em> to go straight to the drama.
          </li>
          <li>
            <span className="mr-2 inline-grid size-8 place-items-center rounded-full bg-plate pt-0.5 font-display text-xl font-semibold text-hot" aria-hidden>3</span> Tap <em>Kya hua?</em> to catch up on what you
            skipped.
          </li>
          <li>
            <span className="mr-2 inline-grid size-8 place-items-center rounded-full bg-plate pt-0.5 font-display text-xl font-semibold text-hot" aria-hidden>4</span> Ask anything, or say the suggested line out
            loud.
          </li>
        </ol>
        <p className="mt-10 text-base text-dim">
          Real matches replayed ball by ball from Cricsheet data.{" "}
          <Link href="/how-it-works" className="text-chalk underline underline-offset-4 hover:text-plate">
            How it works, and how the AI is used
          </Link>
        </p>
      </aside>

      <div className="relative mx-auto h-dvh w-full lg:h-[min(860px,94dvh)] lg:w-[400px] lg:overflow-hidden lg:rounded-[52px] lg:border-[12px] lg:border-[#050202] lg:shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_50px_100px_-30px_rgb(0_0_0/0.9),0_0_120px_-20px_rgb(217_31_38/0.45)]">
        <div className="absolute inset-0 overflow-hidden bg-pitch">{children}</div>
      </div>
    </div>
  );
}
