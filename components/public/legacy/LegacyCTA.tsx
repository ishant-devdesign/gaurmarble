"use client";

import { useRouter } from "next/navigation";
import CustomButton from "../../ui/CustomButton";

export default function LegacyCTA() {
  const router = useRouter();

  return (
    <section className="w-full rounded-4xl bg-card-background border border-badge-border px-8 py-12">
      <div className="flex flex-col items-center justify-between gap-8">
        {/* Text */}
        <div className="max-w-3xl flex flex-col gap-4 text-center">
          <p className="text-md md:text-xl font-bold text-accent">
            Crafted. Considered. Enduring.
          </p>

          <h3 className="text-3xl md:text-5xl font-thin leading-tight">
            Looking to create something equally timeless?
          </h3>

          <p className="text-xl text-black max-w-2xl mx-auto">
            Whether it’s a custom table, a statement surface, or a one-of-one
            stone piece, we’d be happy to guide you through what’s possible.
          </p>
        </div>

        {/* CTA */}
        <div className="flex flex-col gap-4 w-full items-center justify-center">
          <CustomButton
            onClick={() => {
              router.push("/#inquire");
            }}
          >
            Inquire Now
          </CustomButton>
        </div>
      </div>
    </section>
  );
}
