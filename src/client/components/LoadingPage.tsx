import { leadingBody } from "../ui";
import background from "../assets/apna-ranchi-background.webp";

// What stands in for the whole page while there is nothing to frame yet, so it owns the <main>.
export default function LoadingPage({ children }: { children: string }) {
  return (
    <main id="main-content" tabIndex={-1} className="relative isolate grid w-full flex-1 place-content-center px-4 py-10 focus:outline-none">
      <img src={background} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      <p className={`m-0 font-label text-[15px] ${leadingBody} text-brand-ink`}>{children}</p>
    </main>
  );
}
