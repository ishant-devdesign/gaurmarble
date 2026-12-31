"use client";
import CustomButton from "../../ui/CustomButton";

export default function LegacyPhilosophy() {
  return (
    <section className="flex flex-col lg:flex-row items-center justify-between bg-card-background rounded-4xl p-6 gap-12 w-full">
      <div className="flex-1 w-full h-[-webkit-fill-available] rounded-4xl p-8x flex items-center justify-center min-w-105 md:mx-auto min-h-105">
        <div
          className="h-full rounded-3xl bg-center bg-cover w-full min-h-105"
          style={{
            backgroundImage: "url('/herohand-optimized.webp')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        ></div>
      </div>
      <div className="flex-1 flex flex-col gap-6 justify-between items-between h-full w-full">
        <div className="flex flex-col w-full h-full">
          <h2 className="text-md md:text-xl font-bold text-accent">
            The Philosophy
          </h2>
          <h2 className="text-4xl md:text-6xl font-thin">
            What Legacy Means to Us
          </h2>
        </div>
        <div className="flex h-full">
          <p className="text-2xl text-black">
            To us, legacy isn’t defined by how long we’ve existed — it’s defined
            by how responsibly we operate.
            <br />
            <br />
            It’s reflected in:
            <br />
            <ul className="list-disc ml-6">
              <li>The trust clients place in our recommendations</li>
              <li>The consistency of our quality</li>
              <li>The relationships we build over time</li>
              <li>
                The spaces that continue to perform years after installation
              </li>
            </ul>
            <br />
            Legacy is built through everyday decisions. We choose to build ours
            carefully.
          </p>
        </div>
      </div>
    </section>
  );
}
