// ============================================================
// PHÒNG THÍ NGHIỆM SỐ - KHTN 7: ÂM THANH
// Trạm 01 dùng 4 bản ghi MP3 thực tế trong thư mục assets.
// ============================================================

const $ = id => document.getElementById(id);

let audio = null;
let task = 0;
let done = new Set();
let currentRecording = null;

// ============================================================
// THỐNG KÊ KẾT QUẢ HỌC SINH QUA GOOGLE SHEETS
// Dán đường dẫn Apps Script có đuôi /exec vào hằng số bên dưới.
// ============================================================
const google_sheet = 'https://script.google.com/macros/s/AKfycbz094WmNq5yinRkAxRdUI7mbWB_eMp4rNXaIznvT54mA6E6dfobMZ7H3APsFkMX0FTf/exec';
let currentStudent = null;
let currentSessionId = null;
let sessionStartedAt = null;

function createSessionId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return 'PHIEN-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

function sendStudentEvent(eventName, station, item, answer, result, details = '') {
  if (!currentStudent || !currentSessionId) return;

  if (!google_sheet ||
      google_sheet.includes('DAN_DUONG_DAN')) {
    console.warn('Chưa cấu hình đường dẫn Google Apps Script /exec.');
    return;
  }

  const now = new Date();
  const payload = {
    timestamp: now.toISOString(),
    name: currentStudent.name,
    className: currentStudent.className,
    sessionId: currentSessionId,
    sessionStartedAt: sessionStartedAt,
    elapsedSeconds: sessionStartedAt
      ? Math.max(0, Math.round((now.getTime() - sessionStartedAt) / 1000))
      : 0,
    event: eventName,
    station: station || '',
    item: item || '',
    answer: answer == null ? '' : String(answer),
    result: result || '',
    details: details || ''
  };

  // Apps Script nhận dữ liệu dạng text/plain; no-cors phù hợp với Web App.
  fetch(google_sheet, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    keepalive: true
  }).catch(error => {
    console.error('Không gửi được dữ liệu thống kê:', error);
  });
}

function finishStudentSession() {
  if (!currentStudent || !currentSessionId) return;
  sendStudentEvent(
    'Kết thúc phiên', '', '', '', 'Đã kết thúc',
    'Học sinh rời khỏi phiên học tập.'
  );
}

window.addEventListener('pagehide', finishStudentSession);

const soundFiles = [
  'assets/Tieng-nuoc-chay.mp3',
  'assets/Tieng-ve-keu.mp3',
  'assets/Tieng-dan-ghita.mp3',
  'assets/Tieng-sao.mp3'
];

// ------------------------------------------------------------
function ac() {
  if (!audio) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      throw new Error('Trình duyệt không hỗ trợ Web Audio API.');
    }
    audio = new AudioContextClass();
  }

  if (audio.state === 'suspended') {
    audio.resume();
  }

  return audio;
}

// Các hàm mô phỏng âm thanh cũ được giữ lại để không làm ảnh hưởng
// đến các phần khác nếu mã nguồn hoặc giao diện còn tham chiếu đến chúng.

// ------------------------------------------------------------
// QUẢN LÝ BẢN GHI ÂM THỰC TẾ - TRẠM 01
// ------------------------------------------------------------

function stopRecording() {
  if (currentRecording) {
    currentRecording.pause();

    try {
      currentRecording.currentTime = 0;
    } catch (error) {
      // Bỏ qua trường hợp trình duyệt chưa tải metadata.
    }

    currentRecording.onended = null;
    currentRecording.onerror = null;
    currentRecording = null;
  }

  const playButton = $('playMystery');
  if (playButton) {
    playButton.textContent = '▶';
  }
}

function showTask() {
  $('count').textContent =
    'MẪU ÂM ' + String(task + 1).padStart(2, '0') + ' / 04';

  $('prompt').textContent =
    'Mẫu âm thanh số ' + String(task + 1).padStart(2, '0');

  $('soundAnswer').value = '';
  $('soundFeedback').textContent = '';
  $('soundFeedback').style.color = '';
  $('playMystery').textContent = '▶';
}

$('playMystery').onclick = async () => {
  // Nếu đang phát, nhấn lần nữa để tạm dừng.
  if (currentRecording && !currentRecording.paused) {
    currentRecording.pause();
    $('playMystery').textContent = '▶';
    $('soundFeedback').textContent = 'Đã tạm dừng. Nhấn phát để nghe tiếp.';
    return;
  }

  // Nếu đã có bản ghi được tạm dừng, tiếp tục phát bản ghi đó.
  if (currentRecording && currentRecording.paused &&
      currentRecording.currentTime > 0 &&
      !currentRecording.ended) {
    try {
      await currentRecording.play();
      $('playMystery').textContent = 'Ⅱ';
      $('soundFeedback').textContent = 'Đang phát âm thanh. Hãy lắng nghe!';
      $('soundFeedback').style.color = '#65e0b0';
    } catch (error) {
      $('soundFeedback').textContent = 'Không thể phát âm thanh. Em hãy thử lại.';
      $('soundFeedback').style.color = '#ffad8e';
    }
    return;
  }

  stopRecording();

  const recording = new Audio(soundFiles[task]);
  currentRecording = recording;
  recording.preload = 'auto';
  recording.volume = 1;

  $('playMystery').textContent = '…';
  $('soundFeedback').textContent = 'Đang tải âm thanh...';
  $('soundFeedback').style.color = '';

  recording.onended = () => {
    if (currentRecording !== recording) return;

    $('playMystery').textContent = '↻';
    $('soundFeedback').textContent =
      'Em hãy lắng nghe và nhận biết âm thanh nhé!';
    $('soundFeedback').style.color = '#65e0b0';
  };

  recording.onerror = () => {
    if (currentRecording !== recording) return;

    $('playMystery').textContent = '▶';
    $('soundFeedback').textContent =
      'Không tải được âm thanh. Hãy kiểm tra tệp MP3 trong thư mục assets.';
    $('soundFeedback').style.color = '#ffad8e';
    currentRecording = null;
  };

  try {
    await recording.play();

    if (currentRecording === recording) {
      $('playMystery').textContent = 'Ⅱ';
      $('soundFeedback').textContent = 'Đang phát âm thanh. Hãy lắng nghe!';
      $('soundFeedback').style.color = '#65e0b0';
    }
  } catch (error) {
    if (currentRecording === recording) {
      $('playMystery').textContent = '▶';
      $('soundFeedback').textContent =
        'Không thể phát âm thanh. Em hãy nhấn thử lại.';
      $('soundFeedback').style.color = '#ffad8e';
      currentRecording = null;
    }
  }
};

// ------------------------------------------------------------
// ĐĂNG NHẬP HỌC SINH
// ------------------------------------------------------------

$('loginForm').addEventListener('submit', e => {
  e.preventDefault();

  const name = $('name').value.trim().replace(/\s+/g, ' ');
  const className = $('class').value.trim();

  if (name.length < 3) {
    $('loginError').textContent = 'Em hãy nhập đầy đủ họ và tên.';
    return;
  }

  if (!/^7\/(?:[1-9]|1\d|20)$/.test(className)) {
    $('loginError').textContent =
      'Lớp phải có dạng 7/x, với x từ 1 đến 20. Ví dụ 7/5.';
    return;
  }

  // Tạo phiên mới cho mỗi lần học sinh bắt đầu.
  currentStudent = { name, className };
  currentSessionId = createSessionId();
  sessionStartedAt = Date.now();

  $('hello').textContent = name;
  $('className').textContent = className;

  sendStudentEvent(
    'Đăng nhập', '', '', '', 'Bắt đầu học',
    'Học sinh bắt đầu phiên học tập tại Phòng thí nghiệm Âm thanh.'
  );
  $('login').classList.add('hidden');
  $('lab').classList.remove('hidden');
  window.scrollTo(0, 0);
});

$('change').onclick = () => {
  stopRecording();
  finishStudentSession();
  currentStudent = null;
  currentSessionId = null;
  sessionStartedAt = null;
  $('lab').classList.add('hidden');
  $('login').classList.remove('hidden');
};

// ------------------------------------------------------------
// CHUYỂN TRẠM
// ------------------------------------------------------------

document.querySelectorAll('.tab').forEach(button => {
  button.onclick = () => {
    stopRecording();

    document.querySelectorAll('.tab').forEach(tab => {
      tab.classList.toggle('active', tab === button);
    });

    document.querySelectorAll('.zone').forEach(zone => {
      zone.classList.toggle('active', zone.id === button.dataset.zone);
    });

    if (button.dataset.zone === 'z4') {
      draw();
    }
  };
});

// ------------------------------------------------------------
// KIỂM TRA ĐÁP ÁN TRẠM 01
// ------------------------------------------------------------

$('checkSound').onclick = () => {
  const questionIndex = task;
  const studentAnswer = $('soundAnswer').value.trim();
  const value = studentAnswer.toLocaleLowerCase('vi').trim();

  const aliases = [
    ['nước chảy', 'tiếng nước', 'nước'],
    ['ve kêu', 'tiếng ve', 'con ve', 've'],
    ['đàn ghita', 'guitar', 'ghita', 'tiếng đàn', 'đàn'],
    ['tiếng sáo', 'thổi sáo', 'sáo']
  ];

  if (aliases[questionIndex].some(answer => value.includes(answer))) {
    sendStudentEvent(
      'Trả lời', 'Trạm 01', 'Mẫu âm thanh ' + String(questionIndex + 1).padStart(2, '0'),
      studentAnswer, 'Đúng', 'Nhận biết nguồn âm.'
    );
    done.add(task);
    stopRecording();

    $('soundFeedback').textContent =
      '✓ Chính xác! Em đã nhận biết đúng âm thanh.';
    $('soundFeedback').style.color = '#65e0b0';

    $('progress').style.width = (done.size / 4 * 100) + '%';

    if (done.size === 4) {
      $('prompt').textContent = 'Hoàn thành 4/4 âm thanh!';
      $('soundFeedback').textContent =
        '🎉 Xuất sắc! Em đã nhận biết đủ bốn âm thanh.';
      $('soundFeedback').style.color = '#65e0b0';
      task = 0;
    } else {
      task = (task + 1) % 4;
      setTimeout(showTask, 1000);
    }
  } else {
    sendStudentEvent(
      'Trả lời', 'Trạm 01', 'Mẫu âm thanh ' + String(questionIndex + 1).padStart(2, '0'),
      studentAnswer, 'Chưa đúng', 'Nhận biết nguồn âm.'
    );
    $('soundFeedback').textContent =
      'Chưa chính xác. Em hãy nghe lại và thử thêm nhé.';
    $('soundFeedback').style.color = '#ffad8e';
  }
};

// ------------------------------------------------------------
// KIỂM TRA ĐÁP ÁN TRẠM 02
// ------------------------------------------------------------

document.querySelectorAll('.check').forEach(button => {
  button.onclick = () => {
    const card = button.closest('article');
    const input = card.querySelector('input');
    const feedback = card.querySelector('.feedback');
    const studentAnswer = input.value.trim();
    const value = studentAnswer.toLocaleLowerCase('vi').trim();
    const answers = input.dataset.answer.split('|');
    const heading = card.querySelector('h3, h4, h2');
    const itemName = heading ? heading.textContent.trim() : 'Nội dung quan sát';
    const cardIndex = Array.from(document.querySelectorAll('.check')).indexOf(button) + 1;

    if (answers.some(answer => value === answer || value.includes(answer))) {
      sendStudentEvent(
        'Trả lời', 'Trạm 02', itemName || ('Câu quan sát ' + cardIndex),
        studentAnswer, 'Đúng', 'Xác định bộ phận dao động.'
      );
      feedback.textContent =
        '✓ Chính xác! Em đã xác định đúng bộ phận dao động.';
      feedback.style.color = '#65e0b0';
    } else {
      sendStudentEvent(
        'Trả lời', 'Trạm 02', itemName || ('Câu quan sát ' + cardIndex),
        studentAnswer, 'Chưa đúng', 'Xác định bộ phận dao động.'
      );
      feedback.textContent =
        'Em quan sát lại hình và thử suy nghĩ xem bộ phận nào đang rung nhé.';
      feedback.style.color = '#ffad8e';
    }
  };
});

// ------------------------------------------------------------
// TRẠM 03: TƯƠNG TÁC VỚI NHẠC CỤ
// ------------------------------------------------------------
// Đường dẫn âm thanh
const touchSounds = {
  guitar: 'assets/Tieng-dan-ghita.mp3',
  drum: 'assets/Tieng-trong.mp3',
  speaker: 'assets/Tieng-loa.mp3'
};

let touchAudio = null;
let touchTimer = null;

function stopTouchAudio() {
  if (touchAudio) {
    touchAudio.pause();
    touchAudio.currentTime = 0;
    touchAudio = null;
  }

  clearTimeout(touchTimer);

  document.querySelectorAll('.instrument-stage')
    .forEach(stage => {
      stage.classList.remove('is-vibrating');
    });
}

function playTouchSound(type, stage) {
  stopTouchAudio();

  const file = touchSounds[type];
  if (!file) return;

  touchAudio = new Audio(file);
  touchAudio.volume = 1;

  stage.classList.add('is-vibrating');

  const feedback = stage.parentElement.querySelector('.feedback');
  const instrumentNames = {
    guitar: 'Dây đàn ghita',
    drum: 'Mặt trống',
    speaker: 'Màng loa'
  };

  sendStudentEvent(
    'Tương tác', 'Trạm 03', instrumentNames[type] || type,
    'Chạm đúng bộ phận dao động', 'Đúng', 'Phát âm thanh tương ứng.'
  );

  feedback.textContent = '✓ Chính xác! Em đã chạm đúng bộ phận dao động.';
  feedback.style.color = '#65e0b0';

  touchAudio.onended = () => {
    stage.classList.remove('is-vibrating');
  };

  touchAudio.onerror = () => {
    stage.classList.remove('is-vibrating');
    feedback.textContent = 'Không tải được âm thanh. Hãy kiểm tra tệp MP3.';
    feedback.style.color = '#ffad8e';
  };

  touchAudio.play().catch(error => {
    console.error('Lỗi phát âm thanh:', error);
    stage.classList.remove('is-vibrating');
    feedback.textContent = 'Không thể phát âm thanh. Em hãy thử lại.';
    feedback.style.color = '#ffad8e';
  });
}

// Xử lý thao tác chạm
document.querySelectorAll('.instrument-stage').forEach(stage => {

  const feedback = stage.parentElement.querySelector('.feedback');

  // Chạm đúng bộ phận
  stage.querySelector('.hotspot').addEventListener('click', event => {
    event.stopPropagation();

    const type = stage.dataset.instrument;

    playTouchSound(type, stage);
  });

  // Chạm sai vị trí
  stage.addEventListener('click', () => {
    stopTouchAudio();

    const instrumentNames = {
      guitar: 'Đàn ghita',
      drum: 'Trống',
      speaker: 'Loa phát thanh'
    };
    sendStudentEvent(
      'Tương tác', 'Trạm 03', instrumentNames[stage.dataset.instrument] || 'Nhạc cụ',
      'Chạm sai vị trí', 'Chưa đúng', 'Chạm ngoài vùng bộ phận dao động.'
    );

    feedback.textContent =
      '✗ Chưa đúng! Em hãy tìm bộ phận đang dao động nhé.';

    feedback.style.color = '#ffad8e';
  });

});

// ------------------------------------------------------------
// TRẠM 04: MÁY ĐO SÓNG ÂM
// ------------------------------------------------------------

const cv = $('wave');
const cx = cv.getContext('2d');

function draw() {
  const width = cv.width;
  const height = cv.height;
  const amplitude = +$('amp').value / 100;
  const frequency = +$('freq').value;

  cx.clearRect(0, 0, width, height);
  cx.fillStyle = '#061a29';
  cx.fillRect(0, 0, width, height);

  cx.strokeStyle = '#18394c';
  cx.lineWidth = 1;

  for (let x = 0; x <= width; x += 50) {
    cx.beginPath();
    cx.moveTo(x, 0);
    cx.lineTo(x, height);
    cx.stroke();
  }

  for (let y = 0; y <= height; y += 34) {
    cx.beginPath();
    cx.moveTo(0, y);
    cx.lineTo(width, y);
    cx.stroke();
  }

  cx.strokeStyle = '#3d7180';
  cx.setLineDash([7, 7]);
  cx.beginPath();
  cx.moveTo(0, height / 2);
  cx.lineTo(width, height / 2);
  cx.stroke();
  cx.setLineDash([]);

  cx.shadowBlur = 12;
  cx.shadowColor = '#53e5d2';
  cx.strokeStyle = '#66e9d4';
  cx.lineWidth = 4;
  cx.beginPath();

  for (let x = 0; x <= width; x++) {
    const y = height / 2 -
      Math.sin(x / width * Math.PI * 2 * frequency) *
      amplitude * height * 0.39;

    if (x) {
      cx.lineTo(x, y);
    } else {
      cx.moveTo(x, y);
    }
  }

  cx.stroke();
  cx.shadowBlur = 0;

  $('ampValue').textContent = Math.round(amplitude * 100) + '%';
  $('freqValue').textContent = frequency;
  $('readout').textContent =
    'BIÊN ĐỘ ' + Math.round(amplitude * 100) +
    '% · TẦN SỐ ' + frequency + ' Hz';
}

$('amp').oninput = draw;
$('freq').oninput = draw;
window.addEventListener('resize', draw);

$('playTone').onclick = () => {
  const c = ac();
  const oscillator = c.createOscillator();
  const gain = c.createGain();
  const amplitude = +$('amp').value / 100;
  const frequency = +$('freq').value;

  oscillator.type = 'sine';
  oscillator.frequency.value = 220 + frequency * 45;

  gain.gain.setValueAtTime(0.001, c.currentTime);
  gain.gain.linearRampToValueAtTime(amplitude * 0.2, c.currentTime + 0.08);
  gain.gain.setValueAtTime(amplitude * 0.2, c.currentTime + 1);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1.3);

  oscillator.connect(gain).connect(c.destination);
  oscillator.start();
  oscillator.stop(c.currentTime + 1.35);
};

// ------------------------------------------------------------
// TRẠM 02: KHÔNG PHÁT ĐỒNG THỜI NHIỀU VIDEO
// ------------------------------------------------------------

document.querySelectorAll('.observation-video').forEach(video => {
  video.addEventListener('play', () => {
    document.querySelectorAll('.observation-video').forEach(other => {
      if (other !== video) {
        other.pause();
      }
    });
  });
});

// Hiển thị mẫu âm thanh đầu tiên khi trang được tải.
showTask();
draw();


/* =========================================================
   NÂNG CẤP TRẠM 04: HIỂN THỊ BIÊN ĐỘ VÀ TẦN SỐ TRỰC QUAN
   Giữ nguyên các chức năng và dữ liệu hiện có.
   ========================================================= */

function draw() {
    const width = cv.width;
    const height = cv.height;

    const amplitudePercent = Number($('amp').value);
    const frequency = Number($('freq').value);

    const amplitude = amplitudePercent / 100;
    const centerY = height / 2;
    const amplitudePx = amplitude * height * 0.39;

    cx.clearRect(0, 0, width, height);

    // 1. NỀN ĐỒ THỊ
    cx.fillStyle = '#061a29';
    cx.fillRect(0, 0, width, height);

    // 2. LƯỚI TỌA ĐỘ
    cx.strokeStyle = '#18394c';
    cx.lineWidth = 1;

    for (let x = 0; x <= width; x += 50) {
        cx.beginPath();
        cx.moveTo(x, 0);
        cx.lineTo(x, height);
        cx.stroke();
    }

    for (let y = 0; y <= height; y += 34) {
        cx.beginPath();
        cx.moveTo(0, y);
        cx.lineTo(width, y);
        cx.stroke();
    }

    // 3. ĐƯỜNG CÂN BẰNG
    cx.strokeStyle = '#3d7180';
    cx.lineWidth = 2;
    cx.setLineDash([8, 7]);

    cx.beginPath();
    cx.moveTo(0, centerY);
    cx.lineTo(width, centerY);
    cx.stroke();

    cx.setLineDash([]);

    // 4. ĐÁNH DẤU CÁC CHU KỲ
    const cycleWidth = width / frequency;

    cx.strokeStyle = 'rgba(182,156,255,0.35)';
    cx.lineWidth = 1;

    for (let i = 0; i <= frequency; i++) {
        const x = i * cycleWidth;

        cx.beginPath();
        cx.moveTo(x, 0);
        cx.lineTo(x, height);
        cx.stroke();
    }

    // 5. VẼ SÓNG ÂM
    cx.beginPath();

    for (let x = 0; x <= width; x++) {
        const angle = x / width * Math.PI * 2 * frequency;

        const y = centerY -
            Math.sin(angle) * amplitudePx;

        if (x === 0) {
            cx.moveTo(x, y);
        } else {
            cx.lineTo(x, y);
        }
    }

    cx.shadowBlur = 15;
    cx.shadowColor = '#53e5d2';
    cx.strokeStyle = '#66e9d4';
    cx.lineWidth = 4;
    cx.stroke();
    cx.shadowBlur = 0;

    // 6. CHỈ BÁO BIÊN ĐỘ
    const arrowX = 95;
    const peakY = centerY - amplitudePx;

    cx.strokeStyle = '#ffbf69';
    cx.fillStyle = '#ffbf69';
    cx.lineWidth = 2;
    cx.setLineDash([5, 4]);

    cx.beginPath();
    cx.moveTo(arrowX, centerY);
    cx.lineTo(arrowX, peakY);
    cx.stroke();

    cx.setLineDash([]);

    // Mũi tên phía trên
    cx.beginPath();
    cx.moveTo(arrowX, peakY);
    cx.lineTo(arrowX - 6, peakY + 10);
    cx.lineTo(arrowX + 6, peakY + 10);
    cx.closePath();
    cx.fill();

    // Mũi tên phía dưới
    cx.beginPath();
    cx.moveTo(arrowX, centerY);
    cx.lineTo(arrowX - 6, centerY - 10);
    cx.lineTo(arrowX + 6, centerY - 10);
    cx.closePath();
    cx.fill();

    // Nhãn biên độ
    cx.font = 'bold 15px Arial';
    cx.textAlign = 'left';
    cx.fillStyle = '#ffbf69';

    const labelY = Math.max(22, peakY - 12);

    cx.fillText(
        'A = ' + Math.round(amplitudePx),
        arrowX + 14,
        labelY
    );

    // 7. CHỈ BÁO TẦN SỐ VÀ CHU KỲ
    const markerY = height - 18;

    cx.strokeStyle = '#b69cff';
    cx.fillStyle = '#b69cff';
    cx.lineWidth = 2;

    for (let i = 0; i < frequency; i++) {
        const x1 = i * cycleWidth;
        const x2 = (i + 1) * cycleWidth;

        cx.beginPath();
        cx.moveTo(x1, markerY);
        cx.lineTo(x1, markerY - 9);
        cx.stroke();

        cx.beginPath();
        cx.moveTo(x2, markerY);
        cx.lineTo(x2, markerY - 9);
        cx.stroke();
    }

    // Nhãn chu kỳ
    cx.font = 'bold 14px Arial';
    cx.textAlign = 'right';
    cx.fillStyle = '#b69cff';

    cx.fillText(
        frequency + ' chu kỳ / 1 giây',
        width - 15,
        height - 30
    );

    // 8. CẬP NHẬT GIÁ TRỊ TRÊN GIAO DIỆN
    $('ampValue').textContent = amplitudePercent + '%';

    $('freqValue').textContent = frequency + ' Hz';

    $('readout').textContent =
    'BIÊN ĐỘ: ' + amplitudePercent +
    '% (' + Math.round(amplitudePx) + ')' +
    '  ·  TẦN SỐ: ' + frequency + ' Hz';
}

// Cập nhật ngay khi học sinh kéo thanh điều chỉnh
$('amp').oninput = draw;
$('freq').oninput = draw;

// Vẽ lại khi thay đổi kích thước cửa sổ
window.addEventListener('resize', draw);

// Hiển thị đồ thị sau khi bổ sung
draw();


// =====================================================
// TRẠM 04: PHÁT ÂM THANH LIÊN TỤC - BẬT/TẮT
// =====================================================

let continuousOscillator = null;
let continuousGain = null;
let isTonePlaying = false;

// Chuyển đổi giá trị độ to và độ cao
function updateContinuousTone() {

    if (!isTonePlaying || !continuousOscillator || !continuousGain) {
        return;
    }

    const c = ac();

    const amplitude = Number($('amp').value) / 100;
    const frequency = Number($('freq').value);

    // Điều chỉnh độ cao âm thanh
    const targetFrequency = 220 + frequency * 45;

    // Điều chỉnh độ to âm thanh
    const targetVolume = amplitude * 0.2;

    // Thay đổi mượt mà, tránh tiếng nổ khi kéo thanh
    continuousOscillator.frequency.setTargetAtTime(
        targetFrequency,
        c.currentTime,
        0.04
    );

    continuousGain.gain.setTargetAtTime(
        targetVolume,
        c.currentTime,
        0.04
    );
}

// Bật hoặc tắt âm thanh
$('playTone').onclick = async () => {

    const button = $('playTone');

    // Nếu đang phát thì nhấn để tắt
    if (isTonePlaying) {

        isTonePlaying = false;

        if (continuousGain && audio) {
            continuousGain.gain.cancelScheduledValues(audio.currentTime);

            continuousGain.gain.setTargetAtTime(
                0,
                audio.currentTime,
                0.025
            );
        }

        if (continuousOscillator) {
            const oscillator = continuousOscillator;

            continuousOscillator = null;
            continuousGain = null;

            setTimeout(() => {
                try {
                    oscillator.stop();
                    oscillator.disconnect();
                } catch (error) {
                    // Bộ dao động đã dừng.
                }
            }, 150);
        }

        button.textContent = '▶ Nghe âm theo cài đặt';
        button.classList.remove('playing');

        return;
    }

    // Bật âm thanh
    try {

        const c = ac();

        await c.resume();

        continuousOscillator = c.createOscillator();
        continuousGain = c.createGain();

        const frequency = Number($('freq').value);
        const amplitude = Number($('amp').value) / 100;

        continuousOscillator.type = 'sine';

        continuousOscillator.frequency.setValueAtTime(
            220 + frequency * 45,
            c.currentTime
        );

        continuousGain.gain.setValueAtTime(
            0.001,
            c.currentTime
        );

        continuousGain.gain.linearRampToValueAtTime(
            amplitude * 0.2,
            c.currentTime + 0.15
        );

        continuousOscillator.connect(continuousGain);
        continuousGain.connect(c.destination);

        continuousOscillator.start();

        isTonePlaying = true;

        button.textContent = '■ Tắt âm thanh';
        button.classList.add('playing');

    } catch (error) {

        console.error('Không thể phát âm thanh:', error);

        isTonePlaying = false;
        button.textContent = '▶ Nghe âm theo cài đặt';

        alert('Trình duyệt không thể phát âm thanh. Em hãy thử lại nhé!');
    }
};

// Khi thay đổi độ to, âm thanh thay đổi ngay
$('amp').addEventListener('input', updateContinuousTone);

// Khi thay đổi độ cao, âm thanh thay đổi ngay
$('freq').addEventListener('input', updateContinuousTone);

// Ghi nhận giá trị cuối cùng khi học sinh thả thanh điều chỉnh.
$('amp').addEventListener('change', () => {
  sendStudentEvent(
    'Điều chỉnh', 'Trạm 04', 'Độ to / Biên độ',
    $('amp').value + '%', 'Đã điều chỉnh',
    'Tần số tại thời điểm điều chỉnh: ' + $('freq').value + ' Hz.'
  );
});

$('freq').addEventListener('change', () => {
  sendStudentEvent(
    'Điều chỉnh', 'Trạm 04', 'Độ cao / Tần số',
    $('freq').value + ' Hz', 'Đã điều chỉnh',
    'Biên độ tại thời điểm điều chỉnh: ' + $('amp').value + '%.'
  );
});

// Dừng âm thanh khi chuyển sang trạm khác
document.querySelectorAll('.tab').forEach(tab => {

    tab.addEventListener('click', () => {

        if (isTonePlaying && tab.dataset.zone !== 'z4') {
            $('playTone').click();
        }

    });

});

