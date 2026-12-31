import type { Guide } from "./types";

const care = { label: "Natural Stone Institute — Natural stone care", href: "https://www.naturalstoneinstitute.org/consumers/care/" };
const marble = { label: "Natural Stone Institute — Marble, onyx and serpentine", href: "https://www.naturalstoneinstitute.org/designprofessionals/varieties/marble/" };
const granite = { label: "Natural Stone Institute — Granite", href: "https://www.naturalstoneinstitute.org/stoneprofessionals/varieties/granite/" };
const standards = { label: "Natural Stone Institute — Relevant stone testing standards", href: "https://www.naturalstoneinstitute.org/designprofessionals/astm/" };
const dimension = { label: "US Geological Survey — Dimension stone", href: "https://www.usgs.gov/publications/dimension-stone" };

export const seedGuides: Guide[] = [
  {
    slug: "marble-vs-granite",
    cover: {src:"/guides/marble-vs-granite.webp",alt:"Editorial illustration comparing pale marble veining with dark granite grain"},
    title: "Marble or granite? Choose for the room, not just the colour",
    excerpt: "A practical comparison for kitchen counters, living rooms, vanities and outdoor spaces, with questions to ask before you commit.",
    category: "Material selection",
    publishedAt: null, updatedAt: null,
    blocks: [
      { type: "paragraph", text: "Two stones can look equally beautiful in a photograph and behave quite differently in a busy home. Begin with the room, the conditions of use and the appearance you want to retain over time." },
      { type: "heading", text: "Where each material makes sense" },
      { type: "table", headers: ["Application", "Marble", "Granite"], rows: [
        ["Kitchen worktop", "Choose only if you accept etching and a changing surface.", "Often a practical candidate for heavy use; check the specific stone and finish."],
        ["Living room floor", "Consider veining, traffic and maintenance.", "Consider grain, texture and comfort under foot."],
        ["Bathroom vanity", "Beautiful where you can wipe spills promptly; check toiletries.", "Often suitable; confirm absorption and suitability with the supplier."],
        ["Exterior paving", "Requires particular attention to weathering and finish.", "Often considered for exterior use; confirm wet-slip performance."] ] },
      { type: "heading", text: "Why they can age differently" },
      { type: "paragraph", text: "Many true marbles contain carbonate minerals, which can react with acidic liquids and lose their surface sheen. Granite used in building work is commonly selected for its strength and abrasion resistance. Those are useful starting points, not guarantees for every slab: commercial names encompass a range of rocks and a finish can affect performance." },
      { type: "heading", text: "A sample is more useful than a filter" },
      { type: "list", items: ["Look at the material under the lighting in your room.", "Ask for actual slab photographs, not only a close-up swatch.", "Discuss your cleaning habits and tolerance for wear.", "Ask what finish and thickness are suitable for your installation.", "Confirm the exact material and application with the installer before ordering."] },
      { type: "callout", title: "For wet or exterior areas", text: "Appearance is not a safety rating. Ask for relevant slip-resistance and material test information, and get the installation specified by a qualified professional." },
      { type: "paragraph", text: "When you enquire, mention whether the surface is decorative or heavily used and share the dimensions. This is more helpful than asking for the best stone in the abstract." }
    ],
    sources: [marble, granite, care, standards],
    relatedSlugs: ["stone-finishes", "stone-care"],
  },
  {
    slug: "stone-finishes",
    cover: {src:"/guides/stone-finishes.webp",alt:"Illustration of three stone finish swatches with different surface textures"},
    title: "Polished, honed or textured: what a stone finish changes",
    excerpt: "Understand sheen, touch, everyday marks and the questions that matter when selecting a surface finish.",
    category: "Design & finish",
    publishedAt: null, updatedAt: null,
    blocks: [
      { type: "paragraph", text: "The finish is how you experience the stone every day. Rather than choosing by a catalogue name alone, ask to see a finished sample of the actual material. Compare samples in the same light and from normal standing distance." },
      { type: "heading", text: "Three useful starting points" },
      { type: "table", headers: ["Finish", "What you might notice", "What to check"], rows: [
        ["Polished", "Gloss and reflected light emphasise depth and colour.", "How glare and everyday marks look in your room."],
        ["Honed", "Low-sheen appearance with a smoother, quieter visual tone.", "How the surface looks when wet, dry and cleaned."],
        ["Textured", "Surface relief creates visible and tactile character.", "The specific texture, cleaning method and suitability for the location."]
      ] },
      { type: "heading", text: "Design for daylight and use" },
      { type: "paragraph", text: "A reflective wall may be appealing in a softly lit room but distracting opposite a bright window. A textured surface can be visually compelling in an entrance, yet a busy kitchen may need a finish that is straightforward to wipe down. Take a sample home if possible and observe it at different times." },
      { type: "heading", text: "Make the finish part of the specification" },
      { type: "list", items: ["Confirm the finish name and actual sample together.", "Check edge treatment and exposed faces as well as the main surface.", "Ask about cleaning and any recommended sealant for that exact finish.", "For wet floors, steps and exterior paving, ask for appropriate slip-resistance evidence for the intended environment."] },
      { type: "callout", title: "Finish is not stone type", text: "A matte surface is not automatically safer, and a glossy surface is not automatically unsuitable. Assess the actual product, conditions and test results with the installer." },
      { type: "paragraph", text: "If two samples appeal equally, choose the one that supports your day-to-day routine. The finish should make the space easier to live in, not simply look good on installation day." }
    ],
    sources: [dimension, standards, care, { label: "Natural Stone Institute — Homeowner countertop guide", href: "https://www.naturalstoneinstitute.org/default/assets/file/consumers/homeownersconsumer_countertop.pdf" }],
    relatedSlugs: ["marble-vs-granite", "stone-care"],
  },
  {
    slug: "stone-care",
    cover: {src:"/guides/stone-care.webp",alt:"Illustrated stone surface and water droplet for care guidance"},
    title: "A simple care routine for marble and granite",
    excerpt: "Clean everyday spills safely, understand sealing and recognise when a mark needs professional attention.",
    category: "Care & maintenance",
    publishedAt: null, updatedAt: null,
    blocks: [
      { type: "paragraph", text: "Good stone care starts with knowing what you have: the material, its finish, any surface treatment and the supplier’s care instructions. It is much easier to maintain a surface than to repair damage from the wrong cleaning product." },
      { type: "heading", text: "Daily routine" },
      { type: "list", ordered: true, items: ["Blot a spill instead of spreading it across the surface.", "Use a soft cloth or mop with a neutral cleaner approved for your stone.", "Remove cleaner residue as directed and dry the surface.", "Use coasters, trivets and protective mats where appropriate.", "Remove grit from floors regularly to reduce abrasive wear."] },
      { type: "heading", text: "Stain or etch?" },
      { type: "paragraph", text: "A stain is discolouration in or on the material. An etch is a change to the surface itself, often visible as a patch with a different sheen. Acidic spills can cause etching on carbonate-based stones such as many marbles. Trying more abrasive or stronger cleaners on an unknown mark can make the problem worse." },
      { type: "callout", title: "Skip the vinegar trick", text: "Do not assume that vinegar, lemon juice or strong household cleaners are safe on natural stone. Use a product specifically recommended for your material, and never mix cleaning chemicals." },
      { type: "heading", text: "Does every stone need sealing?" },
      { type: "paragraph", text: "No. Some stone surfaces benefit from a suitable impregnating product, while others may not need it. Sealants can help resist staining but cannot make a stone immune to acid etching or all damage. Confirm the recommended product and reapplication schedule with the supplier or installer." },
      { type: "heading", text: "When to call a professional" },
      { type: "paragraph", text: "If a mark survives gentle cleaning, a surface has become noticeably dull, a crack appears or a tile loosens, stop experimenting. Keep photographs and ask a stone-care professional to identify the problem before treating it." }
    ],
    sources: [care, { label: "Natural Stone Institute — Guidance on stone stains", href: "https://www.naturalstoneinstitute.org/consumers/stains/" }],
    relatedSlugs: ["marble-vs-granite", "stone-finishes"],
  },
  {
    slug: "measure-for-stone-quotation",
    cover: {src:"/guides/measure-for-stone-quotation.webp",alt:"Dimensioned floor plan illustration for a stone quantity estimate"},
    title: "How to prepare dimensions for a stone quotation",
    excerpt: "A straightforward measuring checklist for floors, walls and counters — plus a worked square-foot example.",
    category: "Project planning",
    publishedAt: null, updatedAt: null,
    blocks: [
      { type: "paragraph", text: "A useful first quotation starts with organised measurements. You do not need a finished architectural drawing to begin a conversation, but separate what you know from what needs a professional site measurement." },
      { type: "heading", text: "Calculate the net area" },
      { type: "paragraph", text: "Sketch the space and label its measurements in a single unit. Split irregular shapes into rectangles, multiply each length by its width, then add the areas. Record openings and cut-outs separately rather than guessing what can safely be deducted from slab requirements." },
      { type: "table", headers: ["Area", "Calculation", "Net area"], rows: [
        ["Main floor", "12 ft × 10 ft", "120 sq ft"],
        ["Alcove", "4 ft × 3 ft", "12 sq ft"],
        ["Total net", "120 + 12", "132 sq ft"]
      ] },
      { type: "paragraph", text: "For dimensions in square metres, multiply by approximately 10.764 to convert to square feet. Do not mix feet and inches as decimal numbers: 6 ft 6 in is 6.5 ft, not 6.6 ft." },
      { type: "heading", text: "Net area is not the final order quantity" },
      { type: "paragraph", text: "The actual quantity depends on slab dimensions, cuts, edge profiles, pattern layout and breakage allowance. As a purely illustrative calculation, adding 10% to 132 sq ft gives 145.2 sq ft; this is not a recommended universal allowance. Ask the fabricator for a cutting plan and a realistic required quantity." },
      { type: "heading", text: "What to include with an enquiry" },
      { type: "list", items: ["Project location and whether access is by stairs or lift.", "Application: floor, wall, staircase, counter or another surface.", "A dimensioned sketch and photographs of the space.", "Preferred stone, colour, finish and any catalogue references.", "Edges, joints, sink or hob cut-outs and expected pattern matching.", "Target timeline and which services the quote should include."] },
      { type: "callout", title: "Check before fabrication", text: "Treat your sketch as preliminary. Have the installer verify site dimensions, support, joints and cut-outs before material is cut or a final order is placed." }
    ],
    sources: [],
    relatedSlugs: ["buying-natural-stone", "marble-vs-granite"],
  },
  {
    slug: "buying-natural-stone",
    cover: {src:"/guides/buying-natural-stone.webp",alt:"Illustrated stone sample alongside a buyer checklist"},
    title: "Six questions to ask before buying natural stone",
    excerpt: "Learn how to compare trade names, actual slabs, provenance, dimensions, quotation scope and installation requirements.",
    category: "Buyer checklist",
    publishedAt: null, updatedAt: null,
    blocks: [
      { type: "paragraph", text: "Buying natural stone is a little different from choosing a manufactured tile. Two pieces may have different mineral patterns, veins and colours. A trade name alone does not tell you everything about the material’s composition, performance or source." },
      { type: "heading", text: "1. What exactly is the material?" },
      { type: "paragraph", text: "Ask the supplier to identify the stone by its trade name and material category. Commercial classification is not always the same as geological classification, so request property information relevant to your intended use rather than relying only on the label." },
      { type: "heading", text: "2. Where was it quarried and processed?" },
      { type: "paragraph", text: "Distinguish the source of the raw block from the city where it was cut, finished, stocked or sold. Ask for available supplier documentation if origin is important to you. Colour and veining alone are not reliable proof of geographic provenance." },
      { type: "heading", text: "3. Which actual slabs will I receive?" },
      { type: "paragraph", text: "Request photographs or inspect the full slabs from the intended batch. Discuss natural variation, direction of veins, any disclosed filling or reinforcement, expected joint alignment and whether sample colour represents the available stock." },
      { type: "heading", text: "4. Are dimensions and finish appropriate?" },
      { type: "paragraph", text: "Confirm usable dimensions, thickness, finish, edge treatment and allowable variation. For structural, wet or exterior applications, get a competent professional to specify the installation and relevant test requirements." },
      { type: "heading", text: "5. What is included in the quote?" },
      { type: "list", items: ["Material quantity and rate basis.", "Cutting, finishing and edge work, if included.", "Delivery, unloading, access and fitting.", "Taxes, exclusions, replacement terms and payment schedule."] },
      { type: "heading", text: "6. How should this surface be maintained?" },
      { type: "paragraph", text: "Ask for care instructions and the recommended approach to sealants, stains and repair. Confirm responsibilities and any agreed warranty or replacement terms in writing; do not infer them from a sample or catalogue listing." },
      { type: "callout", title: "Bring the project context", text: "A sketch, lighting references and intended use help the seller and installer compare material options meaningfully." }
    ],
    sources: [dimension, standards, { label: "Natural Stone Institute — Scientific versus commercial stone definitions", href: "https://www.naturalstoneinstitute.org/stoneprofessionals/varieties/definition/" }],
    relatedSlugs: ["measure-for-stone-quotation", "stone-finishes"],
  },
];

export const findSeedGuide = (slug: string) => seedGuides.find((guide) => guide.slug === slug);
