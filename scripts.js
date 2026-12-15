// One episode per workbook. The order of rows determines playback order.
const scriptHeaders = [
  ['Ảnh hoặc URL','Đáp án','Độ khó','Lời dẫn / ghi chú'],
  ['Image or URL','Answer','Difficulty','Narration / notes']
];
const episodeFields = ['quizTitle','language','guess','reveal','prompt','gameplay'];
function questionHeaders(mode,lang){
  const answer=['choice','math'].includes(mode)?'Đáp án đúng (A/B/C)':mode==='letter'?'Đáp án gợi ý 1':'Đáp án';
  return ['Vòng','Độ khó','Câu hỏi',...(usesPhoto(mode)?['Ảnh hoặc URL']:[]),...gameplay[mode].fields,answer].map(label=>translate(label,lang));
}
function createScriptBook(items, options) {
  const en = options.language === 'en';
  const book = new ExcelJS.Workbook();
  function sheet(name, headers, widths) {
    const tab = book.addWorksheet(name,{views:[{state:'frozen',ySplit:1}]});
    tab.columns = widths.map(width => ({width}));
    const header = tab.addRow(headers);
    header.height = 26;
    header.eachCell(cell => {
      cell.font = {bold:true,color:{argb:'FFFFFFFF'}};
      cell.fill = {type:'pattern',pattern:'solid',fgColor:{argb:'FF17584E'}};
      cell.alignment = {vertical:'middle',indent:1};
    });
    return tab;
  }
  const mode=options.gameplay || 'single';
  const headers=questionHeaders(mode,options.language);
  const quiz=sheet('Questions',headers,headers.map((_,i)=>[16,18,52][i] || 28));
  const choices=levels.map(v=>translate(v,options.language));
  const multiple=['choice','math'].includes(mode);
  const uploads=new Map();
  function imageCell(value){
    if(!uploadedPicture(value)) return value;
    if(!uploads.has(value)){
      const id='@upload-'+(uploads.size+1);
      uploads.set(value,id);
      const media=book.getWorksheet('Images') || sheet('Images',['ID','Data'],[22,32]);
      for(let i=0;i<value.length;i+=30000) media.addRow([id,value.slice(i,i+30000)]);
    }
    return uploads.get(value);
  }
  for(const [image,answer,level,stage,question,...extra] of stageRows(mode,items)){
    const correct=multiple?'ABC'[extra.slice(-3).indexOf(answer)]:answer;
    quiz.addRow([stage+1,choices[level],question,...(usesPhoto(mode)?[imageCell(image)]:[]),...extra.map((v,i)=>isPictureField(mode,i)?imageCell(v):v),correct]).alignment={vertical:'middle',wrapText:true};
  }
  const last=String.fromCharCode(64+headers.length);
  function list(column,values){
    quiz.dataValidations.add(column+'2:'+column+Math.max(501,items.length+1),{
      type:'list',formulae:['"'+values.join(',')+'"'],showErrorMessage:true
    });
  }
  list('A',[1,2,3]);list('B',choices);
  if(multiple) list(last,['A','B','C']);
  quiz.autoFilter='A1:'+last+(items.length+1);
  const episode = sheet('Episode',en?['Setting','Value']:['Cài đặt','Giá trị'],[32,58]);
  const labels = en?['Title','Language','Guess (seconds)','Reveal (seconds)','Default question','Gameplay']:
    ['Tiêu đề','Ngôn ngữ','Thời gian đoán (giây)','Hiện đáp án (giây)','Câu hỏi chung','Mẫu chơi'];
  episodeFields.forEach((key,i)=>episode.addRow([labels[i],options[key]]));
  episode.getCell('B3').dataValidation = {type:'list',formulae:['"vi,en"']};
  const catalog = sheet('Catalog',['URL','Tiếng Việt','English'],[28,24,24]);
  fruitCatalog.forEach(([id,name])=>catalog.addRow([pictureSource(id),name,id.replaceAll('-',' ')]));
  return book;
}

async function readScript(file, local) {
  const fail = message => { const error=new Error(message); error.name='ScriptError'; throw error; };
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const quiz = book.getWorksheet('Questions');
  if (!quiz)
    fail(local('Sai mẫu. Hãy dùng tệp đã xuất và giữ tiêu đề cột trong Questions.'));
  function value(cell) {
    if (cell.type === ExcelJS.ValueType.Formula || cell.type === ExcelJS.ValueType.Error)
      fail(cell.worksheet.name+' '+cell.address+' · '+local('Hãy nhập giá trị trực tiếp.'));
    return cell.text.trim();
  }
  const options = {};
  const tab = book.getWorksheet('Episode');
  if (tab) {
    episodeFields.forEach((key,i)=>{
      const cell = tab.getCell('B'+(i+2));
      const v = value(cell);
      if(key==='gameplay'){
        options.gameplay=v || 'single';
        if(!Object.hasOwn(gameplay,options.gameplay)) fail('Episode '+cell.address+' · '+local('Giá trị không hợp lệ.'));
        return;
      }
      if(key==='prompt' && !v) {
        options.prompt=translate(defaults.prompt,options.language);
        return;
      }
      const valid = i===0 || key==='prompt' ? v && v.length<=80 : i===1 ? ['vi','en'].includes(v) :
        Number(v)>=.5 && Number(v)<=120 && Number.isInteger(Number(v)*10);
      if (!valid) fail('Episode '+cell.address+' · '+local('Giá trị không hợp lệ.'));
      options[key] = v;
    });
  }
  const items = [];
  const hasQuestion = ['Question','Câu hỏi riêng'].includes(quiz.getCell('E1').text.trim());
  const columns = hasQuestion ? [1,2,3,4,5] : [1,2,3,4];
  const mode=options.gameplay || 'single';
  const legacy=scriptHeaders.some(cols=>cols.every((v,i)=>quiz.getRow(1).getCell(i+1).text.trim()===v));
  if(!legacy){
    const headers=questionHeaders(mode,options.language || 'vi');
    if(!headers.every((v,i)=>quiz.getRow(1).getCell(i+1).text.trim()===v) || quiz.getRow(1).actualCellCount!==headers.length)
      fail(local('Sai mẫu. Hãy dùng tệp đã xuất và giữ tiêu đề cột trong Questions.'));
    const media=new Map();
    book.getWorksheet('Images')?.eachRow((row,n)=>{
      if(n===1) return;
      const id=value(row.getCell(1)),part=value(row.getCell(2));
      media.set(id,(media.get(id)||'')+part);
    });
    function restoreImage(ref){
      if(!ref.startsWith('@upload-')) return ref;
      const image=media.get(ref);
      if(!uploadedPicture(image)) fail('Images · '+ref+' · '+local('Không đọc được ảnh.'));
      return image;
    }
    quiz.eachRow((row,n)=>{
      if(n===1) return;
      const values=headers.map((_,i)=>value(row.getCell(i+1)));
      if(!values.some(Boolean)) return;
      const [stage,difficulty,question,...data]=values;
      const level=levels.findIndex(label=>[label,translate(label,'en')].includes(difficulty.toUpperCase()));
      const image=usesPhoto(mode)?restoreImage(data.shift()):'';
      const correct=data.pop();
      const answer=['choice','math'].includes(mode)?data.slice(-3)[['A','B','C'].indexOf(correct.toUpperCase())]:correct;
      const item=[image,answer,level,Number(stage)-1,question,...data.map((v,i)=>isPictureField(mode,i)?restoreImage(v):v)];
      const invalid=level<0 || !['1','2','3'].includes(stage) || question.length>80 || !answer || answer.length>40;
      const problem=invalid?'Giá trị không hợp lệ.':roundProblem(mode,item);
      if(problem) fail('Questions #'+n+' · '+local(problem));
      items.push(item);
    });
    if(!items.length) fail(local('Chưa có câu hỏi.'));
    return {items:stageRows(mode,items),options};
  }
  gameplay[mode].fields.forEach((_,i)=>columns.push(6+i));
  if(mode==='math') columns.push(10);
  quiz.eachRow((row,n)=>{
    if(n===1) return;
    const fields = columns.map(i=>value(row.getCell(i)));
    if(!fields.some(Boolean)) return;
    const [image,answer,difficulty,note,question="",...extra] = fields;
    const fruit = fruitCatalog.find(([id,name])=>[id,name,id.replaceAll('-',' ')].some(v=>v.toLowerCase()===image.toLowerCase()));
    const level = levels.findIndex(v=>[v,translate(v,'en')].includes(difficulty.toUpperCase()));
    const at = col => 'Questions '+col+n+' · ';
    if(usesPhoto(mode) && !fruit && !isImageUrl(image)) fail(at('A')+local('Chọn ảnh trong Catalog hoặc nhập URL ảnh.'));
    if(!answer || answer.length>40) fail(at('B')+local('Đáp án cần từ 1 đến 40 ký tự.'));
    if(level<0) fail(at('C')+local('Độ khó không hợp lệ.'));
    if(note.length>1000) fail(at('D')+local('Ghi chú quá 1000 ký tự.'));
    if(question.length>80) fail(at('E')+local('Câu hỏi tối đa 80 ký tự.'));
    if(mode==='math' && extra[4] && !['warm','missing','picture'].includes(extra[4])) fail(at('J')+local('Giá trị không hợp lệ.'));
    const item=[fruit?fruit[0]:image,answer,level,note,question,...extra];
    const problem=roundProblem(mode,item);
    if(problem) fail(at('F')+local(problem));
    items.push(item);
  });
  if(!items.length) fail(local('Chưa có câu hỏi.'));
  return {items,options};
}
