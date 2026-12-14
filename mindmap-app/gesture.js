import {connector} from './map.js';

// Keep the measured layout untouched during a drag. Only the moving SVG
// elements and the one link crossing the subtree boundary need updates.
export function branchDrag(scene,view,cam,item,desktop,align,transform){
 const moving=new Set([item]);
 for(const i of moving)for(const child of i.open)moving.add(child);
 const fixed=scene.items.filter(i=>!moving.has(i));
 const elements=[],stage=view.ownerSVGElement;
 const incoming=view.querySelector('[data-link="'+item.n.id+'"]');
 const hint=document.querySelector('#dragHint');
 const gx=document.querySelector('#guideX'),gy=document.querySelector('#guideY');
 const byId=new Map([...view.querySelectorAll('[data-id]')].map(el=>[el.dataset.id,el]));
 const links=new Map([...view.querySelectorAll('[data-link]')].map(el=>[el.dataset.link,el]));
 for(const i of moving){
   const el=byId.get(i.n.id);
   el.classList.add('moving');
   elements.push([el,el.getAttribute('transform')]);
   if(i!==item)elements.push([links.get(i.n.id),'']);
 }
 const start={...cam};
 let target=null,ready=false,hold,frame,point,dx=0,dy=0;
 const kx=scene.tree?'tx':'dx',ky=scene.tree?'ty':'dy';
 function aim(next){
   if(next===target)return;
   clearTimeout(hold);
   if(target)byId.get(target.n.id).classList.remove('waiting','dropTarget');
   target=next;ready=false;hint.classList.remove('ready');hint.hidden=!next;
   if(!next)return;
   const el=byId.get(next.n.id),name=next.n.text;
   function accept(){
     ready=true;el.classList.remove('waiting');el.classList.add('dropTarget');
     hint.classList.add('ready');hint.textContent='Відпустіть, щоб приєднати до «'+name+'»';
   }
   if(!desktop){accept();return}
   el.classList.add('waiting');
   hint.textContent='Затримайте над «'+name+'», щоб приєднати';
   hold=setTimeout(accept,430);
 }
 function snap(axis,delta,guide){
   guide.hidden=true;
   if(!align||target||point.alt)return delta;
   let distance=7/cam.z,best=null;
   for(const i of fixed){
     const d=Math.abs(i[axis]-item[axis]-delta);
     if(d<distance){distance=d;best=i}
   }
   if(!best)return delta;
   guide.hidden=false;
   guide.style[axis==='x'?'left':'top']=cam[axis]+best[axis]*cam.z+'px';
   return best[axis]-item[axis];
 }
 function draw(){
   const x=(point.x-cam.x)/cam.z,y=(point.y-cam.y)/cam.z;
   aim(fixed.find(i=>(!desktop||i!==item.parent)&&Math.abs(x-i.x)<i.w/2&&Math.abs(y-i.y)<i.h/2)||null);
   dx=snap('x',(point.dx+start.x-cam.x)/cam.z,gx);
   dy=snap('y',(point.dy+start.y-cam.y)/cam.z,gy);
   const move='translate('+dx+' '+dy+') ';
   for(const [el,base] of elements)el.setAttribute('transform',move+base);
   incoming.setAttribute('d',connector({...item,x:item.x+dx,y:item.y+dy},scene));
 }
 function tick(){
   frame=0;
   if(desktop&&!target){
     const speed=(p,max)=>p<42?Math.min(12,(42-p)*.32):p>max-42?-Math.min(12,(p-max+42)*.32):0;
     const vx=speed(point.x,stage.clientWidth),vy=speed(point.y,stage.clientHeight);
     if(vx||vy){
       cam.x+=vx;cam.y+=vy;transform();
       frame=requestAnimationFrame(tick);
     }
   }
   draw();
 }
 return {
   move(p){
     point=p;
     if(!frame)frame=requestAnimationFrame(tick);
   },
   finish(cancel){
     cancelAnimationFrame(frame);
     if(!cancel)draw();
     clearTimeout(hold);
     gx.hidden=gy.hidden=hint.hidden=true;hint.classList.remove('ready');
     if(cancel)return {};
     if(ready)return {parent:target.n.id};
     // A brief crossing must never silently hide one card under another.
     const overlaps=(a,b,x,y)=>Math.abs(a.x+x-b.x)<(a.w+b.w)/2-2&&Math.abs(a.y+y-b.y)<(a.h+b.h)/2-2;
     const blocked=desktop&&(target||[...moving].some(a=>fixed.some(b=>overlaps(a,b,dx,dy)&&!overlaps(a,b,0,0))));
     if(blocked){
       return {blocked:true};
     }
     const offset=(key,d)=>Math.max(-1e5,Math.min(1e5,(item.n[key]||0)+d));
     return {offset:{[kx]:offset(kx,dx),[ky]:offset(ky,dy)}};
   }
 };
}
