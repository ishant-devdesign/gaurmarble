/** In-memory, short-lived data cache for one mounted admin inventory view.
 * Never persisted and never shared between sessions. Every network request uses
 * the existing authenticated endpoint; mutations/filters invalidate everything.
 */
export class PageCache<T> {
  private pages = new Map<string,{value:T;expires:number}>();
  private pending = new Map<string,{controller:AbortController;promise:Promise<T>}>();
  private max:number;private ttl:number;private now:()=>number;
  constructor(max=6,ttl=30_000,now=()=>Date.now()){this.max=max;this.ttl=ttl;this.now=now;}
  peek(key:string):T|undefined {
    const entry=this.pages.get(key);
    if(!entry)return undefined;
    if(entry.expires<=this.now()){this.pages.delete(key);return undefined;}
    this.pages.delete(key);this.pages.set(key,entry);
    return entry.value;
  }
  get(key:string,load:(signal:AbortSignal)=>Promise<T>):Promise<T>{
    const cached=this.peek(key);
    if(cached!==undefined)return Promise.resolve(cached);
    const existing=this.pending.get(key);if(existing)return existing.promise;
    const controller=new AbortController();
    const promise=Promise.resolve().then(()=>load(controller.signal)).then(value=>{
      if(!controller.signal.aborted){
        this.pages.set(key,{value,expires:this.now()+this.ttl});
        while(this.pages.size>this.max)this.pages.delete(this.pages.keys().next().value!);
      }
      return value;
    }).finally(()=>{
      if(this.pending.get(key)?.controller===controller)this.pending.delete(key);
    });
    this.pending.set(key,{controller,promise});
    return promise;
  }
  keepPending(keys:string[]){
    const keep=new Set(keys);
    for(const [key,entry] of this.pending)if(!keep.has(key)){entry.controller.abort();this.pending.delete(key);}
  }
  invalidate(){
    this.keepPending([]);
    this.pages.clear();
  }
}
