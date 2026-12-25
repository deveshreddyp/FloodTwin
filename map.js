/* Cartographic symbols are illustrative. Each square of water is one output cell. */
const StreetMap=(()=>{
  const colors=['#88e1ee','#33bde1','#1582d4','#2543a3','#311f79'], breaks=[.5,2,5,8,11];
  const W=1440,H=1080,S=W/48,tiles=new Map();
  function base(r){
    const key=r.land.includes(4);
    if(tiles.has(key))return tiles.get(key);
    const c=document.createElement('canvas'); c.width=W;c.height=H;
    const g=c.getContext('2d');
    function rect(x,y,w,h,color,r=0){
      g.fillStyle=color;
      if(r){g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}else g.fillRect(x,y,w,h);
    }
    function dot(x,y,r,col){g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
    let seed=803;
    function rand(){seed=seed*16807%2147483647;return seed/2147483647}
    const xs=r.streets.x,ys=r.streets.y;
    rect(0,0,W,H,'#a6b4bc');
    for(const [a,b] of xs){
      const x=S*(a+b+1)/2;
      for(let y=0;y<H;y+=35)if(!ys.some(([i,j])=>y>i*S-27&&y<(j+1)*S+10))rect(x-1.5,y,3,16,'#f3f6f3');
    }
    for(const [a,b] of ys){
      const y=S*(a+b+1)/2;
      for(let x=0;x<W;x+=35)if(!xs.some(([i,j])=>x>i*S-27&&x<(j+1)*S+10))rect(x,y-1.5,16,3,'#f3f6f3');
    }
    for(const [a,b] of xs)for(const [c,d] of ys){
      for(let x=a*S+7;x<(b+1)*S-5;x+=9)for(const y of [c*S-17,(d+1)*S+5])rect(x,y,5,12,'#ffffffb5');
      for(let y=c*S+7;y<(d+1)*S-5;y+=9)for(const x of [a*S-17,(b+1)*S+5])rect(x,y,12,5,'#ffffffb5');
    }
    const bx=[0,11,25,39,48],by=[0,10,21,31,36];
    by.slice(0,4).forEach((y,j)=>bx.slice(0,4).forEach((x,i)=>{
      let w=((xs[i]?.[0]??48)-x)*S,h=((ys[j]?.[0]??36)-y)*S;
      rect(x*S-2,y*S-2,w+4,h+4,'#8d9da0',14);
      rect(x*S,y*S,w,h,'#eff0e9',13);
      rect(x*S+6,y*S+6,w-12,h-12,'#ccd6c3',9);
    }));
    r.land.forEach((l,k)=>{
      let x=k%48*S,y=Math.floor(k/48)*S;
      if(l===3)rect(x,y,S,S,'#e4dfcf');
      if(l===4){rect(x+1,y+1,S-2,S-2,'#519e81',6);for(let j=0;j<7;j++)dot(x+5+rand()*20,y+4+rand()*20,3,'#9ddb90')}
      if(l!==0||rand()<.43)return;
      x+=12+rand()*6;y+=12+rand()*6;
      const z=7+rand()*7;
      dot(x+4,y+6,z+2,'#5a766546');dot(x,y,z,'#64977c');dot(x-1,y-2,z*.94,rand()>.6?'#9dc88c':'#8bb79a');dot(x-z*.28,y-z*.29,z*.55,'#cbe4ac85');
    });
    r.buildings.forEach(({x,y,w,h},i)=>{
      x*=S;y*=S;w*=S;h*=S;
      rect(x+7,y+12,w,h,'#374c543b',4);rect(x+3,y+6,w,h,'#99a4a2',3);
      rect(x,y,w,h,'#abb4ae',4);rect(x+2,y+2,w-4,h-4,'#f9faf6',2);
      rect(x+9,y+9,w-18,h-18,'#d8ddd9');rect(x+11,y+12,w-20,h-21,i%3===1?'#e8eae4':'#eeefe9');
      if(i%4===0){for(let a=0;a<3;a++)for(let j=0;j<2;j++)rect(x+18+a*23,y+16+j*18,21,16,'#8da5aa',1)}
      else{rect(x+17,y+20,28,20,'#ccd2d0',2);rect(x+16,y+16,26,19,'#f9faf7',2);dot(x+29,y+25,7,'#c2cdc9');dot(x+29,y+25,4,'#93a6a5')}
      rect(x+w-39,y+h-32,24,18,'#ccd2d0',3);rect(x+w-41,y+h-35,24,17,'#fcfcf9',2);
      if(w>160){rect(x+18,y+h-36,w/3,13,'#d8dcd7');rect(x+17,y+h-38,w/3,11,'#fafbf8')}
    });
    tiles.set(key,c);return c;
  }
  function render(canvas,r,f,selected){
    const g=canvas.getContext('2d');
    g.drawImage(base(r),0,0);
    for(let k=0;k<f.depth.length;k++){
      let d=f.depth[k]*100;
      if(d<breaks[0])continue;
      const level=d<2?0:d<5?1:d<8?2:d<11?3:4;
      g.fillStyle=colors[level];g.globalAlpha=[.57,.77,.92,.97,1][level];
      g.fillRect(k%48*S,Math.floor(k/48)*S,S,S);
    }
    g.globalAlpha=1;
    for(const i of r.drains){
      const x=(i%48+.5)*S,y=(Math.floor(i/48)+.5)*S;
      g.fillStyle='#0c3444';g.strokeStyle='white';g.lineWidth=3;
      g.beginPath();g.roundRect(x-11,y-11,22,22,4);g.fill();g.stroke();
      g.fillStyle=r.params.drain?'#fff':'#ff8d4c';g.fillRect(x-7,y-1.3,14,2.6);g.fillRect(x-1.3,y-7,2.6,14);
    }
    g.fillStyle='#ffffffeb';g.beginPath();g.roundRect(24,H-86,238,63,10);g.fill();
    g.fillStyle='#173746';g.fillRect(44,H-51,150,4);
    for(const x of [44,117,190])g.fillRect(x,H-61,4,13);
    g.font='600 23px Arial';g.fillText('25 m',198,H-47);
    if(selected!=null){
      const x=selected%48*S,y=Math.floor(selected/48)*S;
      g.strokeStyle='white';g.lineWidth=9;g.strokeRect(x,y,S,S);
      g.strokeStyle='#c33900';g.lineWidth=5;g.strokeRect(x,y,S,S);
    }
  }
  return {render,colors,breaks};
})();
