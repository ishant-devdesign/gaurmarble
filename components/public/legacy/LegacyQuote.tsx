"use client";
import CustomButton from "../../ui/CustomButton";

export default function LegacyQuote() {
  return (
    <section className="flex flex-col lg:flex-row items-center justify-between rounded-4xl p-6 gap-12 w-full">
      <div className="flex-1 flex flex-col gap-6">
        <p className="text-[clamp(4rem,10vw,7rem)] leading-none text-black font-thin w-full">
          Stone is permanent. Once chosen, it becomes part of daily life —{" "}
          <span className="font-medium">walked on</span>,{" "}
          <span className="font-medium">lived with</span>, and{" "}
          <span className="font-medium">trusted for years</span>.
        </p>
      </div>
    </section>
  );
}
