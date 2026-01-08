export default function LegacyHero() {
  return (
    <section className="w-full">
      <div className="flex flex-col md:flex-row justify-center items-center gap-3 h-full w-full">
        <div
          className="flex-1 relative min-h-[calc(100vh-7.25rem)] flex flex-col gap-6 justify-center items-center bg-card-background p-8 rounded-4xl h-full w-full"
          style={{
            height: "-webkit-fill-available",
            backgroundImage:
              "url('https://tileswale.com/uploads/blog/172655125741_9650_514308.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute h-full w-full bg-white/50 rounded-4xl" />
          <div className="px-6 py-2 bg-background rounded-full flex items-center gap-2 border border-badge-border z-10">
            <span className="text-xl md:text-2xl font-medium">
              a journey, unbounded
            </span>
          </div>
          <h1 className="text-[clamp(5rem,10vw,9rem)] font-thin leading-none z-10 text-center">
            A <span className="text-accent">modern</span> approach to a{" "}
            <span className="text-accent">timeless</span> material.
          </h1>
          <div className="flex flex-col gap-6 z-10">
            <div className="text-xl md:text-3xl text-center max-w-4xl">
              Discover how the legacy of Gaur Marble and Granite came to be and
              how it became what it is today.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
