import type {TagGroup} from "./photo-assist";
const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
/** Exact taxonomy words only; names in manually reviewed text are still candidates,
 * not verified facts. Never map a page title or provider entity to an asserted tag. */
export function reviewedReferenceTags(name:string,description:string,groups:TagGroup[]){
 const text=" "+normalize(name+" "+description)+" ";
 return groups.flatMap(group=>group.tags.filter(tag=>{
   const label=normalize(tag.name);
   return label.length>=2&&text.includes(" "+label+" ");
 }).map(tag=>({id:tag.id,name:tag.name,groupId:group.id,group:group.name}))).slice(0,15);
}
