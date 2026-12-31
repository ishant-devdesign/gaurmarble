import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
const origin='http://127.0.0.1:54322';
const fixture='http://127.0.0.1:54321';
const email='admin@example.invalid';

test('admin magic-link accepts Enter and click, validates email and deduplicates sends', {skip:!process.env.GAUR_PLAYWRIGHT_MODULE,timeout:90000},async()=>{
 const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','54322'],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:fixture,NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture-anon',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
 let logs='';app.stdout.on('data',x=>logs+=x);app.stderr.on('data',x=>logs+=x);
 const {chromium}=await import(process.env.GAUR_PLAYWRIGHT_MODULE);
 const browser=await chromium.launch({executablePath:process.env.GAUR_CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-background-networking']});
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+'/admin')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
  for(const method of ['enter','click']){
   const context=await browser.newContext({viewport:{width:1280,height:800}});
   let authorizations=0,otp=0,allowed=false,fail=false;
   await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    const answer=(data,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,GET,OPTIONS'},body:JSON.stringify(data)});
    if(url.pathname==='/api/admin/auth/check'){
      authorizations++;assert.equal(request.postDataJSON().email,email);
      await new Promise(r=>setTimeout(r,200));
      return answer({authorized:allowed},fail?503:200);
    }
    if(url.pathname==='/auth/v1/otp'){
      if(request.method()==='OPTIONS')return answer({});
      otp++;assert.equal(request.postDataJSON().email,email);return answer({});
    }
    if(url.origin===origin)return route.continue();
    return route.abort();
   });
   const page=await context.newPage();await page.goto(origin+'/admin');
   const field=page.getByRole('textbox',{name:'Email ID'});const button=page.getByRole('button',{name:'Login with Link'});
   await field.waitFor();
   await field.fill('invalid');await field.press('Enter');await page.waitForTimeout(150);assert.equal(authorizations,0);
   await field.fill(email);await field.press('Enter');await page.getByText('This email is not authorized to access the admin panel.',{exact:true}).waitFor();assert.equal(otp,0);
   await page.getByRole('button',{name:'OK',exact:true}).click();
   await button.waitFor();allowed=true;fail=true;
   await field.press('Enter');await page.getByText('Unable to request your login link. Please try again.',{exact:true}).waitFor();assert.equal(otp,0);
   await page.getByRole('button',{name:'OK',exact:true}).click();
   fail=false;await button.waitFor();
   if(method==='enter'){await field.press('Enter');await page.keyboard.press('Enter');await page.keyboard.press('Enter');}
   else await button.click();
   await page.getByRole('button',{name:'Link sent'}).waitFor();assert.equal(authorizations,3);assert.equal(otp,1);
   await page.getByRole('button',{name:'OK',exact:true}).click();
   await page.getByText('Enter code from your email',{exact:true}).waitFor();
   assert.ok(await field.isDisabled());await context.close();
  }
 }catch(error){throw new Error(`${error.message}\n${logs}`);}finally{await browser.close();app.kill('SIGTERM');}
});
