// DOM-level checks of Set up → Model assignments (jsdom, scripted; not a real browser).
// Run: JSDOM_DIR=<node_modules/jsdom> node --test tests/host/client_plan_file.test.mjs
// Optional real files: ASSIGNMENTS_FIXTURE=<file.json>[<path delimiter><file.json>…]
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const dir=process.env.JSDOM_DIR;
const model={id:'fixture/model-a',provider:'fixture',thinking_levels:['off','high']};
const plan={schema_version:'1.0',workflow_name:'Two steps',cartridge_ids:['a','b'],
  cartridge_models:{a:model.id,b:model.id},rationale:{}};
const settle=async()=>{for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));};

async function setup(value=plan,{load=true,models,sidecar}={}){
  const {JSDOM}=await import(pathToFileURL(path.join(dir,'lib/api.js')));
  const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost/',pretendToBeVisual:true});
  for(const key of ['window','document','localStorage','getComputedStyle','Event','HTMLElement'])
    globalThis[key]=key==='window'?dom.window:dom.window[key];
  globalThis.CSS={escape:s=>s};
  const ids=models||[...new Set([...Object.values(value.cartridge_models),'fixture/model-z'])];
  const catalogue={models:ids.map(id=>({...model,id})),tools:[]};
  const project={valid:true,name:value.workflow_name,document:{schema_version:'1.0',
    cartridges:value.cartridge_ids.map(id=>({id,job_type:'work',prompt:'Synthetic bounded task'}))},protocol:{}};
  const rpc={catalogue,library:{projects:{workflows:[{workflow_id:'w1',name:value.workflow_name,valid:true,cartridge_count:value.cartridge_ids.length}]}},view_state:{},
    runs:{runs:[],scheduler:{mode:'sequential'}},scheduler:{mode:'sequential'},validate:project,
    preview:{...project,...(sidecar?{model_plan:sidecar}:{})}};
  const state={calls:[],respond:()=>({plan:value}),rpc};
  globalThis.fetch=async(_url,init)=>{
    const {action,data}=JSON.parse(init.body);state.calls.push({action,data});
    try{
      const result=action==='model_plan'?await state.respond(data):rpc[action];
      return new Response(JSON.stringify({ok:true,result}),{headers:{'content-type':'application/json'}});
    }catch(error){return new Response(JSON.stringify({ok:false,error:error.message}),{headers:{'content-type':'application/json'}});}
  };
  const {default:magazine}=await import('../../magazine-pi/client/entry.mjs?'+Math.random());
  const unmount=magazine.mount(document.getElementById('root'));
  const q=id=>document.querySelector(`[data-id="${id}"]`);
  await settle();
  if(load==='project'){q('projects').value='w1';q('projects').dispatchEvent(new Event('change'));q('load-workflow').click();await settle();}
  else if(load){q('validate').click();await settle();}
  return {q,state,
    upload(file){Object.defineProperty(q('plan-file'),'files',{configurable:true,value:[file]});q('plan-file').dispatchEvent(new Event('change'));},
    selections:()=>[...q('cartridges').querySelectorAll('select[data-cartridge]')].map(s=>s.value),
    manual(values){q('individual').checked=true;q('individual').dispatchEvent(new Event('change',{bubbles:true}));
      [...q('cartridges').querySelectorAll('select[data-cartridge]')].forEach((s,i)=>{s.value=values[i];});},
    plans:()=>state.calls.filter(c=>c.action==='model_plan').length,
    close(){unmount();dom.window.close();}};
}
const file=(value=plan,extra={})=>({name:'model-assignments.json',size:100,text:async()=>JSON.stringify(value),...extra});
const noRun=state=>assert.equal(state.calls.some(c=>['prepare','start','recover','resume'].includes(c.action)),false);

test('choosing a JSON file assigns every model in one step without Prepare or Start',{skip:!dir},async()=>{
  const v=await setup();try{
    assert.equal(v.q('plan-box').open,true);
    assert.equal(v.q('plan-more').open,false,'optional controls stay out of the main path');
    assert.equal(v.q('plan-embedded').hidden,true);
    v.upload(file(plan,{text:async()=> '﻿'+JSON.stringify(plan)}));await settle();
    assert.deepEqual(v.selections(),[model.id,model.id]);
    assert.equal(v.q('individual').checked,true);
    assert.match(v.q('plan-state').textContent,/^2 of 2 models assigned from model-assignments\.json — all use fixture\/model-a\./);
    assert.ok(v.q('plan-state').classList.contains('ok'));
    assert.equal(v.plans(),1,'one server validation');
    assert.equal(v.q('plan-details').hidden,false);assert.equal(v.q('plan-details').open,false,'details are on request');
    assert.equal(v.q('plan-preview').children.length,2);
    assert.equal(v.q('plan-file').value,'');assert.equal(v.q('plan-file').disabled,false);
    assert.equal(v.q('prepare').disabled,false);
    noRun(v.state);
  }finally{v.close();}
});

test('a rejected file keeps manual choices exactly and the same file can be retried',{skip:!dir},async()=>{
  const v=await setup();try{
    v.manual(['fixture/model-z','']);const before=v.selections();
    v.state.respond=()=>{throw new Error('Choose an exact available Pi model for 1 of 2 cartridges. “x/y” is not in Pi\'s model list (used by 1 cartridge(s): b)');};
    v.upload(file());await settle();
    assert.deepEqual(v.selections(),before);
    assert.match(v.q('plan-state').textContent,/^Nothing was changed\. .*“x\/y” is not in Pi's model list \(used by 1 cartridge\(s\): b\)/);
    assert.ok(v.q('plan-state').classList.contains('error'));
    assert.equal(v.q('plan-file').disabled,false);
    v.state.respond=()=>({plan});v.upload(file());await settle();
    assert.deepEqual(v.selections(),[model.id,model.id]);noRun(v.state);
  }finally{v.close();}
});

test('missing workflow, oversized, unreadable and non-UTF-8 files explain the error without a server call',{skip:!dir},async()=>{
  const v=await setup(plan,{load:false});try{
    v.upload(file());await settle();assert.match(v.q('plan-state').textContent,/Load the matching workflow first/);
    v.q('validate').click();await settle();
    v.upload(file(plan,{size:128*1024+1}));await settle();assert.match(v.q('plan-state').textContent,/129 KiB; assignments files are limited to 128 KiB/);
    v.upload(file(plan,{text:async()=>{throw new Error('File read failed');}}));await settle();
    assert.match(v.q('plan-state').textContent,/could not be read: File read failed/);
    v.upload(file(plan,{arrayBuffer:async()=>new Uint8Array([0x7b,0xff,0xfe,0x7d]).buffer}));await settle();
    assert.match(v.q('plan-state').textContent,/is not UTF-8 text/);
    assert.deepEqual(v.selections(),['','']);assert.equal(v.plans(),0);noRun(v.state);
  }finally{v.close();}
});

test('editing pasted JSON while a file is being read discards the late file',{skip:!dir},async()=>{
  const v=await setup();try{
    let finish;v.upload(file(plan,{text:()=>new Promise(resolve=>finish=resolve)}));
    v.q('plan-json').value='newer text';v.q('plan-json').dispatchEvent(new Event('input'));
    finish(JSON.stringify(plan));await settle();
    assert.equal(v.q('plan-json').value,'newer text');
    assert.equal(v.plans(),0);assert.deepEqual(v.selections(),['','']);noRun(v.state);
  }finally{v.close();}
});

test('switching workflow while validation is pending cannot apply the file',{skip:!dir},async()=>{
  const v=await setup();try{
    let finish;v.state.respond=()=>new Promise(resolve=>finish=resolve);
    v.upload(file());await settle();
    assert.equal(v.q('plan-file').disabled,true,'one file at a time');
    v.q('validate').click();await settle();
    finish({plan});await settle();
    assert.deepEqual(v.selections(),['','']);
    assert.doesNotMatch(v.q('plan-state').textContent,/assigned/);
    assert.equal(v.q('plan-file').disabled,false);
    assert.equal(v.plans(),1);noRun(v.state);
  }finally{v.close();}
});

test('a manual change during validation wins over the file',{skip:!dir},async()=>{
  const v=await setup();try{
    let finish;v.state.respond=()=>new Promise(resolve=>finish=resolve);
    v.upload(file());await settle();
    v.q('shared-model').value='fixture/model-z';v.q('shared-model').dispatchEvent(new Event('change',{bubbles:true}));
    finish({plan});await settle();
    assert.deepEqual(v.selections(),['','']);assert.equal(v.q('shared-model').value,'fixture/model-z');
    assert.match(v.q('plan-state').textContent,/not applied because setup changed/);
    assert.equal(v.q('plan-file').disabled,false);noRun(v.state);
  }finally{v.close();}
});

test('a model Pi accepted but this page lacks refreshes the list once, else changes nothing',{skip:!dir},async()=>{
  const v=await setup(plan,{models:['fixture/model-z']});try{
    v.manual(['fixture/model-z','fixture/model-z']);
    v.upload(file());await settle();
    assert.deepEqual(v.selections(),['fixture/model-z','fixture/model-z']);
    assert.match(v.q('plan-state').textContent,/^Nothing was changed\. .*does not include fixture\/model-a/);
    v.state.rpc.catalogue={models:[{...model,id:'fixture/model-z'},model],tools:[]};
    v.upload(file());await settle();
    assert.deepEqual(v.selections(),[model.id,model.id]);
    assert.match(v.q('plan-state').textContent,/^2 of 2 models assigned/);noRun(v.state);
  }finally{v.close();}
});

test('assignments included in the workflow ZIP are offered and applied only on request',{skip:!dir},async()=>{
  const v=await setup(plan,{load:'project',sidecar:{state:'valid',plan}});try{
    assert.equal(v.q('plan-embedded').hidden,false);
    assert.match(v.q('plan-state').textContent,/includes assignments for its 2 cartridges/);
    assert.deepEqual(v.selections(),['','']);assert.equal(v.plans(),0,'loading the workflow applies nothing');
    v.q('plan-embedded').click();await settle();
    assert.equal(v.plans(),1);assert.deepEqual(v.state.calls.find(c=>c.action==='model_plan').data.plan,plan);
    assert.deepEqual(v.selections(),[model.id,model.id]);
    assert.match(v.q('plan-state').textContent,/^2 of 2 models assigned from this workflow's model-assignments\.json/);noRun(v.state);
  }finally{v.close();}
});

test('an unusable included file is explained and offers no button',{skip:!dir},async()=>{
  const v=await setup(plan,{load:'project',sidecar:{state:'invalid',error:'Assignments were not applied: “x/y” is not in Pi\'s model list (used by 2 cartridge(s): a, b)'}});try{
    assert.equal(v.q('plan-embedded').hidden,true);
    assert.match(v.q('plan-state').textContent,/includes model-assignments\.json, but it cannot be used: “x\/y” is not in Pi's model list/);
    assert.deepEqual(v.selections(),['','']);noRun(v.state);
  }finally{v.close();}
});

test('included assignments rejected while models were missing are re-checked when Pi lists them',{skip:!dir},async()=>{
  const v=await setup(plan,{load:'project',models:['fixture/model-z'],sidecar:{state:'invalid',error:'Assignments were not applied: “fixture/model-a” is not in Pi\'s model list (used by 2 cartridge(s): a, b)'}});try{
    assert.equal(v.q('plan-embedded').hidden,true);
    v.state.rpc.catalogue={models:[{...model,id:'fixture/model-z'},model],tools:[]};
    v.state.rpc.preview={...v.state.rpc.preview,model_plan:{state:'valid',plan}};
    v.q('reload').click();await settle();
    assert.equal(v.q('plan-embedded').hidden,false);
    assert.match(v.q('plan-state').textContent,/includes assignments for its 2 cartridges/);
    assert.deepEqual(v.selections(),['','']);noRun(v.state);
  }finally{v.close();}
});

test('a model-list change never replaces assignments already applied',{skip:!dir},async()=>{
  const v=await setup(plan,{load:'project',sidecar:{state:'invalid',error:'Assignments were not applied: stale'}});try{
    v.upload(file());await settle();
    const previews=v.state.calls.filter(c=>c.action==='preview').length;
    v.state.rpc.catalogue={models:[{...model,id:'fixture/model-y'},model],tools:[]};
    v.q('reload').click();await settle();
    assert.equal(v.state.calls.filter(c=>c.action==='preview').length,previews);
    assert.match(v.q('plan-state').textContent,/^2 of 2 models assigned/);noRun(v.state);
  }finally{v.close();}
});

test('pasted JSON still uses separate Validate and Apply',{skip:!dir},async()=>{
  const v=await setup();try{
    v.q('plan-json').value=JSON.stringify(plan);v.q('plan-json').dispatchEvent(new Event('input'));
    v.q('plan-check').click();await settle();
    assert.deepEqual(v.selections(),['','']);assert.equal(v.q('plan-apply').disabled,false);
    v.q('plan-apply').click();await settle();
    assert.deepEqual(v.selections(),[model.id,model.id]);
    assert.match(v.q('plan-state').textContent,/^2 of 2 models assigned from pasted JSON/);noRun(v.state);
  }finally{v.close();}
});

test('synthetic 150-cartridge, three-model file fills all 150 in one step',{skip:!dir},async()=>{
  const ids=Array.from({length:150},(_,i)=>'c'+String(i+1).padStart(3,'0'));
  const models=['ollama/alpha-coder:30b','ollama/beta-review:14b','fixture/gamma-plan'];
  const big={schema_version:'1.0',workflow_name:'Synthetic Marsh — Revised',cartridge_ids:ids,
    cartridge_models:Object.fromEntries(ids.map((id,i)=>[id,models[i%3]]))};
  const v=await setup(big);try{
    v.upload(file(big));await settle();
    assert.deepEqual(v.selections(),ids.map(id=>big.cartridge_models[id]));
    assert.match(v.q('plan-state').textContent,/^150 of 150 models assigned .* 3 models: ollama\/alpha-coder:30b \(50\), ollama\/beta-review:14b \(50\), fixture\/gamma-plan \(50\)/);
    assert.equal(v.plans(),1);noRun(v.state);
  }finally{v.close();}
});

for(const fixture of (process.env.ASSIGNMENTS_FIXTURE||'').split(path.delimiter).filter(Boolean)){
  test(`operator file ${path.basename(fixture)} fills every assignment in one step`,{skip:!dir},async()=>{
    const raw=await readFile(fixture,'utf8'),value=JSON.parse(raw.replace(/^﻿/,''));
    const resolved=Object.fromEntries(value.cartridge_ids.map(id=>[id,value.cartridge_models[id]??value.default_model]));
    const v=await setup({...value,cartridge_models:resolved});try{
      v.state.respond=()=>({plan:{...value,cartridge_models:resolved,rationale:value.rationale||{}}});
      v.upload(file(value,{name:path.basename(fixture),size:Buffer.byteLength(raw),text:async()=>raw}));await settle();
      const n=value.cartridge_ids.length;
      assert.deepEqual(v.selections(),value.cartridge_ids.map(id=>resolved[id]));
      assert.match(v.q('plan-state').textContent,new RegExp(`^${n} of ${n} models assigned`));noRun(v.state);
    }finally{v.close();}
  });
}
