// name, English name, palette, ray count, twist, motif, rotation speed
const comicThemes = {
  blue:['Trời xanh','Blue sky',['#54b8ff','#008aff','#0067ef'],24,0,'dots',.045],
  candy:['Kẹo dâu','Strawberry candy',['#ffb6ce','#fb5098','#be2469'],12,.92,'heart',-.055],
  space:['Ngân hà','Galaxy',['#993cec','#5535bf','#171655'],18,.53,'star',.033],
  sea:['Đại dương','Ocean',['#56ece6','#00a9d8','#034497'],16,-.48,'bubble',-.039],
  sun:['Nắng hè','Sunshine',['#ffe566','#ffae18','#ff5932'],22,0,'sun',.049],
  forest:['Rừng xanh','Forest',['#bce95a','#2fb672','#006357'],14,.68,'leaf',.032],
  magic:['Phép màu','Magic',['#feacff','#9761ed','#4733c6'],10,-1.15,'star',-.046],
  fire:['Siêu tốc','Super speed',['#ff9759','#f32e40','#a00843'],30,0,'bolt',.061],
  ice:['Băng tuyết','Frost',['#a6f6ff','#51a2ec','#3753c6'],12,.15,'snow',-.026]
};

function motif(ctx,shape){
  ctx.beginPath();
  if(shape==='star'||shape==='sun'){
    const n=shape==='star'?5:10;
    for(let i=0;i<n*2;i++){
      const a=Math.PI*i/n-Math.PI/2,r=i%2?.48:1;
      ctx.lineTo(r*Math.cos(a),r*Math.sin(a));
    }
  }else if(shape==='heart'){
    ctx.moveTo(0,.9);
    ctx.bezierCurveTo(-2,-.5,-.55,-1.4,0,-.48);
    ctx.bezierCurveTo(.55,-1.4,2,-.5,0,.9);
  }else if(shape==='bubble'){
    ctx.arc(0,0,.9,0,Math.PI*2);
    ctx.lineWidth=.1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-.32,-.4,.17,0,Math.PI*2);
  }else if(shape==='leaf'){
    ctx.moveTo(-.8,.75);
    ctx.quadraticCurveTo(-1,-.7,.8,-.8);
    ctx.quadraticCurveTo(.97,.88,-.8,.75);
  }else if(shape==='bolt'){
    for(const [x,y] of [[0,-1],[.68,-1],[.16,-.2],[.68,-.2],[-.55,1],[-.14,.14],[-.7,.14]]) ctx.lineTo(x,y);
  }else if(shape==='snow'){
    ctx.lineWidth=.13;
    for(let i=0;i<6;i++){
      ctx.rotate(Math.PI/3);
      ctx.moveTo(0,0);ctx.lineTo(0,1);
      ctx.moveTo(-.24,.77);ctx.lineTo(0,.53);ctx.lineTo(.24,.77);
    }
    ctx.stroke();
    return;
  }
  ctx.fill();
}

// Shared by the gallery and the three cached Phaser textures.
function drawComic(theme,layer){
  const [,,colors,count,twist,shape]=comicThemes[theme];
    const base=layer('comic-base',1280,-.95,ctx=>{
      const gradient=ctx.createLinearGradient(-640,-360,640,360);
      gradient.addColorStop(0,colors[0]);
      gradient.addColorStop(.55,colors[1]);
      gradient.addColorStop(1,colors[2]);
      ctx.fillStyle=gradient;
      ctx.fillRect(-640,-360,1280,720);
      ctx.fillStyle='rgba(204,240,255,.12)';
      for(let x=-640;x<=640;x+=16)for(let y=-360;y<=360;y+=16){
        const r=(Math.hypot(x,y)-470)/60;
        if(r<=0) continue;
        ctx.beginPath();
        ctx.arc(x,y+(x%32?8:0),r,0,Math.PI*2);
        ctx.fill();
      }
    });
    const rays=layer('comic-rays',1500,-.9,ctx=>{
      function wedge(angle,width,start,color){
        ctx.save();
        ctx.rotate(angle);
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.moveTo(start,0);
        ctx.lineTo(750,-width);
        ctx.lineTo(750,width);
        ctx.fill();
        ctx.restore();
      }
      if(shape!=='dots'){
        for(let i=0;i<count;i++){
          const angle=2*Math.PI*i/count;
          const span=Math.PI/count*(.76+.22*Math.cos(i*3));
          ctx.fillStyle=i%3===0?'#14256722':'#ffffff30';
          ctx.beginPath();
          ctx.moveTo(0,0);
          for(const side of [1,-1]){
            for(let j=0;j<=64;j++){
              const f=side===1?j/64:1-j/64;
              const a=angle+twist*f+side*span*.5;
              ctx.lineTo(745*f*Math.cos(a),745*f*Math.sin(a));
            }
          }
          ctx.fill();
          if(!twist) wedge(angle+span*.7,9,210+i%4*55,'#83254c48');
        }
        return;
      }
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12+.035*Math.sin(i*5);
        wedge(a,36+(i*19)%42,0,i%3?'#80e0ff38':'#0050cf26');
        if(i%3===0) wedge(a+.085,12,80,'#95eaff42');
        if(i%4!==1) wedge(a-.062,8+i%6,175+i*47%220,'#004abb66');
        if(i%5===2) wedge(a-.1,5,240,'#003faa55');
      }
    });
    const dots=layer('comic-dots',1500,-.85,ctx=>{
      const halo=ctx.createRadialGradient(0,0,0,0,0,440);
      halo.addColorStop(0,'#adf0ff91');
      halo.addColorStop(1,'#82edff00');
      ctx.fillStyle=halo;
      ctx.fillRect(-450,-450,900,900);
      if(shape!=='dots'){
        ctx.fillStyle=ctx.strokeStyle='#ffffff62';
        for(let i=0;i<105;i++){
          const angle=i*2.39996;
          const radius=60+Math.sqrt(i/105)*645;
          const size=6+(i*17)%21;
          ctx.save();
          ctx.translate(radius*Math.cos(angle),radius*Math.sin(angle));
          ctx.rotate(Math.sin(i*35)*.55);
          ctx.scale(size,size);
          motif(ctx,shape);
          ctx.restore();
        }
        return;
      }
      ctx.fillStyle='rgba(184,243,255,.48)';
      ctx.beginPath();
      for(let i=-32;i<=32;i++) for(let j=-32;j<=32;j++){
        const x=i*14,y=j*14+(i%2)*7;
        const r=10*(1-Math.hypot(x,y)/420);
        if(r<=0) continue;
        ctx.moveTo(x+r,y);
        ctx.arc(x,y,r,0,Math.PI*2);
      }
      ctx.fill();
    });
    return {base,rays,dots};
  }

