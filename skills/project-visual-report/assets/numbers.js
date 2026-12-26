/* Derived display text is never used to decide a win, loss, or tie. */
window.PVNumbers=(()=>{
 const number=v=>{
   if(v==null)return '—';
   const [head,tail]=String(v).split('.');
   return head.replace(/\B(?=(\d{3})+(?!\d))/g,',').replace('-','−')+(tail===undefined?'':'.'+tail);
 };
 function direction(v,m){
   if(v?.[2]==null)return null;
   if(v.length===3)return m.direction;
   const a=BigInt(v[3])*BigInt(v[6]??1),b=BigInt(v[5])*BigInt(v[4]??1);
   return a===b?0:a<b?1:-1;
 }
 function exact(v,m){
   const d=direction(v,m);
   if(d==null)return 'none';
   if(m.better==='neutral')return 'neutral';
   return !d?'flat':(d>0)===(m.better==='up')?'better':'worse';
 }
 function signed(v,m){
   const d=direction(v,m);
   if(d==null)return '—';
   if(d&&Number(v[2])===0){
     const places=String(v[2]).split('.')[1]?.length||0;
     return (d>0?'↑':'↓')+'<'+(places?'0.'+'0'.repeat(places-1)+'1':'1');
   }
   return (d>0?'+':'')+number(v[2]);
 }
 function formula(v,i,m){
   const top=v[3+2*i],den=v[4+2*i];
   if(top==null)return '原值缺失';
   return number(top)+(den!=null?' ÷ '+number(den):'')+(m.op==='rate'?' × 100%':'')+
     (m.scale>1?' ÷ '+number(m.scale):'');
 }
 return {number,exact,signed,formula};
})();
