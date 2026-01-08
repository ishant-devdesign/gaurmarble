"use client";
import CustomButton from "../../ui/CustomButton";

export default function LegacyFoundation() {
  return (
    <section className="flex flex-col lg:flex-row items-center justify-between bg-card-background rounded-4xl p-6 gap-12 w-full">
      <div className="flex-1 flex flex-col gap-6 justify-between items-between h-full w-full">
        <div className="flex flex-col w-full h-full">
          <h2 className="text-md md:text-xl font-bold text-accent">
            The Foundation
          </h2>
          <h2 className="text-4xl md:text-6xl font-thin">Where It Started</h2>
        </div>
        <div className="flex h-full">
          <p className="text-2xl text-black flex">
            Gaur Marble & Granite was born from a simple realization — choosing
            stone should be as thoughtful as the spaces it becomes part of.
            <br />
            <br />
            In an industry often driven by volume and quick decisions, we saw
            the need for a more considered approach. One that respects material,
            values transparency, and prioritizes long-term outcomes over
            short-term sales.
            <br />
            <br />
            Our journey didn’t begin with a desire to be the biggest — it began
            with the intention to be dependable.
          </p>
        </div>
      </div>
      <div className="flex-1 w-full h-[-webkit-fill-available] rounded-4xl p-8x flex items-center justify-center max-w-[420px] md:mx-auto min-h-[420px]">
        <div
          className="h-full rounded-3xl bg-center bg-cover w-full min-h-[420px]"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1601887389937-0b02c26b602c?fm=jpg&q=60&w=3000&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8bWFyYmxlJTIwc3RhdHVlfGVufDB8fDB8fHww')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        ></div>
      </div>
    </section>
  );
}
