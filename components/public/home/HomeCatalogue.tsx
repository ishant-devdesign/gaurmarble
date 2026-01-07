"use client";
import CustomButton from "../../ui/CustomButton";

export default function HomeCatalogue() {
  return (
    <section className="flex flex-col items-center w-full gap-6 py-12">
      <div className="flex flex-col w-full">
        <h2 className="text-md md:text-xl font-bold text-accent">Catalogue</h2>
        <h2 className="text-4xl md:text-6xl font-thin">The Stone Library.</h2>
      </div>
      <div className="w-full flex flex-col gap-3">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 md:h-124">
          <div
            className="flex-1 flex rounded-4xl relative min-h-48 h-full"
            style={{
              backgroundImage:
                "url('https://nakulinternational.com/wp-content/uploads/2024/11/8.-SPIDER-GREEN-DARK.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="absolute bottom-6 left-6 backdrop-blur-sm bg-white/50 px-6 py-2 rounded-full whitespace-nowrap">
              Spider Green Dark Marble
            </div>
          </div>
          <div
            className="flex-1 flex rounded-4xl relative min-h-48 h-full"
            style={{
              backgroundImage:
                "url('https://nakulinternational.com/wp-content/uploads/2024/11/9.-GREEN-ONYX.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="absolute bottom-6 left-6 backdrop-blur-sm bg-white/50 px-6 py-2 rounded-full whitespace-nowrap">
              Green Onyx Marble
            </div>
          </div>
          <div
            className="flex-1 flex rounded-4xl relative min-h-48 h-full"
            style={{
              backgroundImage:
                "url('https://nakulinternational.com/wp-content/uploads/2024/11/15.-FLAMINGO.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="absolute bottom-6 left-6 backdrop-blur-sm bg-white/50 px-6 py-2 rounded-full whitespace-nowrap">
              Flamingo Marble
            </div>
          </div>
          <div
            className="flex-1 flex rounded-4xl relative min-h-48 h-full"
            style={{
              backgroundImage:
                "url('https://primussurfaces.com/wp-content/uploads/2023/02/Viscon-White.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="absolute bottom-6 left-6 backdrop-blur-sm bg-white/50 px-6 py-2 rounded-full whitespace-nowrap">
              Viscon White Granite
            </div>
          </div>
        </div>
        <CustomButton
          className="self-end bg-white"
          onClick={() => (window.location.href = "/catalogue")}
        >
          See the complete collection
        </CustomButton>
      </div>
    </section>
  );
}
