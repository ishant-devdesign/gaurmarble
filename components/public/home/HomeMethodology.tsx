"use client";

export default function HomeMethodology() {
  return (
    <section className="flex flex-col items-center w-full gap-6 pt-12 pb-3">
      <div className="flex flex-col w-full items-center">
        <h2 className="text-md md:text-xl font-bold text-accent">
          Methodology
        </h2>
        <h2 className="text-4xl md:text-6xl font-thin text-center">
          Uncompromising Standards.
        </h2>
        <p className="text-xl font-thin mt-6 text-center">
          Precision at every stage, from the quarry to your home.
        </p>
      </div>
      <div className="w-full flex flex-col gap-3">
        <div className="grid lg:grid-cols-3 gap-4 h-full">
          <div className="flex-1 flex rounded-4xl bg-card-background">
            <div className="p-16 flex flex-col justify-start items-center gap-6">
              <img src="/sourcing.svg" className="w-20 h-20" />
              <h3 className="text-3xl font-semibold">Sourcing</h3>
              <p className="text-xl text-gray-600 text-center">
                We personally inspect every block at the quarry ensuring
                structural integrity. Only the finest stones make it to our
                collection.
              </p>
            </div>
          </div>
          <div className="flex-1 flex rounded-4xl bg-card-background">
            <div className="p-16 flex flex-col justify-start items-center gap-6">
              <img src="/milling.svg" className="w-20 h-20" />
              <h3 className="text-3xl font-semibold">Milling</h3>
              <p className="text-xl text-gray-600 text-center">
                Modern Tech meets artisan hand crafting to provide the best of
                both worlds. Our skilled artisans use state-of-the-art tools to
                shape and finish each piece to perfection.
              </p>
            </div>
          </div>
          <div className="flex-1 flex rounded-4xl bg-card-background">
            <div className="p-16 flex flex-col justify-start items-center gap-6">
              <img src="/install.svg" className="w-20 h-20" />
              <h3 className="text-3xl font-semibold">Install</h3>
              <p className="text-xl text-gray-600 text-center">
                White-glove installation service ensures millimeter-perfect
                precision. Our expert team handles every detail, delivering a
                flawless finish.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
