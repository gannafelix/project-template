import { formatVnd } from "@app/core";
import { TEXT } from "@/content/vi";

/** Sample price: shows the app calling a pure core function; delete with money.ts once there is real business logic. */
const SAMPLE_PRICE = 1_500_000;

export default function HomePage() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-extrabold text-brand">{TEXT.home.heading}</h1>
      <p className="mt-4 text-ink-muted">{TEXT.home.intro}</p>
      <p className="mt-2 font-semibold">{TEXT.home.samplePrice(formatVnd(SAMPLE_PRICE))}</p>
    </section>
  );
}
