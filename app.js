// ============================================================
// PHÒNG THÍ NGHIỆM SỐ - KHTN 7: ÂM THANH
// Trạm 01 dùng 4 bản ghi MP3 thực tế trong thư mục assets.
// Trạm 03 và Trạm 04 vẫn sử dụng Web Audio API như mã gốc.
// ============================================================

const $ = id => document.getElementById(id);

let audio = null;
let task = 0;
let done = new Set();
let currentRecording = null;

const soundFiles = [
  'assets/Tieng-nuoc-chay.mp3',
  'assets/Tieng-ve-keu.mp3',
  'assets/Tieng-dan-ghita.mp3',
  'assets/Tieng-sao.mp3'
];

// ------------------------------------------------------------
// ÂM THANH ĐIỆN TỬ DÙNG CHO TRẠM 03 VÀ TRẠM 04
// Không dùng các hàm water/cicada/guitar/flute để phát Trạm 01.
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

function noise(c, duration) {
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

// Các hàm mô phỏng âm thanh cũ được giữ lại để không làm ảnh hưởng
// đến các phần khác nếu mã nguồn hoặc giao diện còn tham chiếu đến chúng.
function water() {
  const c = ac();
  const source = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();

  source.buffer = noise(c, 2);
  filter.type = 'lowpass';
  filter.frequency.value = 950;
  gain.gain.value = 0.22;

  source.connect(filter).connect(gain).connect(c.destination);
  source.start();
  source.stop(c.currentTime + 2);
}

function cicada() {
  const c = ac();
  const oscillator = c.createOscillator();
  const gain = c.createGain();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();

  oscillator.type = 'sawtooth';
  oscillator.frequency.value = 4200;
  gain.gain.value = 0.025;
  lfo.frequency.value = 28;
  lfoGain.gain.value = 0.025;

  lfo.connect(lfoGain).connect(gain.gain);
  oscillator.connect(gain).connect(c.destination);

  oscillator.start();
  lfo.start();
  oscillator.stop(c.currentTime + 1.8);
  lfo.stop(c.currentTime + 1.8);
}

function guitar() {
  const c = ac();

  [196, 247, 294].forEach(hz => {
    const oscillator = c.createOscillator();
    const gain = c.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.value = hz;
    gain.gain.setValueAtTime(0.15, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1.3);

    oscillator.connect(gain).connect(c.destination);
    oscillator.start();
    oscillator.stop(c.currentTime + 1.3);
  });
}

function flute() {
  const c = ac();
  const oscillator = c.createOscillator();
  const gain = c.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(523, c.currentTime);
  oscillator.frequency.linearRampToValueAtTime(659, c.currentTime + 0.5);
  gain.gain.setValueAtTime(0.001, c.currentTime);
  gain.gain.linearRampToValueAtTime(0.15, c.currentTime + 0.1);
  gain.gain.setValueAtTime(0.15, c.currentTime + 1);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1.5);

  oscillator.connect(gain).connect(c.destination);
  oscillator.start();
  oscillator.stop(c.currentTime + 1.55);
}

function drum() {
  const c = ac();
  const source = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();

  source.buffer = noise(c, 0.4);
  filter.type = 'lowpass';
  filter.frequency.value = 180;
  gain.gain.setValueAtTime(0.7, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.4);

  source.connect(filter).connect(gain).connect(c.destination);
  source.start();
  source.stop(c.currentTime + 0.4);
}

function speaker() {
  const c = ac();
  const oscillator = c.createOscillator();
  const gain = c.createGain();

  oscillator.type = 'square';
  oscillator.frequency.value = 440;
  gain.gain.setValueAtTime(0.001, c.currentTime);
  gain.gain.linearRampToValueAtTime(0.1, c.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.6);

  oscillator.connect(gain).connect(c.destination);
  oscillator.start();
  oscillator.stop(c.currentTime + 0.62);
}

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

  $('hello').textContent = name;
  $('className').textContent = className;
  $('login').classList.add('hidden');
  $('lab').classList.remove('hidden');
  window.scrollTo(0, 0);
});

$('change').onclick = () => {
  stopRecording();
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
  const value = $('soundAnswer').value.toLocaleLowerCase('vi').trim();

  const aliases = [
    ['nước chảy', 'tiếng nước', 'nước'],
    ['ve kêu', 'tiếng ve', 'con ve', 've'],
    ['đàn ghita', 'guitar', 'ghita', 'tiếng đàn', 'đàn'],
    ['tiếng sáo', 'thổi sáo', 'sáo']
  ];

  if (aliases[task].some(answer => value.includes(answer))) {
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
    const value = input.value.toLocaleLowerCase('vi').trim();
    const answers = input.dataset.answer.split('|');

    if (answers.some(answer => value === answer || value.includes(answer))) {
      feedback.textContent =
        '✓ Chính xác! Em đã xác định đúng bộ phận dao động.';
      feedback.style.color = '#65e0b0';
    } else {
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
