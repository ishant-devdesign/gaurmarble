import ContactForm from "./ContactForm";

export default function HomeInquire() {
  return (
    <section
      className="flex flex-col lg:flex-row items-center justify-between bg-card-background rounded-4xl p-2 gap-2 w-full text-white"
      style={{
        backgroundImage:
          "url('/legacy-dark-marble.webp')",
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="flex-1 flex flex-col w-full h-[-webkit-fill-available] rounded-4xl gap-6 p-3 md:p-12 items-start justify-between relative">
        <div className="flex flex-col w-full h-full">
          <h2 className="text-md md:text-xl font-bold text-accent">Inquire</h2>
          <h2 className="text-4xl md:text-6xl font-thin">Begin Your Legacy.</h2>
        </div>
        <div className="w-full">
          <p className="text-2xl font-thin w-full flex">
            Let's discuss your project requirements and select the perfect stone
            for your vision.
          </p>
        </div>
      </div>
      <div className="flex-1 flex flex-col gap-6 w-full">
        <ContactForm />
      </div>
    </section>
  );
}
