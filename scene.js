// 全班共用多人連線伺服器網址（維持不變）
const SERVER_URL = 'https://cfchen58.synology.me:3443';

// 宣告全域變數儲存所有地面移動角色（走路路人與騎腳踏車騎士）
let movingEntities = [];
// 宣告全域變數儲存天空動態物件（漂浮雲朵與盤旋飛機）
let skyEntities = [];
// 宣告全域變數儲存遊樂設施動態物件（摩天輪、旋轉木馬、咖啡杯）
let rides = [];
// 宣告全域變數儲存所有靜態障礙物碰撞體（城堡/房屋、樹、長椅、路燈、遊樂設施）
let obstacleColliders = [];
// 宣告全域變數儲存可讓滑鼠射線點擊偵測的 walkable 地面與橋樑網格
let walkableMeshes = [];
// 宣告全域變數儲存 5 個集章點資料與可點擊網格
let stampSpots = [];
let stampHitMeshes = [];
// 宣告回呼函式參考：當觸發集章點、作答或收到多人聊天／訊息時通知 sketch.js 更新 UI
let onOpenStampQuizCallback = null;
let onStampAnsweredCallback = null;
let onMultiplayerChatCallback = null;
let onMultiplayerStatusCallback = null;

// 宣告全域變數儲存 Three.js scene 參考與多人連線狀態
let activeScene = null;
let remotePlayers = {};
let myPlayerId = null;
let myPlayerConfig = {
  nickname: '三麗鷗旅人',
  shirtColor: '#FF4D8D',
  hairColor: '#6F4518',
  hasHat: true,
  hasBackpack: true,
  hasPet: true
};
let mpConnected = false;
let lastMoveSendTime = 0;

// 宣告全域變數儲存玩家狀態與相關 3D 物件
let playerState = {
  active: false,         // 是否已開始遊戲並生成玩家
  nickname: '玩家',      // 玩家暱稱
  mesh: null,            // 玩家整體 3D 群組
  leftLeg: null,         // 玩家左腿網格
  rightLeg: null,        // 玩家右腿網格
  petMesh: null,         // 跟隨玩家的寵物 3D 群組
  hasPet: false,         // 是否帶著寵物
  walkPhase: 0,          // 步行擺腿相位
  targetPos: null,       // 滑鼠點擊的目標位置（THREE.Vector3）
  pendingStampId: null,  // 玩家正走過去準備觸發的集章點 ID
  markerMesh: null,      // 顯示滑鼠點擊目標點的地面光圈指示器
  labelSprite: null,     // 玩家頭頂暱稱文字 Sprite
  speed: 4.8             // 玩家移動速度（單位/秒）
};

// 建立平台側面黃黑斜條紋紋理貼圖的函式
function createHazardStripeTexture() {
  // 建立離屏 2D 畫布元素
  const canvas = document.createElement('canvas');
  // 設定畫布寬度為 128 像素
  canvas.width = 128;
  // 設定畫布高度為 128 像素
  canvas.height = 128;
  // 取得 2D 繪圖上下文
  const ctx = canvas.getContext('2d');

  // 填滿亮黃色底色
  ctx.fillStyle = '#FFD700';
  // 繪製整個底色矩形
  ctx.fillRect(0, 0, 128, 128);

  // 設定斜條紋顏色為深黑色
  ctx.fillStyle = '#1E1E1E';
  // 迴圈繪製 45 度斜向黑條紋
  for (let i = -128; i < 256; i += 32) {
    // 開始新路徑
    ctx.beginPath();
    // 移動到條紋左上點
    ctx.moveTo(i, 0);
    // 連線到條紋右上點
    ctx.lineTo(i + 16, 0);
    // 連線到條紋右下點
    ctx.lineTo(i + 16 + 128, 128);
    // 連線到條紋左下點
    ctx.lineTo(i + 128, 128);
    // 封閉路徑
    ctx.closePath();
    // 填滿黑色
    ctx.fill();
  }

  // 建立 Three.js 紋理物件
  const texture = new THREE.CanvasTexture(canvas);
  // 設定水平重複包覆
  texture.wrapS = THREE.RepeatWrapping;
  // 設定垂直重複包覆
  texture.wrapT = THREE.RepeatWrapping;
  // 設定重複次數
  texture.repeat.set(4, 1);
  // 回傳紋理
  return texture;
}

// 建立高彩度夢幻地磚紋理函式（避免與白色/淺色角色混淆，提升色彩豐富度）
function createRichDreamTileTexture(baseHex, gridHex, accentHex) {
  // 建立離屏畫布
  const canvas = document.createElement('canvas');
  // 設定寬度 256 像素
  canvas.width = 256;
  // 設定高度 256 像素
  canvas.height = 256;
  // 取得 2D 繪圖上下文
  const ctx = canvas.getContext('2d');

  // 填滿鮮明飽和底色讓角色輪廓更清楚
  ctx.fillStyle = baseHex;
  // 繪製底色矩形
  ctx.fillRect(0, 0, 256, 256);

  // 繪製格紋與金色/亮色邊框線
  ctx.strokeStyle = gridHex;
  // 設定線條寬度
  ctx.lineWidth = 8;
  // 繪製外框
  ctx.strokeRect(10, 10, 236, 236);

  // 繪製十字分隔線形成華麗瓷磚格紋
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 10);
  ctx.lineTo(128, 246);
  ctx.moveTo(10, 128);
  ctx.lineTo(246, 128);
  ctx.stroke();

  // 繪製彩色星光圓點裝飾
  ctx.fillStyle = accentHex;
  [[64, 64], [192, 64], [64, 192], [192, 192], [128, 128]].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  });

  // 轉換為 Three.js 紋理
  const tex = new THREE.CanvasTexture(canvas);
  // 設定水平重複
  tex.wrapS = THREE.RepeatWrapping;
  // 設定垂直重複
  tex.wrapT = THREE.RepeatWrapping;
  // 設定重複 3x3 次
  tex.repeat.set(3, 3);
  // 回傳紋理
  return tex;
}

// 建立玩家頭頂暱稱文字 Sprite 的函式
function createNicknameSprite(nameText) {
  // 建立離屏畫布繪製暱稱標籤
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  // 繪製圓角粉嫩膠囊背景
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = '#FF4D8D';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(14, 16, 292, 64, 32);
  ctx.fill();
  ctx.stroke();

  // 繪製暱稱文字
  ctx.fillStyle = '#3A0CA3';
  ctx.font = 'bold 34px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nameText || '玩家', 160, 49);

  // 轉換為 Three.js Sprite
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.2, 0.66, 1);
  sprite.renderOrder = 999;
  return sprite;
}

// 建立可共用的可愛角色 3D 群組（本地玩家與遠端線上玩家皆可使用）
function createCustomAvatarGroup(config, isRemote = false) {
  const avatarGroup = new THREE.Group();
  const shirtColor = new THREE.Color(config.shirtColor || (isRemote ? '#00BBF9' : '#FF4D8D'));
  const hairColor = new THREE.Color(config.hairColor || '#6F4518');

  // 1. 1 : 1.5 超大頭可愛圓頭
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 20, 20),
    new THREE.MeshStandardMaterial({ color: 0xfff8f5, roughness: 0.42 })
  );
  head.position.set(0, 0.42, 0);
  head.castShadow = true;
  avatarGroup.add(head);

  // 2. 頭髮造型（頭頂髮冠與側髮）
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.5 });
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.475, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hairCap.position.set(0, 0.44, -0.02);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  avatarGroup.add(hairCap);

  [-0.36, 0.36].forEach((hx) => {
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), hairMat);
    sideHair.position.set(hx, 0.34, 0.02);
    sideHair.castShadow = true;
    avatarGroup.add(sideHair);
  });

  // 3. 可愛雙眼
  [-0.15, 0.15].forEach((ex) => {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 })
    );
    eye.position.set(ex, 0.4, 0.42);
    avatarGroup.add(eye);
  });

  // 4. 帽子配件
  if (config.hasHat) {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.35 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.08, 20), hatMat);
    brim.position.set(0, 0.78, 0.02);
    brim.castShadow = true;
    avatarGroup.add(brim);

    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), hatMat);
    crown.position.set(0, 0.92, 0);
    crown.castShadow = true;
    avatarGroup.add(crown);

    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xff0055, roughness: 0.35 })
    );
    pom.position.set(0, 1.28, 0);
    avatarGroup.add(pom);
  }

  // 5. 短小身體軀幹
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.32, 14),
    new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.55 })
  );
  body.position.set(0, -0.18, 0);
  body.castShadow = true;
  avatarGroup.add(body);

  // 6. 背包配件
  if (config.hasBackpack) {
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x3a86ff, roughness: 0.45 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.2), bagMat);
    bag.position.set(0, -0.16, -0.24);
    bag.castShadow = true;
    avatarGroup.add(bag);

    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.4 })
    );
    pocket.position.set(0, -0.22, -0.35);
    avatarGroup.add(pocket);
  }

  // 7. 左右短腿
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.6 });
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.24, 10), legMat);
  leftLeg.position.set(-0.09, -0.44, 0);
  leftLeg.castShadow = true;
  avatarGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.24, 10), legMat);
  rightLeg.position.set(0.09, -0.44, 0);
  rightLeg.castShadow = true;
  avatarGroup.add(rightLeg);

  // 8. 頭頂暱稱標籤
  const labelSprite = createNicknameSprite(config.nickname || (isRemote ? '線上夥伴' : '玩家'));
  labelSprite.position.set(0, 1.38, 0);
  avatarGroup.add(labelSprite);

  return { group: avatarGroup, leftLeg: leftLeg, rightLeg: rightLeg, labelSprite: labelSprite };
}

// 建立或更新遠端線上玩家的 3D 物件
function upsertRemotePlayerMesh(playerInfo) {
  if (!activeScene || !playerInfo || !playerInfo.id) {
    return;
  }
  if (myPlayerId && playerInfo.id === myPlayerId) {
    return;
  }

  let entry = remotePlayers[playerInfo.id];
  if (!entry) {
    const cfg = playerInfo.config || {
      nickname: playerInfo.nickname || playerInfo.name || `玩家_${String(playerInfo.id).slice(0, 4)}`,
      shirtColor: playerInfo.shirtColor || '#00BBF9',
      hairColor: playerInfo.hairColor || '#4A148C',
      hasHat: playerInfo.hasHat !== undefined ? playerInfo.hasHat : true,
      hasBackpack: playerInfo.hasBackpack !== undefined ? playerInfo.hasBackpack : false
    };
    const avatar = createCustomAvatarGroup(cfg, true);
    const startX = typeof playerInfo.x === 'number' ? playerInfo.x : 0;
    const startY = typeof playerInfo.y === 'number' ? playerInfo.y : 1.16;
    const startZ = typeof playerInfo.z === 'number' ? playerInfo.z : 2.2;
    avatar.group.position.set(startX, startY, startZ);
    if (typeof playerInfo.rotY === 'number') {
      avatar.group.rotation.y = playerInfo.rotY;
    }
    activeScene.add(avatar.group);

    entry = {
      id: playerInfo.id,
      nickname: cfg.nickname,
      group: avatar.group,
      leftLeg: avatar.leftLeg,
      rightLeg: avatar.rightLeg,
      targetX: startX,
      targetY: startY,
      targetZ: startZ,
      targetRotY: typeof playerInfo.rotY === 'number' ? playerInfo.rotY : 0,
      walkPhase: 0,
      solvedCount: typeof playerInfo.solvedCount === 'number' ? playerInfo.solvedCount : 0
    };
    remotePlayers[playerInfo.id] = entry;
  } else {
    if (typeof playerInfo.x === 'number') entry.targetX = playerInfo.x;
    if (typeof playerInfo.y === 'number') entry.targetY = playerInfo.y;
    if (typeof playerInfo.z === 'number') entry.targetZ = playerInfo.z;
    if (typeof playerInfo.rotY === 'number') entry.targetRotY = playerInfo.rotY;
    if (typeof playerInfo.solvedCount === 'number') entry.solvedCount = playerInfo.solvedCount;

    const nextNick =
      (playerInfo.config && playerInfo.config.nickname) ||
      playerInfo.nickname ||
      playerInfo.name;
    if (nextNick && nextNick !== entry.nickname) {
      entry.nickname = nextNick;
      const oldSprite = entry.group.children.find((c) => c.isSprite);
      if (oldSprite) entry.group.remove(oldSprite);
      const newLabel = createNicknameSprite(nextNick);
      newLabel.position.set(0, 1.38, 0);
      entry.group.add(newLabel);
    }
  }
}

// 移除已離開的遠端玩家
function removeRemotePlayerMesh(playerId) {
  const entry = remotePlayers[playerId];
  if (!entry) {
    return;
  }
  if (activeScene && entry.group) {
    activeScene.remove(entry.group);
  }
  delete remotePlayers[playerId];
}

// 同步本地玩家位置給伺服器（搭配節流避免每幀過度發送）
function emitPlayerMove(force = false) {
  if (!playerState.active || !playerState.mesh) {
    return;
  }
  if (typeof MP === 'undefined' || typeof MP.move !== 'function') {
    return;
  }
  const now = performance.now();
  if (!force && now - lastMoveSendTime < 100) {
    return;
  }
  lastMoveSendTime = now;

  try {
    MP.move({
      x: Number(playerState.mesh.position.x.toFixed(3)),
      y: Number(playerState.mesh.position.y.toFixed(3)),
      z: Number(playerState.mesh.position.z.toFixed(3)),
      rotY: Number(playerState.mesh.rotation.y.toFixed(3)),
      nickname: playerState.nickname
    });
  } catch (err) {
    console.warn('MP.move 呼叫失敗:', err);
  }
}

// 同步集章進度至伺服器
function emitPlayerProgress() {
  if (typeof MP === 'undefined' || typeof MP.progress !== 'function') {
    return;
  }
  try {
    const solvedIds = stampSpots.filter((s) => s.solved).map((s) => s.id);
    MP.progress({
      solvedIds: solvedIds,
      solvedCount: solvedIds.length,
      totalCount: stampSpots.length,
      nickname: playerState.nickname
    });
  } catch (err) {
    console.warn('MP.progress 呼叫失敗:', err);
  }
}

// 發送聊天訊息至全班共用伺服器
function sendMPChat(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return false;
  }
  if (typeof MP !== 'undefined' && typeof MP.chat === 'function') {
    try {
      MP.chat({
        text: trimmed,
        sender: playerState.nickname || myPlayerConfig.nickname || '玩家'
      });
      return true;
    } catch (err) {
      console.warn('MP.chat 呼叫失敗:', err);
      return false;
    }
  }
  return false;
}

// 發送自訂事件訊息至伺服器（例如集章解鎖廣播等）
function sendMPCustomMessage(payload) {
  if (typeof MP !== 'undefined' && typeof MP.send === 'function') {
    try {
      MP.send(payload);
    } catch (err) {
      console.warn('MP.send 呼叫失敗:', err);
    }
  }
}

// 初始化連線到全班共用伺服器（使用 mp.js 提供的 MP API）
function initMultiplayerConnection(customConfig = null) {
  if (customConfig) {
    myPlayerConfig = { ...myPlayerConfig, ...customConfig };
  }

  if (typeof MP === 'undefined' || typeof MP.connect !== 'function') {
    if (typeof onMultiplayerStatusCallback === 'function') {
      onMultiplayerStatusCallback('未偵測到 mp.js（請確認網路與 index.html 匯入）');
    }
    return;
  }

  if (!mpConnected) {
    try {
      MP.connect(SERVER_URL, {
        nickname: myPlayerConfig.nickname,
        config: myPlayerConfig
      });
      mpConnected = true;

      if (typeof onMultiplayerStatusCallback === 'function') {
        onMultiplayerStatusCallback('已連線至全班伺服器');
      }

      if (typeof MP.on === 'function') {
        MP.on('players', (playersPayload) => {
          if (!playersPayload) {
            return;
          }

          let list = [];
          if (Array.isArray(playersPayload)) {
            list = playersPayload;
          } else if (typeof playersPayload === 'object') {
            if (playersPayload.selfId && !myPlayerId) {
              myPlayerId = playersPayload.selfId;
            }
            if (playersPayload.players && typeof playersPayload.players === 'object') {
              list = Array.isArray(playersPayload.players)
                ? playersPayload.players
                : Object.entries(playersPayload.players).map(([id, val]) => ({ id, ...val }));
            } else {
              list = Object.entries(playersPayload).map(([id, val]) =>
                val && typeof val === 'object' ? { id, ...val } : { id, value: val }
              );
            }
          }

          const seenIds = new Set();
          for (const item of list) {
            if (!item || !item.id) continue;
            if (
              !myPlayerId &&
              playerState.active &&
              playerState.mesh &&
              item.nickname === playerState.nickname &&
              Math.abs((item.x ?? 0) - playerState.mesh.position.x) < 0.05 &&
              Math.abs((item.z ?? 0) - playerState.mesh.position.z) < 0.05
            ) {
              myPlayerId = item.id;
            }
            if (item.id === myPlayerId) continue;
            seenIds.add(item.id);
            upsertRemotePlayerMesh(item);
          }

          for (const existingId of Object.keys(remotePlayers)) {
            if (!seenIds.has(existingId)) {
              removeRemotePlayerMesh(existingId);
            }
          }

          if (typeof onMultiplayerStatusCallback === 'function') {
            const onlineCount = Object.keys(remotePlayers).length + (playerState.active ? 1 : 0);
            onMultiplayerStatusCallback(`線上人數：${onlineCount} 人`);
          }
        });

        MP.on('chat', (chatPayload) => {
          if (typeof onMultiplayerChatCallback === 'function' && chatPayload) {
            if (typeof chatPayload === 'string') {
              onMultiplayerChatCallback('玩家', chatPayload);
            } else {
              const sender = chatPayload.sender || chatPayload.nickname || chatPayload.from || '玩家';
              const msgText = chatPayload.text || chatPayload.message || '';
              if (msgText) {
                onMultiplayerChatCallback(sender, msgText);
              }
            }
          }
        });
      }

      if (typeof MP.onMessage === 'function') {
        MP.onMessage((msg) => {
          if (!msg) return;
          if (typeof msg === 'string') {
            if (typeof onMultiplayerChatCallback === 'function') {
              onMultiplayerChatCallback('伺服器', msg);
            }
            return;
          }
          if (msg.type === 'stamp_solved' && typeof msg.stampId === 'number') {
            const spot = stampSpots.find((s) => s.id === msg.stampId);
            if (spot && !spot.solved) {
              spot.solved = true;
              if (spot.hollowRing) spot.hollowRing.visible = false;
              if (spot.solidOrangeCircle) spot.solidOrangeCircle.visible = true;
              if (typeof onStampAnsweredCallback === 'function') {
                onStampAnsweredCallback(spot, true, true);
              }
            }
          } else if (msg.type === 'chat' && msg.text) {
            if (typeof onMultiplayerChatCallback === 'function') {
              onMultiplayerChatCallback(msg.sender || '玩家', msg.text);
            }
          } else if (msg.text && typeof onMultiplayerChatCallback === 'function') {
            onMultiplayerChatCallback(msg.sender || msg.nickname || '玩家', msg.text);
          }
        });
      }
    } catch (err) {
      console.warn('MP.connect 連線失敗:', err);
      if (typeof onMultiplayerStatusCallback === 'function') {
        onMultiplayerStatusCallback('連線發生錯誤，仍可單機體驗');
      }
    }
  }

  emitPlayerMove(true);
}

// 建立「空心偏扁圓圈」與「實心橘圓圖」集章點 3D 群組的函式
function createStampSpot3D(scene, spotData) {
  // 建立集章點群組並放在平台頂面（Y = 0.62）
  const group = new THREE.Group();
  group.position.set(spotData.x, 0.62, spotData.z);

  // 1. 原本狀態：空心偏扁圓圈（使用環形幾何體水平壓扁為偏扁橢圓形空心圈）
  const hollowGeo = new THREE.RingGeometry(0.56, 0.76, 32);
  const hollowMat = new THREE.MeshBasicMaterial({
    color: 0xff7b00,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92
  });
  const hollowRing = new THREE.Mesh(hollowGeo, hollowMat);
  // 躺平於地面並沿 X 軸壓扁形成「偏扁圓形」
  hollowRing.rotation.x = -Math.PI / 2;
  hollowRing.scale.set(1.25, 0.72, 1);
  group.add(hollowRing);

  // 2. 答對後狀態：實心橘圓圖（在原本地面上顯示醒目的實心橘色偏扁圓圖）
  const solidGeo = new THREE.CircleGeometry(0.74, 32);
  const solidMat = new THREE.MeshStandardMaterial({
    color: 0xff6d00,
    emissive: 0xff5400,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    side: THREE.DoubleSide
  });
  const solidOrangeCircle = new THREE.Mesh(solidGeo, solidMat);
  solidOrangeCircle.rotation.x = -Math.PI / 2;
  solidOrangeCircle.scale.set(1.25, 0.72, 1);
  solidOrangeCircle.position.y = 0.02;
  solidOrangeCircle.receiveShadow = true;
  solidOrangeCircle.visible = false; // 初始未答對時隱藏，答對後顯示實心橘圓圖
  group.add(solidOrangeCircle);

  // 3. 透明點擊感應圓盤，方便玩家直接點擊集章點前往作答
  const hitGeo = new THREE.CircleGeometry(0.95, 16);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.rotation.x = -Math.PI / 2;
  hitMesh.position.y = 0.05;
  hitMesh.userData = { stampId: spotData.id };
  group.add(hitMesh);
  stampHitMeshes.push(hitMesh);

  scene.add(group);

  // 儲存 3D 元件參考
  spotData.group = group;
  spotData.hollowRing = hollowRing;
  spotData.solidOrangeCircle = solidOrangeCircle;
  spotData.solved = false;
}

// 當某個集章點答對時，在原本地面上顯示實心橘圓圖並同步多人進度
function markStampSolved(stampId, fromRemote = false) {
  const spot = stampSpots.find((s) => s.id === stampId);
  if (!spot) {
    return;
  }
  spot.solved = true;
  if (spot.hollowRing) {
    spot.hollowRing.visible = false;
  }
  if (spot.solidOrangeCircle) {
    spot.solidOrangeCircle.visible = true;
  }
  if (!fromRemote) {
    emitPlayerProgress();
    sendMPCustomMessage({
      type: 'stamp_solved',
      stampId: spot.id,
      sender: playerState.nickname
    });
  }
  if (typeof onStampAnsweredCallback === 'function') {
    onStampAnsweredCallback(spot, true, fromRemote);
  }
}

// 註冊圓柱形碰撞障礙物的輔助函式
function addCircleCollider(x, z, radius) {
  obstacleColliders.push({
    shape: 'circle',
    x: x,
    z: z,
    radius: radius
  });
}

// 註冊矩形（已考慮旋轉）碰撞障礙物的輔助函式
function addBoxCollider(x, z, halfW, halfD, rotY = 0) {
  obstacleColliders.push({
    shape: 'box',
    x: x,
    z: z,
    halfW: halfW,
    halfD: halfD,
    rotY: rotY
  });
}

// 檢查某個 (x, z) 座標是否在「可走區域」（五座平台或四座橋樑上，絕不在水面上）
function isPositionWalkable(x, z, margin = 0.35) {
  const platforms = [
    { x: 0, z: 0, halfW: 5.5, halfD: 5.5 },
    { x: -14.5, z: 0, halfW: 5.5, halfD: 5.5 },
    { x: 14.5, z: 0, halfW: 5.5, halfD: 5.5 },
    { x: 0, z: 14.5, halfW: 5.5, halfD: 5.5 },
    { x: 0, z: -14.5, halfW: 5.5, halfD: 5.5 }
  ];

  for (const p of platforms) {
    if (
      Math.abs(x - p.x) <= p.halfW - margin &&
      Math.abs(z - p.z) <= p.halfD - margin
    ) {
      return true;
    }
  }

  const bridges = [
    { x: -7.25, z: 0, halfW: 2.1, halfD: 1.4 - margin },
    { x: 7.25, z: 0, halfW: 2.1, halfD: 1.4 - margin },
    { x: 0, z: 7.25, halfW: 1.4 - margin, halfD: 2.1 },
    { x: 0, z: -7.25, halfW: 1.4 - margin, halfD: 2.1 }
  ];

  for (const b of bridges) {
    if (
      Math.abs(x - b.x) <= b.halfW &&
      Math.abs(z - b.z) <= b.halfD
    ) {
      return true;
    }
  }

  return false;
}

// 檢查某個 (x, z) 座標是否會穿過「樹、人、物品、房屋」
function isPositionBlockedByObstacle(x, z, playerRadius = 0.42) {
  for (const obs of obstacleColliders) {
    if (obs.shape === 'circle') {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const minDist = obs.radius + playerRadius;
      if (dx * dx + dz * dz < minDist * minDist) {
        return true;
      }
    } else if (obs.shape === 'box') {
      const dx = x - obs.x;
      const dz = z - obs.z;
      const cosA = Math.cos(-obs.rotY);
      const sinA = Math.sin(-obs.rotY);
      const localX = dx * cosA - dz * sinA;
      const localZ = dx * sinA + dz * cosA;

      const clampedX = Math.max(-obs.halfW, Math.min(obs.halfW, localX));
      const clampedZ = Math.max(-obs.halfD, Math.min(obs.halfD, localZ));
      const distX = localX - clampedX;
      const distZ = localZ - clampedZ;
      if (distX * distX + distZ * distZ < playerRadius * playerRadius) {
        return true;
      }
    }
  }

  for (const entity of movingEntities) {
    if (!entity || !entity.mesh) continue;
    const dx = x - entity.mesh.position.x;
    const dz = z - entity.mesh.position.z;
    const personRadius = entity.isCyclist ? 0.68 : 0.52;
    const minDist = personRadius + playerRadius;
    if (dx * dx + dz * dz < minDist * minDist) {
      return true;
    }
  }

  return false;
}

// 綜合判斷某位置是否可安全站立（不走過水、不穿過樹/人/物品/房屋）
function canPlayerStandAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    return false;
  }
  if (!isPositionWalkable(x, z, 0.32)) {
    return false;
  }
  if (isPositionBlockedByObstacle(x, z, 0.42)) {
    return false;
  }
  return true;
}

// 根據玩家自訂選項建立或更新玩家角色（上衣顏色、頭髮顏色、帽子、背包、寵物、暱稱）並連線多人伺服器
function spawnOrUpdatePlayer(scene, config) {
  activeScene = scene;

  if (playerState.mesh) {
    scene.remove(playerState.mesh);
  }
  if (playerState.petMesh) {
    scene.remove(playerState.petMesh);
  }
  if (playerState.markerMesh) {
    scene.remove(playerState.markerMesh);
  }

  const cleanNickname = (config.nickname && config.nickname.trim()) || '三麗鷗旅人';
  myPlayerConfig = {
    nickname: cleanNickname,
    shirtColor: config.shirtColor || '#FF4D8D',
    hairColor: config.hairColor || '#6F4518',
    hasHat: Boolean(config.hasHat),
    hasBackpack: Boolean(config.hasBackpack),
    hasPet: Boolean(config.hasPet)
  };

  playerState.nickname = myPlayerConfig.nickname;
  playerState.hasPet = myPlayerConfig.hasPet;
  playerState.targetPos = null;
  playerState.pendingStampId = null;
  playerState.walkPhase = 0;

  const avatar = createCustomAvatarGroup(myPlayerConfig, false);
  const playerGroup = avatar.group;

  playerGroup.position.set(0, 1.16, 2.2);
  scene.add(playerGroup);

  playerState.mesh = playerGroup;
  playerState.leftLeg = avatar.leftLeg;
  playerState.rightLeg = avatar.rightLeg;
  playerState.labelSprite = avatar.labelSprite;

  if (myPlayerConfig.hasPet) {
    const petGroup = new THREE.Group();
    const petHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff0f6, roughness: 0.4 })
    );
    petHead.position.set(0, 0.24, 0);
    petHead.castShadow = true;
    petGroup.add(petHead);

    [-0.16, 0.16].forEach((ex) => {
      const ear = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xff85a1, roughness: 0.4 })
      );
      ear.position.set(ex, 0.44, 0);
      petGroup.add(ear);
    });

    [-0.08, 0.08].forEach((eyeX) => {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x111111 })
      );
      eye.position.set(eyeX, 0.24, 0.22);
      petGroup.add(eye);
    });

    petGroup.position.set(-0.9, 0.6, 2.5);
    scene.add(petGroup);
    playerState.petMesh = petGroup;
  }

  const markerGeo = new THREE.RingGeometry(0.22, 0.36, 24);
  const markerMat = new THREE.MeshBasicMaterial({
    color: 0xff006e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  const markerMesh = new THREE.Mesh(markerGeo, markerMat);
  markerMesh.rotation.x = -Math.PI / 2;
  markerMesh.position.set(0, 0.62, 0);
  markerMesh.visible = false;
  scene.add(markerMesh);
  playerState.markerMesh = markerMesh;

  playerState.active = true;

  initMultiplayerConnection(myPlayerConfig);
}

// 處理滑鼠點擊場景：若點到集章點則前往並開啟考題；若點到可走地面則移動到該位置
function setPlayerMoveTargetFromRay(ndcX, ndcY, camera) {
  if (!playerState.active || !playerState.mesh || !camera) {
    return;
  }

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

  if (stampHitMeshes.length > 0) {
    const stampHits = raycaster.intersectObjects(stampHitMeshes, false);
    if (stampHits.length > 0) {
      const clickedStampId = stampHits[0].object.userData.stampId;
      const spot = stampSpots.find((s) => s.id === clickedStampId);
      if (spot) {
        const distNow = Math.hypot(
          spot.x - playerState.mesh.position.x,
          spot.z - playerState.mesh.position.z
        );
        if (distNow < 1.8) {
          if (typeof onOpenStampQuizCallback === 'function') {
            onOpenStampQuizCallback(spot);
          }
        } else {
          playerState.targetPos = new THREE.Vector3(spot.x, 1.16, spot.z);
          playerState.pendingStampId = spot.id;
          if (playerState.markerMesh) {
            playerState.markerMesh.position.set(spot.x, 0.62, spot.z);
            playerState.markerMesh.visible = true;
          }
        }
        return;
      }
    }
  }

  if (walkableMeshes.length === 0) {
    return;
  }
  const hits = raycaster.intersectObjects(walkableMeshes, false);
  if (hits.length > 0) {
    const pt = hits[0].point;
    if (isPositionWalkable(pt.x, pt.z, 0.32) && !isPositionBlockedByObstacle(pt.x, pt.z, 0.35)) {
      playerState.targetPos = new THREE.Vector3(pt.x, 1.16, pt.z);
      playerState.pendingStampId = null;
      if (playerState.markerMesh) {
        playerState.markerMesh.position.set(pt.x, 0.62, pt.z);
        playerState.markerMesh.visible = true;
      }
    }
  }
}

// 建立完整高彩度、多遊樂設施與 5 個集章點的三麗鷗海上夢幻世界 3D 場景的函式
function buildScene(scene) {
  activeScene = scene;

  movingEntities = [];
  skyEntities = [];
  rides = [];
  obstacleColliders = [];
  walkableMeshes = [];
  stampSpots = [];
  stampHitMeshes = [];

  scene.background = new THREE.Color(0xc2ebff);
  scene.fog = new THREE.FogExp2(0xc2ebff, 0.0036);

  const ambientLight = new THREE.AmbientLight(0xfff5fa, 0.75);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xfffdf5, 0.95);
  dirLight.position.set(40, 60, 34);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 165;
  const d = 58;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const magentaLight = new THREE.PointLight(0xff4d8d, 0.65, 70);
  magentaLight.position.set(-14, 13, 0);
  scene.add(magentaLight);

  const cyanLight = new THREE.PointLight(0x00bbf9, 0.65, 70);
  cyanLight.position.set(14, 13, 0);
  scene.add(cyanLight);

  const seaGeo = new THREE.PlaneGeometry(540, 540);
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x6ec6e8,
    roughness: 0.2,
    metalness: 0.15
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.rotation.x = -Math.PI / 2;
  seaMesh.position.y = -0.6;
  seaMesh.receiveShadow = true;
  scene.add(seaMesh);

  const hazardTex = createHazardStripeTexture();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc300,
    roughness: 0.26,
    metalness: 0.68
  });

  function createStyledPlatform(x, z, width, depth, tileTex, bottomHex) {
    const height = 1.2;
    const geo = new THREE.BoxGeometry(width, height, depth);
    const topMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.58 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomHex, roughness: 0.78 });
    const sideMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55 });
    const materials = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
    const platform = new THREE.Mesh(geo, materials);
    platform.position.set(x, 0, z);
    platform.castShadow = true;
    platform.receiveShadow = true;
    scene.add(platform);
    walkableMeshes.push(platform);

    const cornerGeo = new THREE.SphereGeometry(0.28, 14, 14);
    [
      [-width / 2 + 0.4, -depth / 2 + 0.4],
      [width / 2 - 0.4, -depth / 2 + 0.4],
      [-width / 2 + 0.4, depth / 2 - 0.4],
      [width / 2 - 0.4, depth / 2 - 0.4]
    ].forEach(([cx, cz]) => {
      const orb = new THREE.Mesh(cornerGeo, goldMat);
      orb.position.set(x + cx, 0.88, z + cz);
      orb.castShadow = true;
      scene.add(orb);
      addCircleCollider(x + cx, z + cz, 0.34);
    });
  }

  const centerBerryTex = createRichDreamTileTexture('#F48FB1', '#AD1457', '#FFEE58');
  const leftVioletTex = createRichDreamTileTexture('#B388FF', '#4A148C', '#FF80AB');
  const rightOceanTex = createRichDreamTileTexture('#4FC3F7', '#01579B', '#FFE082');
  const frontCoralTex = createRichDreamTileTexture('#FF8A65', '#BF360C', '#FFF59D');
  const backEmeraldTex = createRichDreamTileTexture('#4DB6AC', '#004D40', '#F48FB1');

  createStyledPlatform(0, 0, 11, 11, centerBerryTex, 0xd81b60);
  createStyledPlatform(-14.5, 0, 11, 11, leftVioletTex, 0x6a1b9a);
  createStyledPlatform(14.5, 0, 11, 11, rightOceanTex, 0x0277bd);
  createStyledPlatform(0, 14.5, 11, 11, frontCoralTex, 0xd84315);
  createStyledPlatform(0, -14.5, 11, 11, backEmeraldTex, 0x00695c);

  const initialStamps = [
    {
      id: 1,
      title: '集章點 1・草莓粉金廣場',
      x: 0.0,
      z: 3.4,
      question: '凱蒂貓有 12 顆草莓，美樂蒂又送給她 8 顆，請問現在共有幾顆草莓？',
      options: ['18 顆', '20 顆', '22 顆', '16 顆'],
      answerIndex: 1
    },
    {
      id: 2,
      title: '集章點 2・幻紫魔法島',
      x: -14.5,
      z: 1.6,
      question: '酷洛米準備了 7 瓶魔法藥水，每瓶有 6 顆星星亮片，一共有幾顆星星亮片？',
      options: ['36 顆', '42 顆', '48 顆', '35 顆'],
      answerIndex: 1
    },
    {
      id: 3,
      title: '集章點 3・雲端天藍島',
      x: 14.5,
      z: 1.6,
      question: '大耳狗在雲端飛了 35 分鐘，接著又飛了 19 分鐘，總共飛了幾分鐘？',
      options: ['54 分鐘', '44 分鐘', '56 分鐘', '46 分鐘'],
      answerIndex: 0
    },
    {
      id: 4,
      title: '集章點 4・焦糖布丁島',
      x: 0.0,
      z: 14.5,
      question: '布丁狗烤了 48 個小布丁，分給好朋友 15 個後，還剩下幾個布丁？',
      options: ['23 個', '31 個', '33 個', '35 個'],
      answerIndex: 2
    },
    {
      id: 5,
      title: '集章點 5・薄荷星光島',
      x: 0.0,
      z: -14.5,
      question: '摩天輪一圈有 12 個車廂，如果轉了 4 圈，一共經過了幾個車廂位置？',
      options: ['36 個', '44 個', '48 個', '52 個'],
      answerIndex: 2
    }
  ];

  initialStamps.forEach((spot) => {
    stampSpots.push(spot);
    createStampSpot3D(scene, spot);
  });

  function createBridge(x, z, length, width, isVertical = false) {
    const bridgeGroup = new THREE.Group();
    const deckGeo = new THREE.BoxGeometry(length, 0.3, width);
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xe6a15c, roughness: 0.62 });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.45;
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    const railMat = new THREE.MeshStandardMaterial({ color: 0xffd000, roughness: 0.35 });
    const topRailGeo = new THREE.BoxGeometry(length, 0.13, 0.13);
    const postGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.9, 10);
    const capGeo = new THREE.SphereGeometry(0.085, 10, 10);

    [-width / 2 + 0.15, width / 2 - 0.15].forEach((zOffset) => {
      const topRail = new THREE.Mesh(topRailGeo, railMat);
      topRail.position.set(0, 1.35, zOffset);
      topRail.castShadow = true;
      bridgeGroup.add(topRail);

      for (let px = -length / 2 + 0.3; px <= length / 2 - 0.3; px += 0.75) {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(px, 0.95, zOffset);
        post.castShadow = true;
        bridgeGroup.add(post);

        const cap = new THREE.Mesh(capGeo, goldMat);
        cap.position.set(px, 1.44, zOffset);
        bridgeGroup.add(cap);
      }
    });

    if (isVertical) {
      bridgeGroup.rotation.y = Math.PI / 2;
    }

    bridgeGroup.position.set(x, 0, z);
    scene.add(bridgeGroup);

    deck.updateMatrixWorld(true);
    walkableMeshes.push(deck);
  }

  createBridge(-7.25, 0, 3.7, 2.8, false);
  createBridge(7.25, 0, 3.7, 2.8, false);
  createBridge(0, 7.25, 3.7, 2.8, true);
  createBridge(0, -7.25, 3.7, 2.8, true);

  function createDreamCastle(x, z, theme = 'pink') {
    const castle = new THREE.Group();

    let wallColor = 0xff70a6;
    let roofColor = 0xd90429;
    let accentColor = 0xfff3b0;

    if (theme === 'purple') {
      wallColor = 0xc77dff;
      roofColor = 0x5a189a;
      accentColor = 0xff9ebb;
    } else if (theme === 'blue') {
      wallColor = 0x90e0ef;
      roofColor = 0x0077b6;
      accentColor = 0xffd166;
    } else if (theme === 'yellow') {
      wallColor = 0xffd166;
      roofColor = 0xe85d04;
      accentColor = 0xffffff;
    } else if (theme === 'mint') {
      wallColor = 0x80ed99;
      roofColor = 0x008080;
      accentColor = 0xffb3c6;
    }

    const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.45 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.35 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5 });

    const keep = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.0), wallMat);
    keep.position.set(0, 1.1, 0);
    keep.castShadow = true;
    keep.receiveShadow = true;
    castle.add(keep);

    const crownMesh = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 16), goldMat);
    crownMesh.position.set(0, 2.52, 0);
    crownMesh.castShadow = true;
    castle.add(crownMesh);

    [-0.55, 0.55].forEach((gx) => {
      const gatePost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 0.36), accentMat);
      gatePost.position.set(gx, 0.625, 1.05);
      gatePost.castShadow = true;
      castle.add(gatePost);
    });
    const gateTop = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.28, 0.42), goldMat);
    gateTop.position.set(0, 1.32, 1.05);
    gateTop.castShadow = true;
    castle.add(gateTop);

    [-1.5, 1.5].forEach((tx, idx) => {
      const towerH = idx === 0 ? 3.2 : 2.85;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, towerH, 16), wallMat);
      tower.position.set(tx, towerH / 2, 0.15);
      tower.castShadow = true;
      tower.receiveShadow = true;
      castle.add(tower);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.4, 16), roofMat);
      spire.position.set(tx, towerH + 0.7, 0.15);
      spire.castShadow = true;
      castle.add(spire);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), goldMat);
      finial.position.set(tx, towerH + 1.48, 0.15);
      finial.castShadow = true;
      castle.add(finial);
    });

    castle.position.set(x, 0.6, z);
    scene.add(castle);

    addBoxCollider(x, z + 0.1, 2.1, 1.25, 0);
  }

  createDreamCastle(0, -3.2, 'pink');
  createDreamCastle(-14.5, -3.0, 'purple');
  createDreamCastle(14.5, -3.0, 'blue');
  createDreamCastle(0, 17.5, 'yellow');
  createDreamCastle(0, -17.5, 'mint');

  function createFerrisWheel(x, z) {
    const wheelGroup = new THREE.Group();
    const supportMat = new THREE.MeshStandardMaterial({ color: 0xff5d8f, roughness: 0.4 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x00bbf9, roughness: 0.35 });

    [-0.9, 0.9].forEach((zOff) => {
      const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.6, 10), supportMat);
      legA.position.set(-1.35, 2.1, zOff);
      legA.rotation.z = -0.32;
      legA.castShadow = true;
      wheelGroup.add(legA);

      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.6, 10), supportMat);
      legB.position.set(1.35, 2.1, zOff);
      legB.rotation.z = 0.32;
      legB.castShadow = true;
      wheelGroup.add(legB);
    });

    const spinner = new THREE.Group();
    spinner.position.set(0, 4.1, 0);

    const radius = 2.4;
    const segCount = 12;
    const cabinColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff70a6];
    for (let i = 0; i < segCount; i++) {
      const a1 = (i / segCount) * Math.PI * 2;
      const a2 = ((i + 1) / segCount) * Math.PI * 2;
      const mx = Math.cos((a1 + a2) / 2) * radius;
      const my = Math.sin((a1 + a2) / 2) * radius;

      const rimSeg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.2), rimMat);
      rimSeg.position.set(mx, my, 0);
      rimSeg.rotation.z = (a1 + a2) / 2 + Math.PI / 2;
      rimSeg.castShadow = true;
      spinner.add(rimSeg);

      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, radius, 6), goldMat);
      spoke.position.set(Math.cos(a1) * (radius / 2), Math.sin(a1) * (radius / 2), 0);
      spoke.rotation.z = a1 - Math.PI / 2;
      spinner.add(spoke);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.45, 0.65),
        new THREE.MeshStandardMaterial({ color: cabinColors[i % cabinColors.length], roughness: 0.4 })
      );
      cabin.position.set(Math.cos(a1) * radius, Math.sin(a1) * radius, 0);
      cabin.castShadow = true;
      spinner.add(cabin);
    }

    wheelGroup.add(spinner);
    wheelGroup.position.set(x, 0.6, z);
    scene.add(wheelGroup);

    addBoxCollider(x, z, 1.75, 1.15, 0);
    rides.push({ type: 'ferris', mesh: spinner, speed: 0.45 });
  }

  createFerrisWheel(3.5, -15.2);

  function createCarouselRide(x, z) {
    const carousel = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 2.0, 0.3, 20),
      new THREE.MeshStandardMaterial({ color: 0xff70a6, roughness: 0.4 })
    );
    base.position.y = 0.15;
    base.castShadow = true;
    base.receiveShadow = true;
    carousel.add(base);

    const rotPart = new THREE.Group();
    const centerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 2.7, 14), goldMat);
    centerPole.position.y = 1.5;
    centerPole.castShadow = true;
    rotPart.add(centerPole);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 1.15, 16),
      new THREE.MeshStandardMaterial({ color: 0x9d4edd, roughness: 0.35 })
    );
    roof.position.y = 3.35;
    roof.castShadow = true;
    rotPart.add(roof);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const r = 1.35;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), goldMat);
      pole.position.set(px, 1.5, pz);
      rotPart.add(pole);

      const horse = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.22, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      horse.position.set(px, 1.05 + (i % 2) * 0.22, pz);
      horse.rotation.y = -ang;
      horse.castShadow = true;
      rotPart.add(horse);

      const hHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.4 })
      );
      hHead.position.set(px, 1.26 + (i % 2) * 0.22, pz);
      rotPart.add(hHead);
    }

    carousel.add(rotPart);
    carousel.position.set(x, 0.6, z);
    scene.add(carousel);

    addCircleCollider(x, z, 2.0);
    rides.push({ type: 'carousel', mesh: rotPart, speed: 1.1 });
  }

  createCarouselRide(-14.5, -2.5);

  function createTeacupRide(x, z) {
    const teacupGroup = new THREE.Group();
    const turntable = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.05, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.4 })
    );
    turntable.position.y = 0.12;
    turntable.castShadow = true;
    turntable.receiveShadow = true;
    teacupGroup.add(turntable);

    const spinner = new THREE.Group();
    const cupColors = [0xff595e, 0x8ac926, 0x1982c4];
    const cups = [];

    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const cupHolder = new THREE.Group();
      cupHolder.position.set(Math.cos(ang) * 1.1, 0.24, Math.sin(ang) * 1.1);

      const cupBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.38, 0.55, 16),
        new THREE.MeshStandardMaterial({ color: cupColors[i], roughness: 0.35 })
      );
      cupBody.position.y = 0.275;
      cupBody.castShadow = true;
      cupHolder.add(cupBody);

      const rim = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 10, 10),
        goldMat
      );
      rim.position.set(0.52, 0.35, 0);
      cupHolder.add(rim);

      spinner.add(cupHolder);
      cups.push(cupHolder);
    }

    teacupGroup.add(spinner);
    teacupGroup.position.set(x, 0.6, z);
    scene.add(teacupGroup);

    addCircleCollider(x, z, 2.0);
    rides.push({ type: 'teacup', mesh: spinner, cups: cups, speed: 0.9 });
  }

  createTeacupRide(14.5, -2.5);

  function createRainbowArch(x, z) {
    const arch = new THREE.Group();
    const archColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x9d4edd];
    archColors.forEach((col, idx) => {
      const r = 2.4 - idx * 0.18;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(r * 2, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      bar.position.set(0, 2.2 + idx * 0.22, 0);
      bar.castShadow = true;
      arch.add(bar);
    });

    [-2.2, 2.2].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 12), goldMat);
      pillar.position.set(px, 1.2, 0);
      pillar.castShadow = true;
      arch.add(pillar);
      addCircleCollider(x + px, z, 0.28);
    });

    arch.position.set(x, 0.6, z);
    scene.add(arch);
  }

  createRainbowArch(0, 12.2);

  function createTree(x, z, isPurple = false) {
    const treeGroup = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.28, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.85 })
    );
    trunk.position.y = 0.8;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    treeGroup.add(trunk);

    const colors = isPurple
      ? [0x9d4edd, 0xb5179e, 0xd8b4fe]
      : [0x2ec4b6, 0x52b788, 0x95d5b2];

    [
      { radius: 0.95, pos: [0, 1.9, 0], color: colors[0] },
      { radius: 0.72, pos: [0.45, 2.35, 0.25], color: colors[1] },
      { radius: 0.55, pos: [-0.4, 2.2, -0.25], color: colors[2] }
    ].forEach((spec) => {
      const leafMesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(spec.radius, 0),
        new THREE.MeshStandardMaterial({
          color: spec.color,
          roughness: 0.65,
          flatShading: true
        })
      );
      leafMesh.position.set(...spec.pos);
      leafMesh.rotation.set(Math.random(), Math.random(), Math.random());
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      treeGroup.add(leafMesh);
    });

    treeGroup.position.set(x, 0.6, z);
    scene.add(treeGroup);

    addCircleCollider(x, z, 0.52);
  }

  createTree(-3.8, -3.2, true);
  createTree(3.8, -3.2, false);
  createTree(-18.2, 3.2, true);
  createTree(-11.0, 3.4, true);
  createTree(11.0, 3.4, false);
  createTree(18.2, 3.2, false);
  createTree(-3.8, 14.5, false);
  createTree(3.8, 14.5, true);
  createTree(-3.8, -14.5, true);

  function createBench(x, z, rotY = 0, seatHex = 0xffbe0b) {
    const benchGroup = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: seatHex, roughness: 0.55 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3a0ca3, roughness: 0.4 });

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.11, 0.52), woodMat);
    seat.position.set(0, 0.45, 0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    benchGroup.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.08), woodMat);
    back.position.set(0, 0.7, -0.22);
    back.rotation.x = -0.18;
    back.castShadow = true;
    benchGroup.add(back);

    const legGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.45, 8);
    [[-0.6, -0.18], [0.6, -0.18], [-0.6, 0.18], [0.6, 0.18]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.225, lz);
      leg.castShadow = true;
      benchGroup.add(leg);
    });

    benchGroup.position.set(x, 0.6, z);
    benchGroup.rotation.y = rotY;
    scene.add(benchGroup);

    addBoxCollider(x, z, 0.82, 0.36, rotY);
  }

  createBench(-3.2, 3.6, Math.PI, 0xffbe0b);
  createBench(-14.5, 3.8, Math.PI, 0xff006e);
  createBench(14.5, 3.8, Math.PI, 0x3a86ff);
  createBench(2.8, 17.5, -Math.PI / 2, 0x8ac926);
  createBench(-3.2, -17.5, Math.PI / 2, 0xfb5607);

  function createStreetLamp(x, z, poleHex = 0xff006e) {
    const lampGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 12), goldMat);
    base.position.y = 0.15;
    base.castShadow = true;
    lampGroup.add(base);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.095, 2.8, 12),
      new THREE.MeshStandardMaterial({ color: poleHex, roughness: 0.4 })
    );
    pole.position.y = 1.5;
    pole.castShadow = true;
    lampGroup.add(pole);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfffbe6,
        emissive: 0xffd166,
        emissiveIntensity: 0.85,
        roughness: 0.2
      })
    );
    bulb.position.y = 2.95;
    bulb.castShadow = true;
    lampGroup.add(bulb);

    lampGroup.position.set(x, 0.6, z);
    scene.add(lampGroup);

    addCircleCollider(x, z, 0.32);
  }

  createStreetLamp(-4.6, -2.0, 0xff006e);
  createStreetLamp(4.6, -2.0, 0x00bbf9);
  createStreetLamp(-9.8, 2.0, 0x8338ec);
  createStreetLamp(9.8, 2.0, 0x06d6a0);
  createStreetLamp(-2.2, 9.8, 0xffbe0b);
  createStreetLamp(2.2, -9.8, 0xfb5607);

  function createSkyCloud(x, y, z, scale = 1, tintHex = 0xffffff, speed = 0.6) {
    const cloud = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.85 });

    [
      [0, 0, 0, 1.0],
      [-0.85, -0.1, 0.1, 0.72],
      [0.85, -0.1, -0.1, 0.72],
      [0.4, 0.4, 0.12, 0.68],
      [-0.35, 0.35, -0.12, 0.62]
    ].forEach(([cx, cy, cz, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 14), cloudMat);
      puff.position.set(cx, cy, cz);
      puff.castShadow = true;
      cloud.add(puff);
    });

    cloud.position.set(x, y, z);
    cloud.scale.set(scale, scale, scale);
    scene.add(cloud);

    skyEntities.push({ type: 'cloud', mesh: cloud, speed: speed });
  }

  createSkyCloud(-22, 10.5, -16, 1.4, 0xffffff, 0.7);
  createSkyCloud(-5, 12.0, -22, 1.6, 0xfff0f6, 0.55);
  createSkyCloud(16, 11.0, -18, 1.35, 0xffffff, 0.65);
  createSkyCloud(-24, 9.5, 12, 1.3, 0xf3e8ff, 0.6);
  createSkyCloud(20, 10.0, 15, 1.45, 0xe0f7fa, 0.5);
  createSkyCloud(2, 13.0, 20, 1.5, 0xffffff, 0.75);

  function createSanrioAirplane(bodyHex, wingHex, accentHex, orbitRadius, orbitHeight, orbitSpeed, startAngle) {
    const plane = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.35 });
    const wingMat = new THREE.MeshStandardMaterial({ color: wingHex, roughness: 0.4 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.3 });

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 1.9, 16), bodyMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.castShadow = true;
    plane.add(fuselage);

    const noseCone = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), accentMat);
    noseCone.position.set(0, 0, 0.95);
    noseCone.castShadow = true;
    plane.add(noseCone);

    const propeller = new THREE.Group();
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.05), goldMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.05), goldMat);
    propeller.add(blade1);
    propeller.add(blade2);
    propeller.position.set(0, 0, 1.32);
    plane.add(propeller);

    const mainWing = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 0.58), wingMat);
    mainWing.position.set(0, 0.06, 0.2);
    mainWing.castShadow = true;
    plane.add(mainWing);

    const tailWing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.32), wingMat);
    tailWing.position.set(0, 0.08, -0.82);
    plane.add(tailWing);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.36), accentMat);
    vTail.position.set(0, 0.32, -0.82);
    plane.add(vTail);

    const topBadge = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), accentMat);
    topBadge.position.set(0, 0.42, 0.2);
    plane.add(topBadge);

    scene.add(plane);

    skyEntities.push({
      type: 'airplane',
      mesh: plane,
      propeller: propeller,
      radius: orbitRadius,
      height: orbitHeight,
      speed: orbitSpeed,
      angle: startAngle
    });
  }

  createSanrioAirplane(0xffffff, 0xff5d8f, 0xff006e, 18, 9.2, 0.42, 0);
  createSanrioAirplane(0xe0f7fa, 0x00bbf9, 0xffbe0b, 23, 10.8, -0.35, Math.PI);

  function createSanrioCharacterModel(characterType, outfitColor) {
    const charGroup = new THREE.Group();

    let headColor = 0xffffff;
    if (characterType === 'kuromi') {
      headColor = 0x2b193d;
    } else if (characterType === 'pompompurin') {
      headColor = 0xffd60a;
    }

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 20, 20),
      new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.42 })
    );
    head.position.set(0, 0.42, 0);
    head.castShadow = true;
    charGroup.add(head);

    [-0.15, 0.15].forEach((ex) => {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 })
      );
      eye.position.set(ex, 0.4, 0.42);
      charGroup.add(eye);
    });

    if (characterType === 'kitty') {
      const bowMat = new THREE.MeshStandardMaterial({ color: 0xff0055, roughness: 0.35 });
      const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), bowMat);
      bowCenter.position.set(0.25, 0.82, 0.2);
      charGroup.add(bowCenter);
      [-0.14, 0.14].forEach((bx) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.08), bowMat);
        wing.position.set(0.25 + bx, 0.82, 0.2);
        charGroup.add(wing);
      });
      const nose = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xffbe0b })
      );
      nose.position.set(0, 0.34, 0.45);
      charGroup.add(nose);
    }

    if (characterType === 'melody') {
      const hoodMat = new THREE.MeshStandardMaterial({ color: 0xff5d8f, roughness: 0.45 });
      [-0.35, 0.35].forEach((earX) => {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.48, 12), hoodMat);
        ear.position.set(earX, 0.92, -0.05);
        ear.rotation.z = earX > 0 ? -0.22 : 0.22;
        ear.castShadow = true;
        charGroup.add(ear);
      });
    }

    if (characterType === 'kuromi') {
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.4 });
      [-0.28, 0.28].forEach((hx) => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 10), hornMat);
        horn.position.set(hx, 0.92, 0.05);
        horn.rotation.z = hx > 0 ? -0.25 : 0.25;
        horn.castShadow = true;
        charGroup.add(horn);
      });
    }

    if (characterType === 'cinnamoroll') {
      const earMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
      [-0.68, 0.68].forEach((ex) => {
        const bigEar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.52, 12), earMat);
        bigEar.rotation.z = Math.PI / 2;
        bigEar.position.set(ex, 0.42, 0.05);
        bigEar.castShadow = true;
        charGroup.add(bigEar);
      });
    }

    if (characterType === 'pompompurin') {
      const beret = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.12, 14),
        new THREE.MeshStandardMaterial({ color: 0x6f4518, roughness: 0.6 })
      );
      beret.position.set(0, 0.9, 0.05);
      beret.castShadow = true;
      charGroup.add(beret);
    }

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.32, 14),
      new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.55 })
    );
    body.position.set(0, -0.18, 0);
    body.castShadow = true;
    charGroup.add(body);

    const legMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.6 });
    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.24, 10), legMat);
    leftLeg.position.set(-0.09, -0.44, 0);
    leftLeg.castShadow = true;
    charGroup.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.24, 10), legMat);
    rightLeg.position.set(0.09, -0.44, 0);
    rightLeg.castShadow = true;
    charGroup.add(rightLeg);

    return { root: charGroup, leftLeg: leftLeg, rightLeg: rightLeg };
  }

  function createSanrioWalker(characterType, outfitColor, waypoints, speed) {
    const model = createSanrioCharacterModel(characterType, outfitColor);
    model.root.position.set(waypoints[0].x, 1.16, waypoints[0].z);
    scene.add(model.root);

    movingEntities.push({
      mesh: model.root,
      waypoints: waypoints,
      currentTargetIndex: 1,
      speed: speed,
      leftLeg: model.leftLeg,
      rightLeg: model.rightLeg,
      walkPhase: Math.random() * Math.PI * 2,
      isCyclist: false
    });
  }

  function createSanrioCyclist(characterType, frameColor, outfitColor, waypoints, speed) {
    const cyclistGroup = new THREE.Group();
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e1e24, roughness: 0.75 });
    const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.35 });

    const frontWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16), tireMat);
    frontWheel.rotation.z = Math.PI / 2;
    frontWheel.position.set(0, 0.24, 0.44);
    frontWheel.castShadow = true;
    cyclistGroup.add(frontWheel);

    const backWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 16), tireMat);
    backWheel.rotation.z = Math.PI / 2;
    backWheel.position.set(0, 0.24, -0.44);
    backWheel.castShadow = true;
    cyclistGroup.add(backWheel);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.88), frameMat);
    frame.position.set(0, 0.4, 0);
    frame.castShadow = true;
    cyclistGroup.add(frame);

    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.46, 8), goldMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 0.7, 0.38);
    handlebar.castShadow = true;
    cyclistGroup.add(handlebar);

    const rider = createSanrioCharacterModel(characterType, outfitColor);
    rider.root.position.set(0, 0.86, -0.04);
    cyclistGroup.add(rider.root);

    cyclistGroup.position.set(waypoints[0].x, 0.6, waypoints[0].z);
    scene.add(cyclistGroup);

    movingEntities.push({
      mesh: cyclistGroup,
      waypoints: waypoints,
      currentTargetIndex: 1,
      speed: speed,
      walkPhase: 0,
      isCyclist: true
    });
  }

  createSanrioWalker(
    'kitty',
    0xff0055,
    [
      { x: -2.5, z: 1.5 },
      { x: 2.5, z: 1.5 },
      { x: 0.0, z: 7.25 },
      { x: 0.0, z: 12.6 },
      { x: 0.0, z: 7.25 },
      { x: 0.0, z: 0.0 }
    ],
    2.1
  );

  createSanrioWalker(
    'kuromi',
    0x7209b7,
    [
      { x: -16.5, z: 1.2 },
      { x: -11.5, z: 0.6 },
      { x: -7.25, z: 0.0 },
      { x: -2.5, z: 0.0 },
      { x: -7.25, z: 0.0 },
      { x: -12.5, z: 1.8 }
    ],
    2.0
  );

  createSanrioWalker(
    'melody',
    0xf72585,
    [
      { x: 0.0, z: -12.5 },
      { x: 0.0, z: -7.25 },
      { x: 0.0, z: -1.0 },
      { x: 2.2, z: -1.0 },
      { x: 0.0, z: -7.25 },
      { x: -2.0, z: -12.5 }
    ],
    1.95
  );

  createSanrioCyclist(
    'cinnamoroll',
    0x0077b6,
    0x00b4d8,
    [
      { x: -17.5, z: 0.0 },
      { x: -7.25, z: 0.0 },
      { x: 0.0, z: 0.0 },
      { x: 7.25, z: 0.0 },
      { x: 17.5, z: 0.0 },
      { x: 7.25, z: 0.0 },
      { x: 0.0, z: 0.0 },
      { x: -7.25, z: 0.0 }
    ],
    5.0
  );

  createSanrioCyclist(
    'pompompurin',
    0xd97706,
    0xf59e0b,
    [
      { x: 0.0, z: 13.0 },
      { x: 0.0, z: 7.25 },
      { x: 0.0, z: 0.0 },
      { x: 0.0, z: -7.25 },
      { x: 0.0, z: -13.0 },
      { x: 0.0, z: -7.25 },
      { x: 0.0, z: 0.0 },
      { x: 0.0, z: 7.25 }
    ],
    4.6
  );
}

// 每幀更新所有路人/騎士、玩家移動與碰撞、遠端玩家插值、集章點感應、遊樂設施與天空雲朵、飛機的函式
function updateScene(deltaTime) {
  movingEntities.forEach((entity) => {
    const target = entity.waypoints[entity.currentTargetIndex];
    const dx = target.x - entity.mesh.position.x;
    const dz = target.z - entity.mesh.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    if (dist < 0.16) {
      entity.currentTargetIndex = (entity.currentTargetIndex + 1) % entity.waypoints.length;
    } else {
      const step = entity.speed * deltaTime;
      entity.mesh.position.x += (dx / dist) * step;
      entity.mesh.position.z += (dz / dist) * step;
      entity.mesh.rotation.y = Math.atan2(dx, dz);

      if (!entity.isCyclist) {
        entity.walkPhase += deltaTime * 12;
        entity.leftLeg.rotation.x = Math.sin(entity.walkPhase) * 0.55;
        entity.rightLeg.rotation.x = -Math.sin(entity.walkPhase) * 0.55;
      }
    }
  });

  if (playerState.active && playerState.mesh) {
    let isMoving = false;

    if (playerState.targetPos) {
      const dx = playerState.targetPos.x - playerState.mesh.position.x;
      const dz = playerState.targetPos.z - playerState.mesh.position.z;
      const distToTarget = Math.sqrt(dx * dx + dz * dz);

      if (distToTarget < 0.22) {
        const triggeredStampId = playerState.pendingStampId;
        playerState.targetPos = null;
        playerState.pendingStampId = null;
        if (playerState.markerMesh) {
          playerState.markerMesh.visible = false;
        }
        emitPlayerMove(true);
        if (triggeredStampId !== null) {
          const spot = stampSpots.find((s) => s.id === triggeredStampId);
          if (spot && typeof onOpenStampQuizCallback === 'function') {
            onOpenStampQuizCallback(spot);
          }
        }
      } else {
        const totalMove = Math.min(playerState.speed * deltaTime, distToTarget);
        const steps = Math.min(8, Math.max(1, Math.ceil(totalMove / 0.12)));
        const stepSize = totalMove / steps;
        const dirX = dx / distToTarget;
        const dirZ = dz / distToTarget;

        let movedAny = false;
        for (let s = 0; s < steps; s++) {
          const curX = playerState.mesh.position.x;
          const curZ = playerState.mesh.position.z;
          const nextX = curX + dirX * stepSize;
          const nextZ = curZ + dirZ * stepSize;

          if (canPlayerStandAt(nextX, nextZ)) {
            playerState.mesh.position.x = nextX;
            playerState.mesh.position.z = nextZ;
            movedAny = true;
          } else if (canPlayerStandAt(nextX, curZ)) {
            playerState.mesh.position.x = nextX;
            movedAny = true;
          } else if (canPlayerStandAt(curX, nextZ)) {
            playerState.mesh.position.z = nextZ;
            movedAny = true;
          } else {
            playerState.targetPos = null;
            playerState.pendingStampId = null;
            if (playerState.markerMesh) {
              playerState.markerMesh.visible = false;
            }
            break;
          }
        }

        if (movedAny) {
          isMoving = true;
          playerState.mesh.rotation.y = Math.atan2(dirX, dirZ);
        }
      }
    }

    if (isMoving) {
      playerState.walkPhase += deltaTime * 14;
      playerState.leftLeg.rotation.x = Math.sin(playerState.walkPhase) * 0.55;
      playerState.rightLeg.rotation.x = -Math.sin(playerState.walkPhase) * 0.55;
      emitPlayerMove(false);
    } else {
      playerState.leftLeg.rotation.x = 0;
      playerState.rightLeg.rotation.x = 0;
    }

    if (playerState.hasPet && playerState.petMesh) {
      const followX = playerState.mesh.position.x - Math.sin(playerState.mesh.rotation.y) * 0.95;
      const followZ = playerState.mesh.position.z - Math.cos(playerState.mesh.rotation.y) * 0.95;
      const petDx = followX - playerState.petMesh.position.x;
      const petDz = followZ - playerState.petMesh.position.z;
      const candidatePetX = playerState.petMesh.position.x + petDx * Math.min(1, deltaTime * 5);
      const candidatePetZ = playerState.petMesh.position.z + petDz * Math.min(1, deltaTime * 5);

      if (isPositionWalkable(candidatePetX, candidatePetZ, 0.2)) {
        playerState.petMesh.position.x = candidatePetX;
        playerState.petMesh.position.z = candidatePetZ;
      }
      playerState.petMesh.position.y = 0.6 + Math.abs(Math.sin(millis() * 0.008)) * 0.14;
      playerState.petMesh.rotation.y = playerState.mesh.rotation.y;
    }
  }

  Object.values(remotePlayers).forEach((rp) => {
    if (!rp || !rp.group) return;
    const dx = rp.targetX - rp.group.position.x;
    const dz = rp.targetZ - rp.group.position.z;
    const dist = Math.hypot(dx, dz);
    const lerpFactor = Math.min(1, deltaTime * 10);

    rp.group.position.x += dx * lerpFactor;
    rp.group.position.y += (rp.targetY - rp.group.position.y) * lerpFactor;
    rp.group.position.z += dz * lerpFactor;
    rp.group.rotation.y = rp.targetRotY;

    if (dist > 0.04) {
      rp.walkPhase += deltaTime * 14;
      rp.leftLeg.rotation.x = Math.sin(rp.walkPhase) * 0.55;
      rp.rightLeg.rotation.x = -Math.sin(rp.walkPhase) * 0.55;
    } else {
      rp.leftLeg.rotation.x = 0;
      rp.rightLeg.rotation.x = 0;
    }
  });

  rides.forEach((ride) => {
    if (ride.type === 'ferris') {
      ride.mesh.rotation.z += ride.speed * deltaTime;
    } else if (ride.type === 'carousel') {
      ride.mesh.rotation.y += ride.speed * deltaTime;
    } else if (ride.type === 'teacup') {
      ride.mesh.rotation.y += ride.speed * deltaTime;
      ride.cups.forEach((cup) => {
        cup.rotation.y -= ride.speed * 2.2 * deltaTime;
      });
    }
  });

  skyEntities.forEach((skyObj) => {
    if (skyObj.type === 'cloud') {
      skyObj.mesh.position.x += skyObj.speed * deltaTime;
      if (skyObj.mesh.position.x > 34) {
        skyObj.mesh.position.x = -34;
      }
    } else if (skyObj.type === 'airplane') {
      skyObj.angle += skyObj.speed * deltaTime;
      const nextX = Math.cos(skyObj.angle) * skyObj.radius;
      const nextZ = Math.sin(skyObj.angle) * skyObj.radius;
      const dirX = -Math.sin(skyObj.angle) * Math.sign(skyObj.speed);
      const dirZ = Math.cos(skyObj.angle) * Math.sign(skyObj.speed);
      skyObj.mesh.position.set(nextX, skyObj.height + Math.sin(skyObj.angle * 2) * 0.4, nextZ);
      skyObj.mesh.rotation.y = Math.atan2(dirX, dirZ);
      skyObj.mesh.rotation.z = skyObj.speed > 0 ? -0.18 : 0.18;
      skyObj.propeller.rotation.z += deltaTime * 28;
    }
  });
}