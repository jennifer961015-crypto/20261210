// 宣告 Three.js 場景、透視攝影機與渲染器全域變數
let scene, camera, renderer;
// 宣告攝影機水平旋轉角度（初始 45 度，位於右上方觀察）
let camAngleY = Math.PI / 4;
// 宣告攝影機垂直仰角（初始 45 度往下看）
let camAngleX = Math.PI / 4;
// 宣告控制縮放比例的 viewSize 變數
let viewSize = 42;
// 宣告是否正在按住滑鼠左鍵拖曳的旗標
let isDragging = false;
// 宣告是否已產生實質拖曳位移的旗標（用以區分「點擊移動」與「拖曳旋轉攝影機」）
let dragMoved = false;
// 宣告按下滑鼠時的初始座標與上一幀座標
let pressMouseX = 0;
let pressMouseY = 0;
let prevMouseX = 0;
let prevMouseY = 0;
// 宣告上一幀時間戳記
let lastTime = 0;

// 宣告遊戲開始自訂面板、左上角打勾進度 UI、多人聊天面板與數學選擇題 Modal UI
let setupOverlay = null;
let progressHud = null;
let progressMarksDiv = null;
let progressTextDiv = null;
let mpStatusDiv = null;
let chatBoxDiv = null;
let chatHistoryDiv = null;
let chatInputEl = null;
let completeBannerDiv = null;
let quizModal = null;
let quizTitleEl = null;
let quizQuestionEl = null;
let quizOptionsDiv = null;
let quizFeedbackEl = null;
let activeQuizSpot = null;

// 判斷滑鼠事件是否發生在 UI 面板/按鈕/輸入框上，避免點擊 UI 時誤觸 3D 移動
function isClickOnUI(target) {
  if (!target || typeof target.closest !== 'function') {
    return false;
  }
  const uiSelectors = [
    'button',
    'input',
    'label',
    'select',
    'textarea'
  ];
  if (uiSelectors.some((sel) => target.closest(sel))) {
    return true;
  }
  const uiContainers = [
    setupOverlay,
    progressHud,
    chatBoxDiv,
    quizModal,
    completeBannerDiv
  ];
  for (const comp of uiContainers) {
    if (comp && comp.elt && comp.elt.contains(target)) {
      return true;
    }
  }
  return false;
}

// 在多人聊天視窗新增一則訊息
function appendChatMessage(sender, text) {
  if (!chatHistoryDiv || !text) {
    return;
  }
  const line = createDiv('');
  line.parent(chatHistoryDiv);
  line.style('margin-bottom', '5px');
  line.style('line-height', '1.35');
  line.style('word-break', 'break-word');

  const nameSpan = createElement('strong', `${sender}：`);
  nameSpan.parent(line);
  nameSpan.style('color', '#FF006E');

  const msgSpan = createElement('span', text);
  msgSpan.parent(line);
  msgSpan.style('color', '#2B193D');

  chatHistoryDiv.elt.scrollTop = chatHistoryDiv.elt.scrollHeight;
}

// 更新左上角集章打勾進度與全部答對完成訊息
function updateProgressUI() {
  if (!progressMarksDiv || !progressTextDiv) {
    return;
  }
  const solvedCount = stampSpots.filter((s) => s.solved).length;
  const totalCount = stampSpots.length;

  const marksHtml = stampSpots
    .map((s) =>
      s.solved
        ? '<span style="color:#FF6D00;font-size:22px;font-weight:900;">✓</span>'
        : '<span style="color:#9E9E9E;font-size:20px;font-weight:bold;">○</span>'
    )
    .join(' ');
  progressMarksDiv.html(marksHtml);
  progressTextDiv.html(`集章進度：${solvedCount} / ${totalCount}`);

  if (completeBannerDiv) {
    if (solvedCount >= totalCount && totalCount > 0) {
      completeBannerDiv.style('display', 'block');
    } else {
      completeBannerDiv.style('display', 'none');
    }
  }
}

// 開啟某個集章點的數學四選一考題視窗
function openStampQuizModal(spot) {
  if (!quizModal || !spot) {
    return;
  }
  activeQuizSpot = spot;
  quizTitleEl.html(spot.title);
  quizQuestionEl.html(spot.question);
  quizFeedbackEl.html('');
  quizOptionsDiv.html('');

  spot.options.forEach((optText, idx) => {
    const labelPrefix = ['A', 'B', 'C', 'D'][idx] || '';
    const btn = createButton(`${labelPrefix}. ${optText}`);
    btn.parent(quizOptionsDiv);
    btn.style('padding', '10px 14px');
    btn.style('text-align', 'left');
    btn.style('font-size', '15px');
    btn.style('font-weight', 'bold');
    btn.style('color', '#2B193D');
    btn.style('background', '#FFF0F6');
    btn.style('border', '2px solid #FF85A1');
    btn.style('border-radius', '12px');
    btn.style('cursor', 'pointer');

    btn.mousePressed(() => {
      if (idx === spot.answerIndex) {
        quizFeedbackEl.style('color', '#E85D04');
        quizFeedbackEl.html('✓ 答對了！原本地上已蓋上實心橘圓章並同步至伺服器！');
        markStampSolved(spot.id, false);
        updateProgressUI();
        setTimeout(() => {
          quizModal.style('display', 'none');
          activeQuizSpot = null;
        }, 700);
      } else {
        quizFeedbackEl.style('color', '#D90429');
        quizFeedbackEl.html('✕ 答錯囉！再仔細算算看，請選另一個選項～');
      }
    });
  });

  quizModal.style('display', 'flex');
}

// 建立左上角打勾進度面板、多人聊天室、完成訊息與數學選擇題視窗
function createQuizAndProgressUI() {
  progressHud = createDiv('');
  progressHud.style('position', 'fixed');
  progressHud.style('top', '16px');
  progressHud.style('left', '16px');
  progressHud.style('z-index', '50');
  progressHud.style('background', 'rgba(255, 250, 252, 0.94)');
  progressHud.style('border', '3px solid #FF6D00');
  progressHud.style('border-radius', '16px');
  progressHud.style('padding', '10px 16px');
  progressHud.style('box-shadow', '0 8px 20px rgba(0, 0, 0, 0.14)');
  progressHud.style('font-family', '"Microsoft JhengHei", "PingFang TC", sans-serif');

  progressMarksDiv = createDiv('');
  progressMarksDiv.parent(progressHud);
  progressMarksDiv.style('letter-spacing', '4px');
  progressMarksDiv.style('margin-bottom', '2px');

  progressTextDiv = createDiv('');
  progressTextDiv.parent(progressHud);
  progressTextDiv.style('font-size', '14px');
  progressTextDiv.style('font-weight', 'bold');
  progressTextDiv.style('color', '#3A0CA3');

  mpStatusDiv = createDiv('伺服器：等待連線...');
  mpStatusDiv.parent(progressHud);
  mpStatusDiv.style('margin-top', '4px');
  mpStatusDiv.style('font-size', '12px');
  mpStatusDiv.style('font-weight', 'bold');
  mpStatusDiv.style('color', '#FF006E');

  chatBoxDiv = createDiv('');
  chatBoxDiv.style('position', 'fixed');
  chatBoxDiv.style('bottom', '16px');
  chatBoxDiv.style('left', '16px');
  chatBoxDiv.style('width', '290px');
  chatBoxDiv.style('max-width', 'calc(100vw - 32px)');
  chatBoxDiv.style('z-index', '50');
  chatBoxDiv.style('background', 'rgba(255, 250, 252, 0.94)');
  chatBoxDiv.style('border', '2px solid #FF4D8D');
  chatBoxDiv.style('border-radius', '16px');
  chatBoxDiv.style('padding', '10px 12px');
  chatBoxDiv.style('box-shadow', '0 8px 20px rgba(0, 0, 0, 0.14)');
  chatBoxDiv.style('font-family', '"Microsoft JhengHei", "PingFang TC", sans-serif');

  const chatTitle = createDiv('💬 全班聊天室');
  chatTitle.parent(chatBoxDiv);
  chatTitle.style('font-size', '13px');
  chatTitle.style('font-weight', 'bold');
  chatTitle.style('color', '#3A0CA3');
  chatTitle.style('margin-bottom', '6px');

  chatHistoryDiv = createDiv('');
  chatHistoryDiv.parent(chatBoxDiv);
  chatHistoryDiv.style('height', '92px');
  chatHistoryDiv.style('overflow-y', 'auto');
  chatHistoryDiv.style('font-size', '13px');
  chatHistoryDiv.style('margin-bottom', '8px');
  chatHistoryDiv.style('padding-right', '4px');

  const inputRow = createDiv('');
  inputRow.parent(chatBoxDiv);
  inputRow.style('display', 'flex');
  inputRow.style('gap', '6px');

  chatInputEl = createInput('');
  chatInputEl.parent(inputRow);
  chatInputEl.attribute('placeholder', '輸入訊息與同學聊天...');
  chatInputEl.style('flex', '1');
  chatInputEl.style('padding', '6px 8px');
  chatInputEl.style('border', '1.5px solid #FF85A1');
  chatInputEl.style('border-radius', '8px');
  chatInputEl.style('font-size', '13px');

  const sendBtn = createButton('送出');
  sendBtn.parent(inputRow);
  sendBtn.style('padding', '6px 10px');
  sendBtn.style('background', '#FF006E');
  sendBtn.style('color', '#FFFFFF');
  sendBtn.style('border', 'none');
  sendBtn.style('border-radius', '8px');
  sendBtn.style('font-size', '13px');
  sendBtn.style('font-weight', 'bold');
  sendBtn.style('cursor', 'pointer');

  const triggerSendChat = () => {
    const msgText = chatInputEl.value();
    if (!msgText || !msgText.trim()) return;
    if (sendMPChat(msgText)) {
      appendChatMessage(playerState.nickname || '我', msgText.trim());
      chatInputEl.value('');
    }
  };

  sendBtn.mousePressed(triggerSendChat);
  chatInputEl.elt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      triggerSendChat();
    }
  });

  completeBannerDiv = createDiv('🎉 恭喜全部答對！5 個集章點已全數收集完成！ 🎉');
  completeBannerDiv.style('position', 'fixed');
  completeBannerDiv.style('top', '16px');
  completeBannerDiv.style('left', '50%');
  completeBannerDiv.style('transform', 'translateX(-50%)');
  completeBannerDiv.style('z-index', '60');
  completeBannerDiv.style('display', 'none');
  completeBannerDiv.style('background', 'linear-gradient(90deg, #FF6D00, #FF006E)');
  completeBannerDiv.style('color', '#FFFFFF');
  completeBannerDiv.style('padding', '12px 24px');
  completeBannerDiv.style('border-radius', '999px');
  completeBannerDiv.style('font-size', '17px');
  completeBannerDiv.style('font-weight', 'bold');
  completeBannerDiv.style('box-shadow', '0 10px 24px rgba(255, 109, 0, 0.4)');
  completeBannerDiv.style('font-family', '"Microsoft JhengHei", "PingFang TC", sans-serif');

  updateProgressUI();

  quizModal = createDiv('');
  quizModal.style('position', 'fixed');
  quizModal.style('inset', '0');
  quizModal.style('background', 'rgba(25, 12, 52, 0.45)');
  quizModal.style('display', 'none');
  quizModal.style('align-items', 'center');
  quizModal.style('justify-content', 'center');
  quizModal.style('z-index', '95');
  quizModal.style('font-family', '"Microsoft JhengHei", "PingFang TC", sans-serif');

  const qCard = createDiv('');
  qCard.parent(quizModal);
  qCard.style('width', '390px');
  qCard.style('max-width', '92vw');
  qCard.style('background', '#FFFFFF');
  qCard.style('border', '4px solid #FF6D00');
  qCard.style('border-radius', '22px');
  qCard.style('padding', '20px 22px');
  qCard.style('box-shadow', '0 14px 32px rgba(0, 0, 0, 0.25)');

  const headerRow = createDiv('');
  headerRow.parent(qCard);
  headerRow.style('display', 'flex');
  headerRow.style('justify-content', 'space-between');
  headerRow.style('align-items', 'center');
  headerRow.style('margin-bottom', '10px');

  quizTitleEl = createElement('h3', '');
  quizTitleEl.parent(headerRow);
  quizTitleEl.style('margin', '0');
  quizTitleEl.style('font-size', '17px');
  quizTitleEl.style('color', '#FF6D00');

  const closeBtn = createButton('✕');
  closeBtn.parent(headerRow);
  closeBtn.style('background', 'transparent');
  closeBtn.style('border', 'none');
  closeBtn.style('font-size', '18px');
  closeBtn.style('font-weight', 'bold');
  closeBtn.style('color', '#666666');
  closeBtn.style('cursor', 'pointer');
  closeBtn.mousePressed(() => {
    quizModal.style('display', 'none');
    activeQuizSpot = null;
  });

  quizQuestionEl = createElement('p', '');
  quizQuestionEl.parent(qCard);
  quizQuestionEl.style('margin', '0 0 14px 0');
  quizQuestionEl.style('font-size', '16px');
  quizQuestionEl.style('font-weight', 'bold');
  quizQuestionEl.style('color', '#2B193D');
  quizQuestionEl.style('line-height', '1.5');

  quizOptionsDiv = createDiv('');
  quizOptionsDiv.parent(qCard);
  quizOptionsDiv.style('display', 'flex');
  quizOptionsDiv.style('flex-direction', 'column');
  quizOptionsDiv.style('gap', '8px');

  quizFeedbackEl = createDiv('');
  quizFeedbackEl.parent(qCard);
  quizFeedbackEl.style('margin-top', '12px');
  quizFeedbackEl.style('min-height', '24px');
  quizFeedbackEl.style('font-size', '15px');
  quizFeedbackEl.style('font-weight', 'bold');

  onOpenStampQuizCallback = (spot) => {
    openStampQuizModal(spot);
  };

  onStampAnsweredCallback = () => {
    updateProgressUI();
  };

  onMultiplayerChatCallback = (sender, msgText) => {
    appendChatMessage(sender, msgText);
  };

  onMultiplayerStatusCallback = (statusText) => {
    if (mpStatusDiv) {
      mpStatusDiv.html(`伺服器：${statusText}`);
    }
  };
}

// 建立遊戲開始時的玩家自訂設定面板
function createPlayerSetupUI() {
  setupOverlay = createDiv('');
  setupOverlay.style('position', 'fixed');
  setupOverlay.style('inset', '0');
  setupOverlay.style('background', 'rgba(30, 16, 62, 0.45)');
  setupOverlay.style('backdrop-filter', 'blur(4px)');
  setupOverlay.style('display', 'flex');
  setupOverlay.style('align-items', 'center');
  setupOverlay.style('justify-content', 'center');
  setupOverlay.style('z-index', '100');
  setupOverlay.style('font-family', '"Microsoft JhengHei", "PingFang TC", sans-serif');

  const card = createDiv('');
  card.parent(setupOverlay);
  card.style('width', '360px');
  card.style('max-width', '92vw');
  card.style('background', '#FFF8FB');
  card.style('border', '4px solid #FF4D8D');
  card.style('border-radius', '24px');
  card.style('padding', '22px 24px');
  card.style('box-shadow', '0 14px 36px rgba(255, 77, 141, 0.35)');
  card.style('color', '#3A0CA3');

  const title = createElement('h2', '🎀 三麗鷗夢幻玩家設定');
  title.parent(card);
  title.style('margin', '0 0 14px 0');
  title.style('font-size', '20px');
  title.style('text-align', 'center');
  title.style('color', '#D90429');

  const nickRow = createDiv('');
  nickRow.parent(card);
  nickRow.style('margin-bottom', '12px');
  const nickLabel = createElement('label', '暱稱：');
  nickLabel.parent(nickRow);
  nickLabel.style('font-weight', 'bold');
  nickLabel.style('display', 'block');
  nickLabel.style('margin-bottom', '4px');
  const nickInput = createInput('美樂蒂小熊');
  nickInput.parent(nickRow);
  nickInput.attribute('maxlength', '12');
  nickInput.style('width', '100%');
  nickInput.style('box-sizing', 'border-box');
  nickInput.style('padding', '8px 12px');
  nickInput.style('border', '2px solid #FF85A1');
  nickInput.style('border-radius', '12px');
  nickInput.style('font-size', '15px');

  const colorRow = createDiv('');
  colorRow.parent(card);
  colorRow.style('display', 'flex');
  colorRow.style('justify-content', 'space-between');
  colorRow.style('gap', '12px');
  colorRow.style('margin-bottom', '14px');

  const shirtBox = createDiv('');
  shirtBox.parent(colorRow);
  shirtBox.style('flex', '1');
  const shirtLabel = createElement('label', '上衣顏色：');
  shirtLabel.parent(shirtBox);
  shirtLabel.style('font-weight', 'bold');
  shirtLabel.style('font-size', '14px');
  const shirtPicker = createColorPicker('#FF4D8D');
  shirtPicker.parent(shirtBox);
  shirtPicker.style('width', '100%');
  shirtPicker.style('height', '36px');
  shirtPicker.style('border', 'none');
  shirtPicker.style('cursor', 'pointer');
  shirtPicker.style('margin-top', '4px');

  const hairBox = createDiv('');
  hairBox.parent(colorRow);
  hairBox.style('flex', '1');
  const hairLabel = createElement('label', '頭髮顏色：');
  hairLabel.parent(hairBox);
  hairLabel.style('font-weight', 'bold');
  hairLabel.style('font-size', '14px');
  const hairPicker = createColorPicker('#7F4F24');
  hairPicker.parent(hairBox);
  hairPicker.style('width', '100%');
  hairPicker.style('height', '36px');
  hairPicker.style('border', 'none');
  hairPicker.style('cursor', 'pointer');
  hairPicker.style('margin-top', '4px');

  const optionRow = createDiv('');
  optionRow.parent(card);
  optionRow.style('display', 'flex');
  optionRow.style('flex-direction', 'column');
  optionRow.style('gap', '8px');
  optionRow.style('margin-bottom', '18px');

  const hatCheck = createCheckbox(' 🎩 戴上可愛帽子', true);
  hatCheck.parent(optionRow);
  hatCheck.style('font-weight', 'bold');

  const bagCheck = createCheckbox(' 🎒 背上夢幻背包', true);
  bagCheck.parent(optionRow);
  bagCheck.style('font-weight', 'bold');

  const petCheck = createCheckbox(' 🐾 帶著跟隨寵物', true);
  petCheck.parent(optionRow);
  petCheck.style('font-weight', 'bold');

  const startBtn = createButton('✨ 開始進入夢幻世界 ✨');
  startBtn.parent(card);
  startBtn.style('width', '100%');
  startBtn.style('padding', '11px');
  startBtn.style('font-size', '16px');
  startBtn.style('font-weight', 'bold');
  startBtn.style('color', '#FFFFFF');
  startBtn.style('background', 'linear-gradient(90deg, #FF006E, #9D4EDD)');
  startBtn.style('border', 'none');
  startBtn.style('border-radius', '14px');
  startBtn.style('cursor', 'pointer');
  startBtn.style('box-shadow', '0 6px 16px rgba(157, 78, 221, 0.35)');

  startBtn.mousePressed(() => {
    spawnOrUpdatePlayer(scene, {
      nickname: nickInput.value(),
      shirtColor: shirtPicker.value(),
      hairColor: hairPicker.value(),
      hasHat: hatCheck.checked(),
      hasBackpack: bagCheck.checked(),
      hasPet: petCheck.checked()
    });
    setupOverlay.hide();
  });
}

// p5.js 初始化函式
function setup() {
  noCanvas();

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, windowWidth / windowHeight, 0.1, 1000);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(windowWidth, windowHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  document.body.appendChild(renderer.domElement);

  buildScene(scene);
  createQuizAndProgressUI();
  createPlayerSetupUI();
  updateCameraPosition();

  lastTime = millis();
}

// 根據球座標角度與 viewSize 更新攝影機位置與朝向
function updateCameraPosition() {
  const camX = viewSize * Math.cos(camAngleX) * Math.sin(camAngleY);
  const camY = viewSize * Math.sin(camAngleX);
  const camZ = viewSize * Math.cos(camAngleX) * Math.cos(camAngleY);

  camera.position.set(camX, camY, camZ);
  camera.lookAt(0, 1.4, 0);
}

// p5.js 每幀繪圖迴圈
function draw() {
  const now = millis();
  const deltaTime = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
  lastTime = now;

  try {
    updateScene(deltaTime);
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  } catch (err) {
    console.error('渲染或更新迴圈發生錯誤:', err);
  }
}

// 滑鼠游標上下移動時，讓攝影機視角由 50 度調整到 20 度
function mouseMoved() {
  if (!camera) return;
  const targetFov = map(mouseY, 0, windowHeight, 50, 20, true);
  camera.fov = targetFov;
  camera.updateProjectionMatrix();
}

// 滑鼠按下事件
function mousePressed(event) {
  if (setupOverlay && setupOverlay.elt.style.display !== 'none') {
    return;
  }
  if (quizModal && quizModal.elt.style.display !== 'none') {
    return;
  }
  if (event && isClickOnUI(event.target)) {
    return;
  }

  if (mouseButton === LEFT) {
    isDragging = true;
    dragMoved = false;
    pressMouseX = mouseX;
    pressMouseY = mouseY;
    prevMouseX = mouseX;
    prevMouseY = mouseY;
  }
}

// 滑鼠拖曳事件：按住左鍵移動可旋轉攝影機角度
function mouseDragged() {
  if (isDragging) {
    const deltaX = mouseX - prevMouseX;
    const deltaY = mouseY - prevMouseY;

    const totalDist = dist(mouseX, mouseY, pressMouseX, pressMouseY);
    if (totalDist > 5) {
      dragMoved = true;
    }

    camAngleY -= deltaX * 0.008;
    camAngleX = constrain(camAngleX + deltaY * 0.008, radians(10), radians(85));

    updateCameraPosition();

    prevMouseX = mouseX;
    prevMouseY = mouseY;
  }
}

// 滑鼠放開事件：若為單純按下並放開（未拖曳旋轉），則讓玩家移動到滑鼠按下的位置
function mouseReleased(event) {
  if (event && isClickOnUI(event.target)) {
    isDragging = false;
    dragMoved = false;
    return;
  }

  if (isDragging && mouseButton === LEFT && !dragMoved && camera) {
    const ndcX = (mouseX / windowWidth) * 2 - 1;
    const ndcY = -(mouseY / windowHeight) * 2 + 1;
    setPlayerMoveTargetFromRay(ndcX, ndcY, camera);
  }
  isDragging = false;
  dragMoved = false;
}

// 滑鼠滾輪事件：改變 viewSize 進行畫面縮放
function mouseWheel(event) {
  if (event && isClickOnUI(event.target)) {
    return;
  }
  viewSize += event.delta * 0.025;
  viewSize = constrain(viewSize, 12, 95);
  updateCameraPosition();
  return false;
}

// 視窗大小改變事件
function windowResized() {
  if (!camera || !renderer) return;
  camera.aspect = windowWidth / windowHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(windowWidth, windowHeight);
}