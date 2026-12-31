export type DraftDetails={serialNumber:string;name:string;description:string};
export type DraftCheckpoint<T>={entryId:string|null;uploadedImage:T|null};
export function validSerial(value:string){return /^[A-Z0-9-]{1,80}$/.test(value.trim().toUpperCase());}
export async function publishDraft<T>(checkpoint: DraftCheckpoint<T>, details:DraftDetails, image:T|null, selectedTagIds:string[], ops:{
  create:(details:DraftDetails)=>Promise<string>;update:(id:string,details:DraftDetails)=>Promise<void>;
  upload:(id:string,image:T)=>Promise<void>;tags:(id:string,ids:string[])=>Promise<void>;publish:(id:string)=>Promise<void>;
  onDraft?:(id:string)=>void;
}) {
  let id=checkpoint.entryId;
  if(!id){id=await ops.create(details);checkpoint.entryId=id;ops.onDraft?.(id);}
  else await ops.update(id,details);
  if(image&&checkpoint.uploadedImage!==image){await ops.upload(id,image);checkpoint.uploadedImage=image;}
  await ops.tags(id,selectedTagIds);
  await ops.publish(id);
  return id;
}
