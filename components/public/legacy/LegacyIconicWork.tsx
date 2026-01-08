"use client";

import { QuoteIcon } from "lucide-react";
import CustomButton from "../../ui/CustomButton";

export default function LegacyIconicWork() {
  return (
    <section className="w-full rounded-4xl h-full">
      <div className="flex flex-col xl:flex-row items-center gap-3 h-full">
        <div
          className="flex-1 relative flex flex-col gap-6 bg-accent p-12 rounded-4xl text-5xl font-thin h-full border border-badge-border"
          style={{
            backgroundImage:
              "url('https://media.istockphoto.com/id/1283520167/photo/black-and-white-marble-surface.jpg?s=612x612&w=0&k=20&c=ST0-4PGVzusPFlTx-VUGorkLh4_SCyIR-f0LyMCmj3w=')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute h-full w-full bg-white/50 rounded-4xl top-0 left-0" />
          <div className="z-10 flex gap-6 flex-col">
            <QuoteIcon />
            Every slab has a vein that acts as its fingerprint. Our job isn't to
            manufacture perfection, but to reveal the perfection nature has been
            hiding.
          </div>
        </div>
        <div className="flex-3 w-full h-[-webkit-fill-available] rounded-4xl flex items-center justify-center gap-3 flex-col md:flex-row">
          <div className="flex-1 w-full h-[-webkit-fill-available] rounded-4xl flex items-center justify-center md:mx-auto min-h-64  border border-badge-border">
            <div
              className="h-full rounded-3xl bg-center bg-cover w-full min-h-64"
              style={{
                backgroundImage:
                  "url('https://images.squarespace-cdn.com/content/v1/589249fbe58c62cde02690b5/1613663023408-WPBZAIH1NELDB7E5AOBQ/J371_Marble.jpg')",
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            ></div>
          </div>
          <div className="flex-1 w-full h-[-webkit-fill-available] rounded-4xl flex items-center justify-center md:mx-auto min-h-64  border border-badge-border">
            <div
              className="h-full rounded-3xl bg-center bg-cover w-full min-h-64"
              style={{
                backgroundImage:
                  "url('https://themarbleartstudio.com/wp-content/uploads/2022/08/Patten-Inlay-Work3.jpg')",
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            ></div>
          </div>
          <div className="flex-1 w-full h-[-webkit-fill-available] rounded-4xl flex items-center justify-center md:mx-auto min-h-64  border border-badge-border">
            <div
              className="h-full rounded-3xl bg-center bg-cover w-full min-h-64"
              style={{
                backgroundImage:
                  "url('https://radheyinteriordecor.in/default/1758192686.webp')",
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            ></div>
          </div>
        </div>
      </div>
    </section>
  );
}
