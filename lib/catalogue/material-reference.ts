/**
 * Small, offline reference library from the Natural Stone Institute's stone
 * variety pages, checked 31 December 2026. Summaries are original paraphrases.
 * No external search or image upload is performed by this library; it never identifies a particular slab.
 */
export type MaterialReference = {
  key: string;
  name: string;
  summary: string;
  publicNote: string;
  href: string;
};

const NSI="https://www.naturalstoneinstitute.org";
const marble=NSI+"/designprofessionals/varieties/marble/";
const limestone=NSI+"/designprofessionals/varieties/limestone/";
const sandstone=NSI+"/designprofessionals/varieties/sandstone/";
const slate=NSI+"/consumers/varieties/slate/";

const references: MaterialReference[] = [
  {key:"marble",name:"Marble",href:marble,
    summary:"Marble is commonly considered for floors, wall finishes, and architectural accents. Many true marbles contain calcite, which can be affected by mild acids.",
    publicNote:"For material background, the Natural Stone Institute describes marble as a common choice for architectural finishes. Many true marbles need particular care around acids, so confirm the specification for this slab."},
  {key:"granite",name:"Granite",href:NSI+"/stoneprofessionals/varieties/granite/",
    summary:"Granite is commonly chosen for floors, worktops and cladding. Many granites have good resistance to wear and scratches, but the actual stone, finish and installation determine its performance.",
    publicNote:"The Natural Stone Institute notes granite is widely used for worktops, flooring and cladding, and many granites resist abrasion well. Discuss the characteristics and intended application of this particular stone before specifying it."},
  {key:"onyx",name:"Onyx",href:marble,
    summary:"Decorative onyx in the dimension-stone trade is often discussed for its colour and, in many varieties, translucency. It can be sensitive to chemical and abrasive exposure.",
    publicNote:"The Natural Stone Institute discusses decorative onyx for its visual appeal. Characteristics such as translucency and care requirements vary, so inspect this particular material."},
  {key:"serpentine",name:"Serpentine",href:marble,
    summary:"Serpentine can resemble marble while having a different mineral composition. It is discussed as a separate architectural stone category.",
    publicNote:"The Natural Stone Institute distinguishes serpentine from true marble despite their sometimes similar appearance. Check the actual product details before specifying this stone."},
  {key:"limestone",name:"Limestone",href:limestone,
    summary:"Limestone has a long history in architectural cladding and carved details. Different varieties have different absorption and care requirements, especially for certain countertop or paving uses.",
    publicNote:"The Natural Stone Institute describes limestone in architectural cladding and carved features. Limestone varieties differ, so confirm the appropriate finish and specifications for this stone."},
  {key:"travertine",name:"Travertine",href:limestone,
    summary:"Travertine is a variety of limestone, valued for its characteristic appearance. The material has historically been used in architectural and decorative settings.",
    publicNote:"The Natural Stone Institute identifies travertine as a type of limestone used in architectural settings. Confirm the actual stone, finish, and project requirements."},
  {key:"dolomite",name:"Dolomitic limestone",href:limestone,
    summary:"Dolomitic limestone has a different carbonate composition from many other limestones. Its characteristics depend on the actual material.",
    publicNote:"The Natural Stone Institute discusses dolomitic limestone separately because of its carbonate composition. Review the specifications of this particular product."},
  {key:"sandstone",name:"Sandstone",href:sandstone,
    summary:"Sandstone is made of sand-sized grains joined by a cementing material. Exterior cladding and architectural stonework are common uses for some varieties; not every variety is suitable for every setting.",
    publicNote:"The Natural Stone Institute describes sandstone in architectural cladding and related stonework. Its suitability depends on the particular variety and project requirements."},
  {key:"quartzite",name:"Quartzite",href:sandstone,
    summary:"Quartzite is a metamorphic rock formed from sandstone. It is discussed in a broad range of dimension-stone uses, but this does not verify individual trade-named products.",
    publicNote:"The Natural Stone Institute describes quartzite as metamorphosed sandstone with a broad range of dimension-stone uses. Confirm the characteristics of this particular stone before choosing an application."},
  {key:"slate",name:"Slate",href:slate,
    summary:"Slate has a layered structure that can allow it to be split into sheets. Flooring, counters and roofing are among traditional uses of certain varieties.",
    publicNote:"The Natural Stone Institute describes slate in traditional uses including flooring and roofing. Review the individual product and finish for your project."},
  {key:"soapstone",name:"Soapstone",href:slate,
    summary:"Soapstone is used in some architectural contexts, including counters and hearth surrounds. Its surface characteristics differ from harder stone categories.",
    publicNote:"The Natural Stone Institute discusses soapstone in surfaces such as counters and hearth surrounds. Confirm the correct specifications and care requirements for this product."},
];

const aliases: Record<string,string> = {
  marble:"marble", granite:"granite", onyx:"onyx", serpentine:"serpentine",
  limestone:"limestone", travertine:"travertine", dolomite:"dolomite",
  "dolomitic limestone":"dolomite", sandstone:"sandstone", quartzite:"quartzite",
  slate:"slate", soapstone:"soapstone",
};
const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
function byKey(key:string|undefined){return references.find(reference=>reference.key===key)??null;}

export type ReferenceMatch={reference:MaterialReference; basis:"confirmed-type"|"name-hint"};

/** Exact existing material labels can supply a confirmed category. Name words
 * only provide a reading suggestion; they never establish the type of a slab. */
export function findMaterialReference(title:string, confirmedMaterialNames:string[], conflict=false):ReferenceMatch|null {
  if(conflict||confirmedMaterialNames.length>1)return null;
  let name=" "+normalize(title)+" ";
  const matches=new Set<string>();
  // Handle compound aliases before shorter contained labels.
  for(const alias of Object.keys(aliases).sort((a,b)=>b.length-a.length)){
    if(name.includes(" "+alias+" ")){
      matches.add(aliases[alias]);
      name=name.replaceAll(" "+alias+" "," ");
    }
  }
  if(confirmedMaterialNames.length===1){
    const reference=byKey(aliases[normalize(confirmedMaterialNames[0])]);
    // Do not add a material note when even the known words in the title
    // conflict with the selected type.
    return reference&&(!matches.size||(matches.size===1&&matches.has(reference.key)))?{reference,basis:"confirmed-type"}:null;
  }
  if(matches.size!==1)return null;
  const reference=byKey([...matches][0]);
  return reference?{reference,basis:"name-hint"}:null;
}

export function appendMaterialNote(description:string, match:ReferenceMatch|null):string {
  if(match?.basis!=="confirmed-type")return description;
  const note=match.reference.publicNote;
  const text=description.trim();
  return text.includes(note)?text:[text,note].filter(Boolean).join(" ");
}
export function removeMaterialNote(description:string, match:ReferenceMatch|null):string{
  return match?description.replace(match.reference.publicNote,"").trim():description;
}
