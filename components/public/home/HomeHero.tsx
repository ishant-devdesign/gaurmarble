"use client";

import CustomButton from "../../ui/CustomButton";

export default function HomeHero() {
  return (
    <section className="w-full">
      <div className="flex flex-col md:flex-row justify-center items-center gap-3 h-full w-full">
        <div
          className="flex-1 min-h-[calc(100vh-7.25rem)] flex flex-col gap-6 justify-between items-start bg-card-background p-8 rounded-4xl h-full w-full"
          style={{
            height: "-webkit-fill-available",
          }}
        >
          <div className="pl-2 pr-3 py-1 bg-background rounded-full flex items-center gap-2">
            <div className="h-6 rounded-full aspect-square bg-accent"></div>
            <span className="text-2xl font-medium">estb. 1995</span>
          </div>
          <h1 className="text-[clamp(4.5rem,9vw,9rem)]  font-thin leading-none">
            Stone
            <br /> Whispers
            <br /> History
          </h1>
          <div className="flex flex-col gap-6">
            <div className="text-xl">
              Gaur Marble & Granite brings natural stone to architectural
              projects from the Marble Market in Sector 21C, Faridabad.
              Explore marble and granite by colour, finish and application.
            </div>
            <CustomButton
              className="self-end"
              href="/catalogue"
            >
              Explore Catalogue
            </CustomButton>
          </div>
        </div>
        <div
          className="flex-1 flex flex-col gap-3 rounded-4xl h-full w-full min-h-96"
          style={{
            height: "-webkit-fill-available",
          }}
        >
          <div
            className="flex-1 flex rounded-4xl relative"
            style={{
              backgroundImage: "url('/carrara-statuarietto-close-up.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="absolute bottom-6 left-6 backdrop-blur-sm bg-white/50 px-6 py-2 rounded-full whitespace-nowrap">
              Carrara Statuarietto
            </div>
          </div>
          <div className="flex-1 flex gap-3">
            <div className="flex-1 flex flex-row md:flex-col lg:flex-row rounded-4xl relative gap-3">
              <div
                className="flex-1 flex rounded-full relative"
                style={{
                  backgroundImage:
                    "url('https://images.stockcake.com/public/1/3/6/13632d00-b14f-48b2-bda2-f06544a008e0_large/golden-marble-waves-stockcake.jpg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div
                className="flex-1 flex rounded-full relative"
                style={{
                  backgroundImage:
                    "url('https://media.istockphoto.com/id/1162167657/photo/hand-painted-background-with-mixed-liquid-blue-and-golden-paints-abstract-fluid-acrylic.jpg?s=612x612&w=0&k=20&c=DiYltrxEBUFjhhltHriX4WVPRxiPqgQhTBC5R7_C6Ik=')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div
                className="flex-1 flex rounded-full relative"
                style={{
                  backgroundImage:
                    "url('https://cdn.msisurfaces.com/images/colornames/fantasy-black-marble.jpg')",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
            </div>
            <div
              className="flex-1 flex rounded-4xl relative"
              style={{
                backgroundImage: "url('/herohand-optimized.webp')",
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
