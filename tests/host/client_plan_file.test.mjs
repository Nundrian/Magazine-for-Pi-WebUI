import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const dir=process.env.JSDOM_DIR;
const model={id:'fixture/model-a',provider:'fixture',thinking_levels:['off','high']};
const plan={schema_version:'1.0',workflow_name:'Two steps',cartridge_ids:['a','b'],
  cartridge_models:{a:model.id,b:model.id},rationale:{}};
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));};

async function setup(value=plan,{load=true}={}){
  const {JSDOM}=await import(pathToFileURL(path.join(dir,'lib/api.js')));
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/',pretendToBeVisual:true});
  for(const key of ['window','document','localStorage','getComputedStyle','Event','HTMLElement'])
    globalThis[key]=key==='window'?dom.window:dom.window[key];
  globalThis.CSS={escape:s=>s};
  const models=[...new Set(Object.values(value.cartridge_models))].map(id=>({...model,id}));
  const rpc={catalogue:{models,tools:[]},library:{projects:{workflows:[]}},view_state:{},
    runs:{runs:[],scheduler:{mode:'sequential'}},scheduler:{mode:'sequential'},
    validate:{valid:true,name:value.workflow_name,document:{schema_version:'1.0',
      cartridges:value.cartridge_ids.map(id=>({id,job_type:'work',prompt:'Synthetic bounded task'}))},protocol:{}}};
  const state={calls:[],respond:()=>({plan:value})};
  globalThis.fetch=async(_url,init)=>{
    const {action,data}=JSON.parse(init.body);state.calls.push({action,data});
    try{
      const result=action==='model_plan'?await state.respond(data):rpc[action];
      return new Response(JSON.stringify({ok:true,result}),{headers:{'content-type':'application/json'}});
    }catch(error){return new Response(JSON.stringify({ok:false,error:error.message}),{headers:{'content-type':'application/json'}});}
  };
  const {default:magazine}=await import('../../magazine-pi/client/entry.mjs');
  const unmount=magazine.mount(document.getElementById('root'));
  const q=id=>document.querySelector(`[data-id="${id}"]`);
  await settle();
  if(load){q('validate').click();await settle();}
  return {q,state,upload(file){Object.defineProperty(q('plan-file'),'files',{configurable:true,value:[file]});q('plan-file').dispatchEvent(new Event('change'));},
    selections:()=>[...q('cartridges').querySelectorAll('select[data-cartridge]')].map(s=>s.value),
    close(){unmount();dom.window.close();}};
}
const file=(value=plan,extra={})=>({name:'model-assignments.json',size:100,text:async()=>JSON.stringify(value),...extra});
const noRun=state=>assert.equal(state.calls.some(c=>['prepare','start','recover'].includes(c.action)),false);

test('selecting JSON checks and fills every model without Prepare or Start',{skip:!dir},async()=>{
  const v=await setup();try{
    assert.equal(v.q('plan-box').open,true);
    assert.equal(v.q('brief-consent').checked,false);
    v.upload(file(plan,{text:async()=> '\uFEFF'+JSON.stringify(plan)}));await settle();
    assert.deepEqual(v.selections(),[model.id,model.id]);
    assert.equal(v.q('individual').checked,true);
    assert.match(v.q('plan-state').textContent,/Applied 2 model assignments/);
    assert.equal(v.state.calls.filter(c=>c.action==='model_plan').length,2);
    assert.equal(v.q('plan-file').value,'');
    noRun(v.state);
  }finally{v.close();}
});

test('bad JSON or unavailable models leave selections unchanged and allow same-file retry',{skip:!dir},async()=>{
  const v=await setup();try{
    const before=v.selections();v.state.respond=()=>{throw new Error('Choose an exact available Pi model for a');};
    v.upload(file());await settle();
    assert.deepEqual(v.selections(),before);
    assert.match(v.q('plan-state').textContent,/Assignments were not loaded.*exact available/);
    assert.equal(v.q('plan-apply').disabled,true);
    v.state.respond=()=>({plan});v.upload(file());await settle();
    assert.deepEqual(v.selections(),[model.id,model.id]);noRun(v.state);
  }finally{v.close();}
});

test('oversized or unreadable files and missing workflow explain the error',{skip:!dir},async()=>{
  const v=await setup(plan,{load:false});try{
    v.upload(file());await settle();assert.match(v.q('plan-state').textContent,/Load the matching workflow first/);
    v.q('validate').click();await settle();
    v.upload(file(plan,{size:128*1024+1}));await settle();assert.match(v.q('plan-state').textContent,/exceeds 128 KiB/);
    v.upload(file(plan,{text:async()=>{throw new Error('File read failed');}}));await settle();
    assert.match(v.q('plan-state').textContent,/File read failed/);
    assert.equal(v.state.calls.filter(c=>c.action==='model_plan').length,0);noRun(v.state);
  }finally{v.close();}
});

test('editing JSON while a file is being read discards the late file',{skip:!dir},async()=>{
  const v=await setup();try{
    let finish;v.upload(file(plan,{text:()=>new Promise(resolve=>finish=resolve)}));
    v.q('plan-json').value='newer text';v.q('plan-json').dispatchEvent(new Event('input'));
    finish(JSON.stringify(plan));await settle();
    assert.equal(v.q('plan-json').value,'newer text');
    assert.equal(v.state.calls.filter(c=>c.action==='model_plan').length,0);noRun(v.state);
  }finally{v.close();}
});

test('switching workflow while validation is pending cannot apply the file',{skip:!dir},async()=>{
  const v=await setup();try{
    let finish;v.state.respond=()=>new Promise(resolve=>finish=resolve);
    v.upload(file());await settle();
    v.q('validate').click();await settle();
    finish({plan});await settle();
    assert.deepEqual(v.selections(),['','']);
    assert.equal(v.state.calls.filter(c=>c.action==='model_plan').length,1);noRun(v.state);
  }finally{v.close();}
});

test('catalogue rejection on Apply remains atomic',{skip:!dir},async()=>{
  const v=await setup();try{
    let calls=0;v.state.respond=()=>{if(++calls===2)throw new Error('Model no longer available');return {plan};};
    v.upload(file());await settle();
    assert.deepEqual(v.selections(),['','']);
    assert.match(v.q('plan-state').textContent,/Model no longer available/);
    assert.equal(v.q('plan-file').disabled,false);noRun(v.state);
  }finally{v.close();}
});

test('provided Gaia file fills all 127 assignments',{skip:!dir||!process.env.ASSIGNMENTS_FIXTURE},async()=>{
  const raw=await readFile(process.env.ASSIGNMENTS_FIXTURE,'utf8'),value=JSON.parse(raw);
  const v=await setup(value);try{
    v.upload(file(value,{name:path.basename(process.env.ASSIGNMENTS_FIXTURE),size:Buffer.byteLength(raw),text:async()=>raw}));await settle();
    assert.equal(value.cartridge_ids.length,127);
    assert.deepEqual(v.selections(),value.cartridge_ids.map(id=>value.cartridge_models[id]));
    assert.match(v.q('plan-state').textContent,/Applied 127 model assignments/);noRun(v.state);
  }finally{v.close();}
});
