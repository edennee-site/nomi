/** The app's service and the Telegram bot, both real, joined by private bindings
 * in Cloudflare's runtime. Telegram itself is a stand-in. Запуск: npm i miniflare, затем node tests/server/appline.mjs server */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';import {randomUUID} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions,Response as MfResponse} from 'miniflare';
const dir=process.argv[2],calls=[];let mid=500,down=false;const jpeg=Buffer.concat([Buffer.from([255,216,255,224]),Buffer.alloc(60000,7)]);
const outboundService=async r=>{const u=new URL(r.url);assert.equal(u.hostname,'api.telegram.org');if(u.pathname.startsWith('/file/'))return new MfResponse(jpeg);const method=u.pathname.split('/').at(-1),type=r.headers.get('content-type')??'';const b=type.includes('json')?await r.json():Object.fromEntries(await r.formData());calls.push([method,b]);return MfResponse.json(down?{ok:false}:{ok:true,result:method==='getFile'?{file_path:'photos/1.jpg'}:{message_id:++mid}})};
// The service end is recorded by a thin stand-in around the real entrance name.
const app=`let got=[],status=200;export const SupportReplies={async fetch(r){got.push({path:new URL(r.url).pathname,body:await r.json()});return new Response('{}',{status})}};export default {async fetch(r,e){const u=new URL(r.url);if(u.pathname==='/got')return Response.json(got);if(u.pathname==='/status'){status=+u.searchParams.get('s');return new Response('')}return e.NOMI_BOT.fetch('https://nomi/app-support',{method:'POST',body:await r.text()})}}`;
const common={compatibilityDate:'2026-11-01'};
const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[
 {name:'nomi',...common,modules:[{type:'ESModule',path:'worker.js',contents:readFileSync(join(dir,'worker.js'),'utf8')},{type:'ESModule',path:'texts.js',contents:readFileSync(join(dir,'texts.js'),'utf8')}],d1Databases:{DB:randomUUID()},bindings:{BOT_TOKEN:'t',WEBHOOK_SECRET:'s',APP_URL:'https://a/',OWNER_IDS:'1',ALERT_IDS:'1',ADMIN_IDS:'1'},serviceBindings:{APP:{name:'nomi-native-staging',entrypoint:'SupportReplies'}},outboundService},
 {name:'nomi-native-staging',...common,modules:true,script:app,serviceBindings:{NOMI_BOT:{name:'nomi',entrypoint:'AppSupport'}}}]}));
try{
 const bot=await mf.getWorker('nomi'),svc=await mf.getWorker('nomi-native-staging'),ticket='sum_yTicket0000000001';
 const got=async()=>(await svc.fetch('https://x/got')).json(),say=m=>bot.fetch('https://x/bot',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'s'},body:JSON.stringify({update_id:1,message:{message_id:++mid,chat:{id:1,type:'private'},from:{id:1,first_name:'O'},...m}})});
 const tell=async b=>{const r=await svc.fetch('https://x/tell',{method:'POST',body:JSON.stringify({ticket,number:'4821',...b})});return [r.status,await r.text()]};
 assert.deepEqual(await tell({text:'Не <b>открывается</b>'}),[200,'{"ok":true}']);const first=mid;
 assert.equal(calls[0][0],'sendMessage');assert.equal(calls[0][1].text,'💬 Обращение №4821 · из приложения\n\nНе <b>открывается</b>');
 assert.deepEqual(await tell({photo:jpeg.toString('base64')}),[200,'{"ok":true}']);const pic=mid;assert.equal(calls.at(-1)[0],'sendPhoto');assert.equal(calls.at(-1)[1].photo.size,jpeg.length);
 assert.equal((await tell({ticket:'x'}))[0],400);
 await say({text:'Обнови приложение',reply_to_message:{message_id:first}});let g=await got();assert.equal(g.length,1);assert.equal(g[0].path,'/internal/telegram/replies');assert.equal(g[0].body.ticket,ticket);assert.equal(g[0].body.text,'Обнови приложение');assert.match(g[0].body.operation,/^[A-Za-z0-9_-]{16,60}$/);assert.equal(calls.at(-1)[0],'setMessageReaction');
 await say({photo:[{file_id:'a',width:320,height:640,file_size:9000},{file_id:'b',width:600,height:1280,file_size:60000},{file_id:'c',width:1200,height:2560,file_size:200000}],caption:'Вот',reply_to_message:{message_id:pic}});g=await got();assert.equal(g.length,2);assert.equal(g[1].body.photo,jpeg.toString('base64'));assert.equal(g[1].body.text,'Вот');assert.equal(calls.filter(c=>c[0]==='getFile').at(-1)[1].file_id,'b');
 await say({voice:{file_id:'v'},reply_to_message:{message_id:first}});assert.match(calls.at(-1)[1].text,/только текст или фото/);assert.equal((await got()).length,2);
 await svc.fetch('https://x/status?s=404');await say({text:'ау',reply_to_message:{message_id:first}});assert.match(calls.at(-1)[1].text,/удалил аккаунт/);
 await svc.fetch('https://x/status?s=503');await say({text:'ау',reply_to_message:{message_id:first}});assert.match(calls.at(-1)[1].text,/ещё раз/);
 await say({text:'?',reply_to_message:{message_id:3}});assert.match(calls.at(-1)[1].text,/кому ответить/); // the bot's own rule stays
 assert.equal((await bot.fetch('https://x/app-support',{method:'POST',body:'{}'})).status,401); // not reachable from outside
 // Closing: the button at the head, only for the owner, and gone afterwards.
 await svc.fetch('https://x/status?s=200');const T2={ticket:'secondTicket00000002',ordinal:3,number:'5150'};
 assert.equal((await tell({...T2,text:'Раз'}))[0],200);const head2=mid;assert.equal(calls.at(-1)[1].reply_markup.inline_keyboard[0][0].callback_data,'ac:3:5150');
 await tell({...T2,text:'Два'});assert.equal(calls.at(-1)[1].reply_markup,undefined);await tell({...T2,ordinal:4,first:true,photo:jpeg.toString('base64')});assert.match(calls.at(-1)[1].reply_markup,/ac:4:5150/);
 const press=(from,data='ac:3:5150')=>bot.fetch('https://x/bot',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'s'},body:JSON.stringify({update_id:2,callback_query:{id:'q',from:{id:from},data,message:{message_id:head2,chat:{id:1}}}})});
 let n=(await got()).length;await press(5);assert.equal((await got()).length,n);
 await press(1);g=await got();assert.equal(g.length,n+1);assert.deepEqual([g.at(-1).body.close,g.at(-1).body.ticket],[3,T2.ticket]);assert.match(g.at(-1).body.operation,/^[A-Za-z0-9_-]{16,60}$/);assert.match(calls.at(-1)[1].text,/№5150 закрыто/);assert.equal(calls.at(-2)[0],'editMessageReplyMarkup');
 await svc.fetch('https://x/status?s=409');await say({text:'ау',reply_to_message:{message_id:head2}});assert.match(calls.at(-1)[1].text,/уже закрыто/);
 down=true;assert.deepEqual(await tell({text:'x'}),[200,'{"ok":false}']);
 console.log('bot line PASS');
}finally{await mf.dispose()}
