export const requiredGroups = ["Color","Thickness","Finish","Stone Type"] as const;
type Group = {id:string; name:string; slug?:string|null; tags:{id:string;name?:string}[]};
function normalize(value:string){return value.toLowerCase().replace(/[^a-z0-9]/g,"").replace(/^colour$/,"color");}
export function missingRequiredGroups(groups:Group[], ids:string[]) {
  const selected=new Set(ids);
  return requiredGroups.filter(required=>{
    const wanted=normalize(required);
    return !groups.some(group=>(normalize(group.name)===wanted||normalize(group.slug??"")===wanted)&&group.tags.some(tag=>selected.has(tag.id)));
  });
}
export function invalidTagIds(groups:Group[],ids:string[]){
 const allowed=new Set(groups.flatMap(group=>group.tags.map(tag=>tag.id)));
 return ids.filter(id=>!allowed.has(id));
}
export function newlyMissingGroups(groups:Group[],before:string[],after:string[]){
 const old=new Set(missingRequiredGroups(groups,before));
 return missingRequiredGroups(groups,after).filter(group=>!old.has(group));
}

/** Keep the required stone facts first in the editor without changing taxonomy or validation. */
export function requiredGroupLabel(group:Pick<Group,"name"|"slug">){
  return requiredGroups.find(required=>normalize(group.name)===normalize(required)||normalize(group.slug??"")===normalize(required))??null;
}
export function orderEntryTagGroups<T extends Group>(groups:readonly T[]):T[]{
  const order=["Stone Type","Color","Finish","Thickness"];
  return groups.map((group,index)=>({group,index,kind:requiredGroupLabel(group)})).sort((a,b)=>
    (a.kind?order.indexOf(a.kind):order.length)-(b.kind?order.indexOf(b.kind):order.length)||a.index-b.index
  ).map(item=>item.group);
}
