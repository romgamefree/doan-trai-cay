// Vietnamese is the source language. Keep custom game content out of the UI dictionary.
const english = {
  "Ngôn ngữ": "Language",
  "Cài đặt cho người lớn": "Settings for adults",
  "⚙ Cài đặt": "⚙ Settings",
  "Cách chơi": "Gameplay",
  "Tiêu đề trò chơi": "Game title",
  "Đoán trái cây": "Guess the fruit",
  "Thời gian đoán (giây)": "Guess time (seconds)",
  "Hiện đáp án (giây)": "Answer time (seconds)",
  "Phông nền": "Background",
  "Màu nền": "Color",
  "Họa tiết trái cây": "Fruit pattern",
  "Nguồn ảnh": "Image source",
  "Dùng màu nền": "Solid color",
  "URL bên ngoài": "Image URL",
  "Tệp trên máy": "Local file",
  "URL ảnh nền": "Background URL",
  "Tải ảnh nền": "Upload background",
  "Xem trước nền": "Background preview",
  "Âm thanh": "Audio",
  "Nhạc nền": "Background music",
  "Bật nhạc nền": "Play music",
  "Âm lượng nhạc nền": "Music volume",
  "Hiệu ứng": "Sound effects",
  "Bật hiệu ứng": "Play effects",
  "Âm lượng hiệu ứng": "Effects volume",
  "Bộ câu hỏi": "Questions",
  "Bấm vào tên câu hỏi để chỉnh sửa.": "Choose a fruit or edit its answer.",
  "+ Thêm câu": "+ Add question",
  "Khôi phục cài đặt gốc": "Restore defaults",
  "Hủy": "Cancel",
  "Lưu": "Save",
  "Đoán tên {n} loại quả": "Guess {n} fruits",
  "DỄ": "EASY",
  "VỪA": "MEDIUM",
  "KHÓ": "HARD",
  "SIÊU KHÓ": "EXPERT",
  "Hình trái cây": "Fruit image",
  "Đáp án": "Answer",
  "Độ khó": "Difficulty",
  "Xóa câu": "Delete question",
  "Ảnh từ URL": "Image URL",
  "https://… (đường dẫn trực tiếp tới ảnh)": "https://… (direct image link)",
  "URL hình ảnh": "Image URL",
  "Không đọc được ảnh nền.": "Unable to read the background image.",
  "Khôi phục cài đặt gốc? Bộ câu hỏi tùy chỉnh, ảnh nền và mọi thay đổi chưa lưu sẽ bị xóa.": "Restore defaults? Custom questions, background and unsaved changes will be lost.",
  "Không thể khôi phục. Hãy kiểm tra quyền lưu trữ của trình duyệt.": "Cannot reset. Check browser storage permissions.",
  "Cần ít nhất một câu hỏi và mỗi câu phải có đáp án.": "Add at least one question and fill in every answer.",
  "URL hình ảnh phải bắt đầu bằng http:// hoặc https://.": "Image URLs must start with http:// or https://.",
  "Đang đọc ảnh nền…": "Reading background image…",
  "Hãy chọn ảnh nền trên máy.": "Choose a local background image.",
  "Hãy nhập URL ảnh nền http:// hoặc https://.": "Enter a background URL starting with http:// or https://.",
  "Trình duyệt không cho lưu dữ liệu. Hãy kiểm tra quyền lưu trữ.": "Cannot save. Check browser storage permissions.",
  "Trình duyệt không hỗ trợ toàn màn hình.": "Full screen unavailable.",
  "Thoát toàn màn hình": "Exit full screen",
  "⛶ Toàn màn hình": "⛶ Full screen",
  "Đã tạm dừng": "Paused",
  "Đây là đáp án!": "Here is the answer!",
  "Nhìn hình và nói đáp án nhé!": "Say the answer out loud!",
  "Tiếp tục": "Resume",
  "Tạm dừng": "Pause",
  "▶ Bắt đầu": "▶ Start",
  "Nhìn hình và nói tên quả nhé!": "Look and name the fruit!",
  "Chơi lại": "Play again",
  "Không tải được ảnh câu {n}. Hãy kiểm tra cài đặt.": "Could not load image {n}. Check settings.",
  "Không tải được ảnh nền; đang dùng màu nền.": "Cannot load background. Using a solid color.",
  "Câu ": "Q ",
  " trên ": " of ",
  " giây.": " seconds.",
  "Đây là quả gì?": "What fruit is this?",
  "Đáp án là…": "The answer is…",
  "Đáp án: ": "Answer: ",
  "Con muốn chơi thêm lần nữa không?": "Want to play again?",
  "Giỏi quá!": "Well done!",
  "Đã hoàn thành ": "Completed ",
  " câu": " questions",
  " câu.": " questions."
};
function translate(text, lang) {
  return lang === 'en' ? english[text] ?? text : text;
}

// Capture only the original static labels, before question rows are created.
function bindLabels(root) {
  const bindings = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const source = node.data.trim();
    if (source) bindings.push(lang => node.data = translate(source, lang));
  }
  for (const element of [root,...root.querySelectorAll('*')]) {
    for (const attr of ['aria-label','placeholder','title','alt']) {
      const source = element.getAttribute(attr);
      if (source) bindings.push(lang => element.setAttribute(attr, translate(source,lang)));
    }
  }
  return lang => bindings.forEach(apply => apply(lang));
}

Object.assign(english,{
  "Xuất Excel": "Export Excel",
  "Nhập Excel": "Import Excel",
  "Xuất .xlsx để lấy mẫu. Sửa Questions theo thứ tự phát, Episode để đổi tiêu đề và thời gian. Xem mã ảnh ở Catalog.": "Export an .xlsx template. Edit Questions in playback order and Episode for title and timing. Find image IDs in Catalog.",
  "Lời dẫn / ghi chú (không hiện khi chơi)": "Narration / notes (hidden during play)",
  "Đưa lên": "Move up",
  "Đưa xuống": "Move down",
  "Sai mẫu. Hãy dùng tệp đã xuất và giữ tiêu đề cột trong Questions.": "Use an exported template and keep the Questions headers.",
  "Hãy nhập giá trị trực tiếp.": "Enter a literal value.",
  "Giá trị không hợp lệ.": "Invalid value.",
  "Chọn ảnh trong Catalog hoặc nhập URL ảnh.": "Use a Catalog image or an image URL.",
  "Đáp án cần từ 1 đến 40 ký tự.": "Answer must contain 1–40 characters.",
  "Độ khó không hợp lệ.": "Invalid difficulty.",
  "Ghi chú quá 1000 ký tự.": "Notes exceed 1,000 characters.",
  "Chưa có câu hỏi.": "No questions.",
  "Kiểm tra lại ảnh và đáp án trước khi xuất.": "Check images and answers before exporting.",
  "Không thể xuất Excel.": "Excel export failed.",
  "Đang đọc Excel…": "Reading Excel…",
  "Thay bản nháp bằng kịch bản này? Bấm Lưu để áp dụng.": "Replace your draft with this script? Click Save to apply.",
  "Đã nhập bản nháp. Bấm Lưu để áp dụng.": "Draft imported. Click Save to apply.",
  "Không đọc được tệp .xlsx. Hãy dùng mẫu đã xuất.": "Cannot read .xlsx. Use an exported template."
});

Object.assign(english,{
  "Mẫu chủ đề": "Topic template",
  "Chọn để điền tiêu đề và câu hỏi": "Fill in title and question",
  "Câu hỏi chung": "Default question",
  "Câu hỏi riêng (để trống dùng câu hỏi chung)": "Question override (blank uses default)",
  "+ Ảnh từ URL": "+ Image from URL",
  "Hình minh họa": "Image",
  "Họa tiết nền": "Background pattern",
  "Câu hỏi tối đa 80 ký tự.": "Questions must be 80 characters or fewer.",
  "Mẫu chỉ đổi chữ. Thêm ảnh chủ đề khác bằng URL trong Bộ câu hỏi.": "Templates change text only. Add images for other topics by URL in Questions.",
  "Trái cây": "Fruit",
  "Đoán tên {n} loại quả": "Guess {n} fruits",
  "Đây là quả gì?": "What fruit is this?",
  "Các loài cá": "Fish",
  "Đoán tên {n} loài cá": "Guess {n} fish species",
  "Đây là loài cá gì?": "What fish is this?",
  "Động vật": "Animals",
  "Đoán tên {n} con vật": "Guess {n} animals",
  "Đây là con gì?": "What animal is this?",
  "Cây cối": "Plants",
  "Đoán tên {n} loài cây": "Guess {n} plants",
  "Đây là cây gì?": "What plant is this?",
  "Hành tinh": "Planets",
  "Đoán tên {n} hành tinh": "Guess {n} planets",
  "Đây là hành tinh nào?": "Which planet is this?",
  "Các loại đậu": "Beans",
  "Đoán tên {n} loại đậu": "Guess {n} types of beans",
  "Đây là loại đậu gì?": "What kind of bean is this?",
  "Tổng hợp": "Mixed",
  "Bé đoán hình cùng chơi": "Guess the picture",
  "Đây là gì?": "What is this?"
});

english['Sẵn sàng nào!'] = 'Get ready!';

english['Hiệu ứng chuyển động']='Motion effects';

Object.assign(english,{
  "Nhận diện kênh": "Channel branding",
  "Hiện nhận diện kênh": "Show channel branding",
  "Tên kênh": "Channel name",
  "Độ đậm tên kênh": "Name opacity",
  "Logo kênh": "Channel logo",
  "Xóa logo": "Remove logo",
  "Không đọc được logo.": "Cannot read logo.",
  "Đang đọc logo…": "Loading logo…"
});

english['Tia sáng truyện tranh']='Comic sunburst';

Object.assign(english,{
  "Mở đầu và lưới hình": "Intro and grid",
  "Mời đăng ký và thích": "Like and subscribe prompts",
  "Chào mừng bé trở lại với": "Welcome back to",
  "Chào mừng bé trở lại!": "Welcome back!",
  "Chọn thử thách tiếp theo nhé!": "Pick your next challenge!",
  "Trước khi bắt đầu…": "Before we start…",
  "Nhớ thích video và đăng ký kênh nhé!": "Make sure to like and subscribe!",
  "Đăng ký kênh để khám phá thêm nhiều câu đố vui!": "Subscribe to the channel for more exciting quizzes!",
  "Thích & Đăng ký": "Like & Subscribe",
  "Đăng ký": "Subscribe"
});

Object.assign(english,{
  "Lời mời tương tác (CTA)": "Calls to action (CTA)",
  "Soạn riêng cho từng ngôn ngữ. Để trống để dùng lời mặc định. Dùng {channel} để chèn tên kênh.": "Edit each language separately. Leave blank for defaults. Insert {channel} for the channel name.",
  "Mở đầu": "Intro",
  "Lời chào (giây)": "Welcome (seconds)",
  "Lời chào": "Greeting",
  "Trước khi chơi": "Before play",
  "Hiện lời mời đăng ký": "Show subscribe prompt",
  "Thời lượng (giây)": "Duration (seconds)",
  "Tiêu đề": "Heading",
  "Lời nhắn": "Message",
  "Chữ trên nút": "Button label",
  "Cuối video": "End screen",
  "Hiện lời mời cuối video": "Show end prompt"
});

Object.assign(english,{
  'Nhìn 1 hình đoán chữ':'One-picture quiz','Nhìn 2 hình đoán chữ':'Two-picture puzzle','Nhìn 3 hình đoán chữ':'Three-picture puzzle',
  'Ghép hai hình':'Two-picture puzzles','Ghép ba hình':'Three-picture puzzles','Chọn đáp án đúng':'Multiple choice',
  'Thử thách chữ cái':'Letter challenge','Thử thách tính nhẩm':'Mental math',
  'Đây là tỉnh thành nào?':'Which province or city is this?', 'Ghép ba hình thành cụm từ nào?':'What phrase do these pictures make?',
  'Đâu là đáp án đúng?':'Which answer is correct?', 'Kể tên một loại trái cây bắt đầu bằng chữ…':'Name a fruit starting with…',
  'Kết quả bằng bao nhiêu?':'What is the result?', 'Hình 1':'Picture 1','Hình 2':'Picture 2','Hình 3':'Picture 3',
  'Chữ cái':'Letter','Gợi ý 2':'Example 2','Gợi ý 3':'Example 3','Phép tính':'Expression','Đáp án gợi ý':'Possible answers',
  'Ảnh gợi ý 1':'Example image 1','Ảnh gợi ý 2':'Example image 2','Ảnh gợi ý 3':'Example image 3',
  'Emoji, mã ảnh hoặc URL ảnh':'Emoji, catalog ID or image URL','Hãy nhập một chữ cái.':'Enter a single letter.',
  'Hãy điền đủ các ô của mẫu chơi.':'Complete the required template fields.',
  'Ba lựa chọn phải khác nhau và một lựa chọn phải trùng với đáp án.':'Enter three distinct choices, one matching the answer.',
  'Chọn một đáp án nhé!':'Choose an answer!', 'Kể tên theo chữ cái nhé!':'Name something starting with the letter!'
});
Object.assign(english,{
  'Khởi động':'Warm-up','Tìm số bí mật':'Mystery number','Vòng về đích':'Finish line',
  'Cùng tính kết quả của phép tính nhé!':'Work out the answer!',
  'Bây giờ mình thử tìm số bị giấu nhé!':'Now try to find the hidden number!',
  'Đếm từng nhóm hình rồi tìm kết quả nhé!':'Count each group of pictures and find the answer!',
  'Chào các nhà toán học nhí!':'Hello, little mathematicians!',
  'Khi thấy dấu hỏi, con hãy nói đáp án trước khi ngôi sao về đích nhé!':'When you see the question mark, say your answer before the star reaches the finish!',
  'Dùng tập mẫu 3 vòng':'Use three-round sample',
  'Thay bộ câu hỏi đang soạn bằng tập mẫu 3 vòng?':'Replace the draft questions with the three-round sample?'
});
Object.assign(english,{
  'Hiện lời chào mở đầu':'Show opening greeting',
  'Hiện lưới giới thiệu':'Show intro grid',
  'Đếm ngược 3–2–1':'3–2–1 countdown'
});
Object.assign(english,{'Hiện đếm ngược':'Show countdown','Đếm ngược (giây)':'Countdown (seconds)','Lưới giới thiệu (giây)':'Intro grid (seconds)'});
Object.assign(english,{'Số nào còn thiếu?':'Which number is missing?','Có tất cả bao nhiêu?':'How many are there altogether?'});
Object.assign(english,{'Xem thử':'Preview','Vòng':'Round','Tự nhận dạng':'Automatic','Đáp án đúng':'Correct answer','Chuyển sang':'Next round','Bật mí':'Reveal answer','Quay lại':'Back'});
Object.assign(english,{'Tăng tốc':'Speed up','Về đích':'Finish line','Nhân bản':'Duplicate','Câu hỏi':'Question','Đáp án đúng (A/B/C)':'Correct choice (A/B/C)','Đáp án gợi ý 1':'First suggested answer','Ảnh hoặc URL':'Image or URL'});
Object.assign(english,{'Tìm câu trong vòng':'Search this round','Hãy thêm câu hỏi cho vòng: ':'Add a question to the round: '});
Object.assign(english,{'URL ảnh hoặc assets/…':'Image URL or assets/…','Tải ảnh lên':'Upload image','Xóa ảnh':'Remove image','Không đọc được ảnh.':'Could not read the image.','Đang đọc ảnh…':'Reading image…','Hãy tải ảnh lên hoặc nhập URL ảnh.':'Upload an image or enter its URL.'});
Object.assign(english,{'Chuyển vòng':'Round transitions','Hiện cảnh chuyển vòng':'Show transition scene','Rèm sân khấu':'Stage curtains','Mây trôi':'Drifting clouds','Trời sao':'Starry sky','Tiêu đề vòng 2':'Round 2 title','Tiêu đề vòng 3':'Round 3 title','Dòng phụ':'Subtitle','Vòng {n} / 3':'Round {n} / 3'});
