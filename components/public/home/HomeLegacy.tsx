"use client";
import { img } from "framer-motion/client";
import CustomButton from "../../ui/CustomButton";

export default function HomeLegacy() {
  return (
    <section className="flex flex-col lg:flex-row items-center justify-between bg-card-background rounded-4xl p-6 gap-12 w-full">
      <div className="flex-1 w-full rounded-4xl p-8 md:p-16 flex items-center justify-center aspect-square relative max-w-xl md:mx-auto">
        <div
          className="h-full  aspect-square rounded-bl-[30px] rounded-tr-[30px] rounded-tl-[100px] rounded-br-[100px] bg-center bg-cover"
          style={{
            backgroundImage:
              "url('https://img.freepik.com/premium-photo/black-marble-texture-abstract-background-pattern-design_158502-344.jpg?semt=ais_hybrid&w=740&q=80')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <img
            src="/badge.png"
            className="absolute bottom-0 left-0 w-32 md:w-48"
          />
        </div>
      </div>
      <div className="flex-2 flex flex-col gap-6">
        <div className="flex flex-col w-full">
          <h2 className="text-md md:text-xl font-bold text-accent">Legacy</h2>
          <h2 className="text-4xl md:text-6xl font-thin">
            Where Nature meets Craftmanship.
          </h2>
        </div>
        <p className="text-xl text-black">
          Since 1995, Gaur Marble & Granite has been synonymous with excellence
          in the stone industry. Our legacy is built on a foundation of quality
          craftsmanship, innovative designs, and unwavering commitment to
          customer satisfaction.
          <br />
          <br />
          We take pride in sourcing the finest marble and granite, transforming
          them into exquisite pieces that elevate spaces and inspire awe. Join
          us in celebrating a heritage of timeless elegance and discover the
          enduring beauty of natural stone.
        </p>
        <CustomButton
          className="self-end"
          onClick={() => (window.location.href = "/catalogue")}
        >
          Read our Story
        </CustomButton>
      </div>
    </section>
  );
}
