// Round columns after the original five belong to the selected gameplay template.
const gameplay = {
  single: {label:'Nhìn 1 hình đoán chữ', title:'Đoán tên {n} loại quả', prompt:'Đây là quả gì?', fields:[]},
  pair: {label:'Nhìn 2 hình đoán chữ', title:'Ghép hai hình', prompt:'Đây là tỉnh thành nào?', fields:['Hình 1','Hình 2'],
    samples:[['Đồng Nai','','⏰','🦌'],['Sóc Trăng','','🐿️','🌙']]},
  triple: {label:'Nhìn 3 hình đoán chữ', title:'Ghép ba hình', prompt:'Ghép ba hình thành cụm từ nào?', fields:['Hình 1','Hình 2','Hình 3'],
    samples:[['Nhà trên cây','','🏠','⬆️','🌳'],['Cá ăn kiến','','🐟','🍽️','🐜']]},
  choice: {label:'Chọn đáp án đúng', title:'Chọn đáp án đúng', prompt:'Đâu là đáp án đúng?', fields:['A','B','C'],
    samples:[['Màu vàng','Chuối chín thường có màu gì?','Màu vàng','Màu trắng','Màu đỏ'],['Cam','Đây là quả gì?','Xoài','Cam','Kiwi']]},
  letter: {label:'Thử thách chữ cái', title:'Thử thách chữ cái', prompt:'Kể tên một loại trái cây bắt đầu bằng chữ…', fields:['Chữ cái','Gợi ý 2','Gợi ý 3','Ảnh gợi ý 1','Ảnh gợi ý 2','Ảnh gợi ý 3'],
    samples:[['Cam','','C','Chuối','Chanh vàng','Orange','Banana','Lemon'],['Dứa','','D','Dưa lưới','Dưa hấu','Pineapple','Cantaloupe','🍉']]},
  math: {label:'Thử thách tính nhẩm', title:'Thử thách tính nhẩm', prompt:'Kết quả bằng bao nhiêu?', fields:['Phép tính','A','B','C'],
    samples:[['5','','5 + 0','5','7','6'],['7','','4 + 3','6','7','8'],
      ['5','','? + 3 = 8','3','4','5'],['4','','9 − ? = 5','4','5','6'],
      ['5','','🍎🍎 + 🍎🍎🍎 = ?','4','5','6'],['4','','🐥🐥🐥 + 🐥 = ?','4','3','5']]}
};
const usesPhoto = mode => mode === 'single' || mode === 'choice';
const isClueImage = value => fruitCatalog.some(([key])=>key===value) || isImageUrl(value);
function roundImages(mode,row){
  if(usesPhoto(mode)) return [row[0]];
  if(mode==='letter') return row.slice(8).filter(isClueImage);
  if(mode==='math') return [];
  return row.slice(5).filter(isClueImage);
}
function templateRounds(mode){
  if(mode==='single') return defaultRounds;
  return gameplay[mode].samples.map(([answer,question,...fields],i)=>[
    mode==='choice'?(i?'Orange':'Banana'):'',answer,0,'',question,...fields
  ]);
}
function roundProblem(mode,row){
  const answer=row[1], extra=row.slice(5);
  if(usesPhoto(mode) && !isClueImage(row[0])) return 'Chọn ảnh trong Catalog hoặc nhập URL ảnh.';
  if(gameplay[mode].fields.some((_,i)=>!(mode==='letter' && i>=3) && (typeof extra[i]!=='string' || !extra[i].trim()))) return 'Hãy điền đủ các ô của mẫu chơi.';
  if(mode==='choice' || mode==='math'){
    const options=mode==='math'?extra.slice(1,4):extra.slice(0,3);
    if(new Set(options).size!==3 || !options.includes(answer)) return 'Ba lựa chọn phải khác nhau và một lựa chọn phải trùng với đáp án.';
  }
  if(mode==='letter' && (Array.from(extra[0].normalize('NFC')).length!==1 || !/^\p{L}$/u.test(extra[0].normalize('NFC')))) return 'Hãy nhập một chữ cái.';
  return '';
}

const mathStages={
  warm:['Khởi động','Cùng tính kết quả của phép tính nhé!'],
  missing:['Tìm số bí mật','Bây giờ mình thử tìm số bị giấu nhé!'],
  picture:['Vòng về đích','Đếm từng nhóm hình rồi tìm kết quả nhé!']
};
function mathStage(row){
  if(Object.hasOwn(mathStages,row[9])) return row[9];
  return detectMathStage(row[5] || '');
}
function detectMathStage(expression){
  if(/\p{Extended_Pictographic}/u.test(expression)) return 'picture';
  if(expression.includes('?') && expression.includes('=') && !expression.trim().endsWith('?')) return 'missing';
  return 'warm';
}
