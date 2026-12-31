export const MAX_STONE_PHOTOS=6;
export const STONE_IMAGE_LIMIT=1024*1024;
export type GalleryBase={cover:string|null;urls:string[]};
export type GalleryPhoto={key:string;url:string;file?:File;fingerprint?:string};
export function galleryUrls(cover:string|null|undefined,urls:unknown):string[]{
 const items=[cover,...(Array.isArray(urls)?urls:[])];
 return [...new Set(items.filter((value):value is string=>typeof value==='string'&&value.length>0))].slice(0,MAX_STONE_PHOTOS);
}
export function galleryBase(raw:{image_url?:unknown;catalogue_entry_gallery?:unknown}):GalleryBase {
 const relation=Array.isArray(raw.catalogue_entry_gallery)?raw.catalogue_entry_gallery[0]:raw.catalogue_entry_gallery;
 const urls=relation&&typeof relation==='object'&&'photo_urls' in relation&&Array.isArray(relation.photo_urls)?relation.photo_urls.filter((v:unknown):v is string=>typeof v==='string'):[];
 return {cover:typeof raw.image_url==='string'?raw.image_url:null,urls};
}
export function storedGalleryPhotos(base:GalleryBase):GalleryPhoto[]{return galleryUrls(base.cover,base.urls).map(url=>({key:url,url}));}
export function chooseCover(photos:GalleryPhoto[],key:string){const photo=photos.find(p=>p.key===key);return photo?[photo,...photos.filter(item=>item.key!==key)]:photos;}
export function moveGalleryPhoto(photos:GalleryPhoto[],key:string,direction:-1|1){
 const index=photos.findIndex(photo=>photo.key===key),target=index+direction;
 // The starred photo stays first; reordering is only for additional photos.
 if(index<1||target<1||target>=photos.length)return photos;
 const next=[...photos];[next[index],next[target]]=[next[target],next[index]];return next;
}
export function galleryPhotoPath(entryId:string,hash:string){return `catalogue/${entryId.toLowerCase()}/gallery/${hash}.jpg`;}
export function ownedGalleryUrl(value:string,entryId:string,origin:string):boolean {
 try{const url=new URL(value),expected=new URL(origin);return value===url.href&&url.origin===expected.origin&&!url.username&&!url.password&&!url.search&&!url.hash&&new RegExp(`^/storage/v1/object/public/catalogue-images/catalogue/${entryId.toLowerCase()}/gallery/[0-9a-f]{64}\\.jpg$`).test(url.pathname);}catch{return false;}
}
export function samePhotoUrls(left:readonly string[],right:readonly string[]){return left.length===right.length&&left.every((url,i)=>url===right[i]);}
export type GalleryCheckpoint={base:GalleryBase;uploaded:Map<string,string>};
/** Each image uploads once per editor, even when the final save must be retried.
 * Old image references are not changed until every image is uploaded and the
 * DB compare-and-set commits. */
export async function savePhotoGallery(entryId:string,photos:readonly GalleryPhoto[],checkpoint:GalleryCheckpoint,ops:{upload:(entryId:string,file:File)=>Promise<string>;commit:(entryId:string,base:GalleryBase,urls:string[])=>Promise<void>}) {
 if(photos.length<1||photos.length>MAX_STONE_PHOTOS)throw new Error('Choose 1–6 photos');
 const saved:string[]=[];
 for(const photo of photos){
   let url=photo.file?checkpoint.uploaded.get(photo.key):photo.url;
   if(!url&&photo.file){url=await ops.upload(entryId,photo.file);checkpoint.uploaded.set(photo.key,url);}
   if(!url||url.startsWith('blob:')||saved.includes(url))throw new Error('Duplicate or invalid photo. Remove the duplicate and retry.');
   saved.push(url);
 }
 if(!samePhotoUrls(saved,galleryUrls(checkpoint.base.cover,checkpoint.base.urls))){
   await ops.commit(entryId,checkpoint.base,saved);
   checkpoint.base={cover:saved[0],urls:saved};
 }
 return saved;
}
