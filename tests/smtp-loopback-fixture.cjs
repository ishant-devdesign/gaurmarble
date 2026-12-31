// TEST-ONLY preload. Never imported by the application or production build.
// Exact synthetic provider hostname maps to a local TLS SMTP fixture, not the internet.
const dns=require("node:dns"),tls=require("node:tls");
if(process.env.NEXT_PUBLIC_SUPABASE_URL!=="http://127.0.0.1:54321"||process.env.SUPABASE_SERVICE_ROLE_KEY!=="test-only")throw Error("SMTP fixture requires the synthetic loopback database");
const host="smtp.gmail.com";
const resolve4=dns.Resolver.prototype.resolve4,lookup=dns.lookup;
dns.Resolver.prototype.resolve4=function(name,...args){if(name===host){const cb=args.at(-1);return queueMicrotask(()=>cb(null,["127.0.0.1"]))}return resolve4.call(this,name,...args)};
dns.lookup=function(name,options,cb){if(name===host){if(typeof options==="function"){cb=options;options={}}return queueMicrotask(()=>options?.all?cb(null,[{address:"127.0.0.1",family:4}]):cb(null,"127.0.0.1",4))}return lookup.apply(this,arguments)};
const connect=tls.connect;
tls.connect=function(options,...args){
 if(options&&typeof options==="object"&&options.servername===host){
  if(options.host!=="127.0.0.1"||Number(options.port)!==465||options.rejectUnauthorized!==true||options.minVersion!=="TLSv1.2")throw Error("Expected verified provider TLS transport before fixture mapping");
  return connect.call(this,{...options,host:"127.0.0.1",port:54323},...args);
 }
 return connect.apply(this,arguments);
};
