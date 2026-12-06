import Link from "next/link";

// On phones the app fills the screen. On a laptop (where reviewers will
// usually open it) it sits in a phone frame, with a short guide beside it.
export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-16 lg:px-16 xl:px-24">
      <aside className="hidden lg:block lg:max-w-xl">
        <p className="font-display text-7xl text-marigold">Kya Hua?</p>
        <p className="mt-4 text-2xl leading-snug text-plate">
          Big matches are watched together. Usually one person on the couch really follows cricket, and someone next to
          them doesn&apos;t. This app is for that second person.
        </p>
        <p className="mt-4 text-lg text-chalk">
          It explains the stakes and the story as the match happens, in their language, so the fan can keep watching
          instead of explaining.
        </p>
        <h2 className="mt-10 font-display text-3xl text-plate">Try it in a minute</h2>
        <ol className="mt-3 space-y-2 text-lg text-chalk">
          <li>
            <span className="font-display text-2xl text-marigold">1</span> Pick a language, a match and a side.
          </li>
          <li>
            <span className="font-display text-2xl text-marigold">2</span> Use <em>Jump to</em> for the last 5 overs of
            the final.
          </li>
          <li>
            <span className="font-display text-2xl text-marigold">3</span> Tap <em>Kya hua?</em> to catch up on what you
            skipped.
          </li>
          <li>
            <span className="font-display text-2xl text-marigold">4</span> Ask anything, or say the suggested line out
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

      <div className="relative mx-auto h-dvh w-full lg:h-[min(860px,94dvh)] lg:w-[400px] lg:overflow-hidden lg:rounded-[44px] lg:border-[10px] lg:border-[#08170f] lg:shadow-[0_0_0_1px_#2b5c46,0_40px_80px_-30px_rgb(0_0_0/0.8)]">
        <div className="absolute inset-0 overflow-hidden bg-pitch">{children}</div>
      </div>
    </div>
  );
}
