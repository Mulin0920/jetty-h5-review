import React,{useEffect,useRef}from 'react';
const ICON={
 agent:<><path d="M4 13V9a8 8 0 0 1 16 0v6a4 4 0 0 1-4 4h-2"/><rect x="2" y="10" width="4" height="7" rx="2"/><rect x="18" y="10" width="4" height="7" rx="2"/><path d="M11 20h3"/></>,
 pin:<><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></>,
 shield:<><path d="M12 2 3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6Z"/><path d="m8 12 3 3 5-6"/></>,
 id:<><rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M5 16a4 4 0 0 1 8 0m2-7h4m-4 5h4"/></>,
 exit:<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m-1-8h12m-5-5 5 5-5 5"/>,
 check:<path d="m4 12 5 5L20 6"/>,
 chevron:<path d="m9 5 7 7-7 7"/>,
 prev:<path d="m14 5-7 7 7 7"/>,
 info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/></>,
 time:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
 phone:<path d="M5 3h3l2 5-2 2q2 4 6 6l2-2 5 2v3q-.4 2-3 2C11 20 4 13 3 6q0-3 2-3Z"/>,
 mic:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11q0 7 7 7t7-7m-7 7v4m-3 0h6"/></>,
 send:<path d="M12 20V4M5 11l7-7 7 7"/>,
 person:<><circle cx="12" cy="8" r="4.2"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
 save:<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>,
 book:<><path d="M12 6c-4-3-7-3-10-2v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2Zm0 0v15"/></>,
 edit:<path d="m3 21 5-1L21 7l-4-4L4 16Zm11-15 4 4"/>,
 route:<><path d="M5 17h12a3 3 0 1 0 0-6H7a3 3 0 1 1 0-6h12"/><circle cx="5" cy="17" r="2"/><circle cx="19" cy="5" r="2"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4M8 14h4m2 0h2"/></>,
 moon:<path d="M20 14a8 8 0 0 1-10-10A9 9 0 1 0 20 14Z"/>,
 sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>
}
export function I({n,size=20}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[n]}</svg>;
}
// Original courier bicycle illustration. The route ends at the flag, not a real map.
export function Bike({large=false}){
 const ref=useRef(null);
 useEffect(()=>{
  const c=ref.current.getContext('2d');c.setTransform(3,0,0,3,0,0);c.clearRect(0,0,240,160);
  const deep='#123743',dark='#0A2630',jade='#0A847E',gold='#FFB83B',cream='#FFFCED',tint='#B9E9D8';
  function line(pts,col,w=3){c.strokeStyle=col;c.lineWidth=w;c.lineJoin='round';c.lineCap='round';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
  function circle(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
  function block(x,y,w,h,r,col){
   c.fillStyle=col;c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.fill();
  }
  circle(150,68,58,'#FDD67D');
  for(let i=0;i<7;i++){const x=i*31+8,y=88-[10,32,17,43,63,31,18][i];block(x,y,29,115-y,3,i%2?'#A8D9CE':'#CBE7D9');for(let u=0;u<2;u++)for(let k=0;k<2;k++)block(x+6+u*10,y+6+k*8,6,4,1,'#E9F6DE')}
  line([[7,122],[230,122]],'#8BBFB3',2)
  line([[42,137],[198,137]],'#ABCFBE',4)
  line([[201,82],[201,16]],deep,3);line([[200,16],[224,21],[201,26]],jade,5);circle(201,17,4,deep)
  for(const x of [72,174]){circle(x,110,25,deep);circle(x,110,19,cream);circle(x,110,14,tint);circle(x,110,4,dark)}
  line([[72,110],[95,80],[113,110],[72,110],[91,80],[144,80],[113,110]],jade,6);
  line([[174,110],[147,57],[134,55]],dark,6);line([[91,80],[86,71]],dark,5);
  line([[75,69],[99,69]],dark,7);line([[56,79],[87,79]],dark,5);
  block(38,34,48,41,5,deep);block(34,34,47,37,4,gold);block(33,32,50,7,3,'#FFF2B8');block(52,35,10,19,1,cream)
  line([[111,110],[123,117],[131,117]],dark,3);circle(111,110,8,deep);circle(111,110,3,cream)
  circle(154,63,7,deep);circle(156,62,4,cream);line([[20,59],[29,59]],jade,3);line([[7,70],[25,70]],jade,3)
 },[])
 return <canvas ref={ref} className={large?'bike large':'bike'} width="720" height="480" aria-hidden="true"/>;
}

