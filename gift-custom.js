/* Local-only artwork preparation. No upload or certificate activation happens here. */
(function(root){
'use strict';
const WIDTH=1600,PHOTO_HEIGHT=780,HEIGHT=1000;
function fileError(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))return 'Выберите фото в формате JPG, PNG или WebP. Фото HEIC сначала сохраните как JPG.';
 if(!file.size||file.size>20*1024*1024)return 'Выберите изображение размером до 20 МБ.';
 return '';
}
function cropRect(width,height,zoom=1,x=50,y=50){
 const scale=Math.max(WIDTH/width,PHOTO_HEIGHT/height)*Math.max(1,Math.min(3,Number(zoom)||1));
 const sw=WIDTH/scale,sh=PHOTO_HEIGHT/scale;
 const clamp=v=>Math.max(0,Math.min(100,Number(v)||0))/100;
 return {sx:(width-sw)*clamp(x),sy:(height-sh)*clamp(y),sw,sh};
}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Не удалось открыть изображение. Попробуйте другое фото или сохраните его как JPG.'));img.src=src;});}
async function readFile(file){
 const error=fileError(file);if(error)throw new Error(error);
 const url=URL.createObjectURL(file);
 try{
  const img=await loadImage(url);
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>40000000)throw new Error('Это фото слишком большое. Выберите уменьшенную копию до 40 мегапикселей.');
  const scale=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.9);
 }finally{URL.revokeObjectURL(url);}
}
function drawCard(img,crop,amount){
 const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;const ctx=c.getContext('2d');
 const r=cropRect(img.naturalWidth,img.naturalHeight,crop.zoom,crop.x,crop.y);
 ctx.drawImage(img,r.sx,r.sy,r.sw,r.sh,0,0,WIDTH,PHOTO_HEIGHT);
 ctx.fillStyle='#0047bb';ctx.fillRect(0,PHOTO_HEIGHT,WIDTH,HEIGHT-PHOTO_HEIGHT);
 ctx.fillStyle='#ffffff';ctx.font='bold 64px GiftGolos, sans-serif';ctx.fillText('COYLI',64,870);
 ctx.font='24px GiftGolos, sans-serif';ctx.fillText('P A R F U M',67,914);
 ctx.textAlign='right';ctx.font='26px GiftGolos, sans-serif';ctx.fillText('ПОДАРОЧНАЯ КАРТА',1536,838);
 ctx.font='58px GiftGolos, sans-serif';ctx.fillText(amount,1536,913);
 ctx.textAlign='left';ctx.font='22px GiftGolos, sans-serif';ctx.fillText('ПРЕДПРОСМОТР · КОД ПОЯВИТСЯ ПОСЛЕ ОПЛАТЫ',64,968);
 return c;
}
function wrapText(ctx,text,width){
 const lines=[];
 for(const paragraph of text.split('\n')){
  let line='';
  for(const char of paragraph){if(ctx.measureText(line+char).width>width&&line){lines.push(line);line='';}line+=char;}
  lines.push(line);
 }
 return lines;
}
function orderCanvas(card,text){
 const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');ctx.font='26px GiftGolos, sans-serif';
 const lines=wrapText(ctx,text,1472);canvas.width=WIDTH;canvas.height=HEIGHT+180+lines.length*38;
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(card,0,0);
 ctx.fillStyle='#0047bb';ctx.font='bold 30px GiftGolos, sans-serif';ctx.fillText('МАКЕТ ЗАКАЗА · НЕ ЯВЛЯЕТСЯ СЕРТИФИКАТОМ',64,1066);
 ctx.fillStyle='#202a3a';ctx.font='26px GiftGolos, sans-serif';lines.forEach((line,i)=>ctx.fillText(line,64,1120+i*38));
 return canvas;
}
const api={fileError,cropRect,readFile,loadImage,drawCard,orderCanvas};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CoyliGiftCustom=api;
})(typeof window!=='undefined'?window:globalThis);
