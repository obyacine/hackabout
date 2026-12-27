import type { Metadata } from "next";
import { connection } from "next/server";
import { Footer } from "@/components/Footer";
import { Globe } from "@/components/Globe";
import { Header } from "@/components/Header";
import { getCountries } from "@/lib/api";
import { toMapCountries } from "@/lib/format";

export const metadata: Metadata = {
  title: "Globe",
  description: "Turn the globe and pick a country to see its upcoming tech events.",
  alternates: { canonical: "/globe" },
};

export default async function GlobePage() {
  // Rendered on request: the API is not reachable while the site is being built.
  await connection();
  const countries = toMapCountries(await getCountries());
  const active = countries.filter((c) => c.events > 0).length;
  return (
    <>
      <Header />
      <main id="content">
        <section
          data-frame
          className="on-blue bg-dots relative h-svh min-h-[640px] overflow-hidden pt-[100px] text-center text-white md:pt-28"
        >
          <h1 className="font-display text-[42px] leading-[44px] tracking-[-0.03em] md:text-page">
            Spin the globe
          </h1>
          <p className="mt-2 px-5">{active} countries with events, pick one to see what is coming up</p>
          <div className="relative mt-6">
            <Globe
              countries={countries}
              className="absolute top-0 left-1/2 w-[max(100%,640px)] -translate-x-1/2 shadow-globe lg:w-[min(94.5vw,1360px)]"
            />
          </div>
        </section>
      </main>
      <div className="bg-white pt-5">
        <Footer />
      </div>
    </>
  );
}
