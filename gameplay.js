// Round columns after the original five belong to the selected gameplay template.
const gameplay = {
  single: {label:'Nhìn 1 hình đoán chữ', title:'Đoán tên {n} loại quả', prompt:'Đây là quả gì?', fields:[]},
  pair: {label:'Nhìn 2 hình đoán chữ', title:'Ghép hai hình', prompt:'Đây là tỉnh thành nào?', fields:['Hình 1','Hình 2'],
    samples:[['Đồng Nai','','assets/clock.png','assets/deer.png'],['Sóc Trăng','','assets/squirrel.png','assets/moon.png'],['Cà Mau','Ghép tiếng đầu của cà chua với từ đồng nghĩa của nhanh.','assets/tomato.png','assets/bolt.png']]},
  triple: {label:'Nhìn 3 hình đoán chữ', title:'Ghép ba hình', prompt:'Ghép ba hình thành cụm từ nào?', fields:['Hình 1','Hình 2','Hình 3'],
    samples:[['Nhà trên cây','','assets/house.png','assets/up.png','assets/tree.png'],['Cá ăn kiến','','assets/fish.png','assets/plate.png','assets/ant.png'],['Mèo bắt chuột','','assets/cat.png','assets/trap.png','assets/mouse.png']]},
  choice: {label:'Chọn đáp án đúng', title:'Chọn đáp án đúng', prompt:'Đâu là đáp án đúng?', fields:['A','B','C'],
    samples:[['Màu vàng','Chuối chín thường có màu gì?','Màu vàng','Màu trắng','Màu đỏ'],['Cam','Đây là quả gì?','Xoài','Cam','Kiwi'],['Nâu','Vỏ quả kiwi thường có màu gì?','Đỏ','Nâu','Trắng']]},
  letter: {label:'Thử thách chữ cái', title:'Thử thách chữ cái', prompt:'Kể tên một loại trái cây bắt đầu bằng chữ…', fields:['Chữ cái','Gợi ý 2','Gợi ý 3','Ảnh gợi ý 1','Ảnh gợi ý 2','Ảnh gợi ý 3'],
    samples:[['Cam','','C','Chuối','Chanh vàng','Orange','Banana','Lemon'],['Dứa','','D','Dưa lưới','Dưa hấu','Pineapple','Cantaloupe','assets/melon.png'],['Mít','','M','Mận','Mơ','','','']]},
  math: {label:'Thử thách tính nhẩm', title:'Thử thách tính nhẩm', prompt:'Kết quả bằng bao nhiêu?', fields:['Phép tính','A','B','C'],
    samples:[['5','','5 + 0','5','7','6'],['7','','4 + 3','6','7','8'],
      ['5','','? + 3 = 8','3','4','5'],['4','','9 − ? = 5','4','5','6'],
      ['5','','🍎🍎 + 🍎🍎🍎 = ?','4','5','6'],['4','','🐥🐥🐥 + 🐥 = ?','4','3','5']]}
};
const usesPhoto = mode => mode === 'single' || mode === 'choice';
const uploadedPicture=value=>typeof value==='string' && /^data:image\/(?:png|jpeg|webp);base64,/.test(value);
function pictureSource(value){
  return fruitCatalog.some(([id])=>id===value)?'assets/'+value+'.jpg':value;
}
const isClueImage=value=>uploadedPicture(value) || /^\.?\/?assets\/[\w./%-]+\.(?:jpg|jpeg|png|webp|gif)$/i.test(pictureSource(value)) || isImageUrl(value);
function isPictureField(mode,i){return mode==='pair' || mode==='triple' || (mode==='letter' && i>=3);}
function roundImages(mode,row){
  if(usesPhoto(mode)) return [row[0]];
  if(mode==='letter') return row.slice(8).filter(isClueImage);
  if(mode==='math') return [];
  return row.slice(5).filter(isClueImage);
}
function templateRounds(mode){
  if(mode==='single') return defaultRounds;
  return gameplay[mode].samples.map(([answer,question,...fields],i)=>[
    mode==='choice'?['Banana','Orange','Kiwi'][i]:'',answer,0,'',question,...fields
  ]);
}
function roundProblem(mode,row){
  const answer=row[1], extra=row.slice(5);
  if(usesPhoto(mode) && !isClueImage(row[0])) return 'Hãy tải ảnh lên hoặc nhập URL ảnh.';
  if(gameplay[mode].fields.some((_,i)=>!(mode==='letter' && i>=3) && (typeof extra[i]!=='string' || !extra[i].trim()))) return 'Hãy điền đủ các ô của mẫu chơi.';
  if(mode==='choice' || mode==='math'){
    const options=mode==='math'?extra.slice(1,4):extra.slice(0,3);
    if(new Set(options).size!==3 || !options.includes(answer)) return 'Ba lựa chọn phải khác nhau và một lựa chọn phải trùng với đáp án.';
  }
  if(mode==='letter' && (Array.from(extra[0].normalize('NFC')).length!==1 || !/^\p{L}$/u.test(extra[0].normalize('NFC')))) return 'Hãy nhập một chữ cái.';
  return '';
}

const stageNames=['Khởi động','Tăng tốc','Về đích'];
function stageRows(mode,items){
  return items.map((source,i)=>{
    const row=source.slice(0,5+gameplay[mode].fields.length);
    const legacyStage=mode==='math'?['warm','missing','picture'].indexOf(source[9]):-1;
    row[3]=Number.isInteger(source[3]) && stageNames[source[3]]?source[3]:
      legacyStage>=0?legacyStage:Math.floor(i*3/items.length);
    row[4] ??= '';
    if(usesPhoto(mode)) row[0]=pictureSource(row[0]);
    if(mode==='pair' || mode==='triple' || mode==='letter'){
      for(let j=mode==='letter'?8:5;j<row.length;j++) row[j]=pictureSource(row[j]);
    }
    return row;
  }).sort((a,b)=>a[3]-b[3]);
}
function detectMathStage(expression){
  if(/\p{Extended_Pictographic}/u.test(expression)) return 'picture';
  if(expression.includes('?') && expression.includes('=') && !expression.trim().endsWith('?')) return 'missing';
  return 'warm';
}
