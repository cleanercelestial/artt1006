# POV 虛擬伴侶互動專案 — 完整規劃

## 專案概述

利用 **Character Creator 4 + Blender + Unreal Engine 5 + TouchDesigner + Leap Motion**，打造一個以第一人稱視角（POV）與 3D 虛擬伴侶進行手勢互動的即時體驗裝置。

---

## 系統架構總覽

```
┌─────────────────── 前製階段 ───────────────────┐
│                                                 │
│   Character Creator 4                           │
│   └─ 角色建模 / 材質 / Blendshapes              │
│           │                                     │
│           ▼ (FBX + CC/iC Blender Tools)         │
│                                                 │
│   Blender                                       │
│   └─ 動畫製作 / NLA Clips / 匯出 FBX           │
│                                                 │
└─────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────── 即時階段 ───────────────────┐
│                                                 │
│   Unreal Engine 5          TouchDesigner        │
│   ├─ 3D 角色渲染            ├─ Leap Motion CHOP │
│   ├─ 動畫藍圖控制           ├─ 手勢辨識邏輯     │
│   ├─ Lumen / Nanite        ├─ 後處理特效        │
│   ├─ Ultraleap Plugin      ├─ 投影/螢幕輸出     │
│   │                         │                   │
│   └──── Spout / NDI ───────┘                    │
│   └──── OSC 雙向通訊 ──────┘                    │
│                                                 │
└─────────────────────────────────────────────────┘
                    │
                    ▼
            ┌──────────────┐
            │   顯示輸出    │
            │  螢幕 / 投影  │
            │  VR 頭顯      │
            └──────────────┘
```

---

## 第一階段：角色創建（Character Creator 4）

### 1.1 角色設計
- 在 CC4 中建立虛擬伴侶角色
- 風格選擇：寫實 / 半卡通 / 風格化（依需求）
- 重點設定：
  - **臉部 Blendshapes**：至少包含 ARKit 52 blendshapes，用於表情控制
  - **身體骨架**：標準 Humanoid rig
  - **材質**：PBR 材質（Diffuse, Normal, Roughness, Metallic）

### 1.2 匯出設定
- 安裝 **Reallusion CC/iC Blender Tools** 插件
- 匯出選項：
  - 格式：**FBX**
  - Target：選擇 **Blender** preset
  - 勾選：Mesh, Skeleton, Blendshapes, Materials

### 1.3 面數建議
| 用途 | 建議面數 | 說明 |
|------|----------|------|
| 即時渲染（UE5） | 30,000 – 80,000 | UE5 Nanite 可處理高面數 |
| TouchDesigner 直接渲染 | 10,000 – 50,000 | TD 效能較受限 |
| VR 應用 | 20,000 – 50,000 | 需維持 90fps |

---

## 第二階段：動畫製作（Blender）

### 2.1 環境設定
- 安裝 **CC/iC Blender Tools** 插件
- 匯入 CC4 角色（自動對應骨架與材質）

### 2.2 動畫清單（建議）

| 動畫名稱 | 類型 | 時長 | 用途 |
|----------|------|------|------|
| `idle_breathe` | Loop | 3-5s | 待機呼吸 |
| `idle_look_around` | Loop | 5-8s | 待機環顧 |
| `wave_hello` | OneShot | 2s | 打招呼 |
| `happy_reaction` | OneShot | 2-3s | 開心反應 |
| `shy_reaction` | OneShot | 2-3s | 害羞反應 |
| `reach_hand` | OneShot | 2s | 伸手觸碰 |
| `nod_yes` | OneShot | 1.5s | 點頭 |
| `shake_no` | OneShot | 1.5s | 搖頭 |
| `talk_gesture_01` | Loop | 3s | 說話手勢 A |
| `talk_gesture_02` | Loop | 3s | 說話手勢 B |
| `surprised` | OneShot | 2s | 驚訝反應 |
| `angry_pout` | OneShot | 2s | 生氣 |
| `blow_kiss` | OneShot | 2s | 飛吻 |
| `clap_hands` | OneShot | 2s | 拍手 |

### 2.3 動畫製作技巧
- 使用 **NLA Editor** 管理所有 Action clips
- 每個動畫存為獨立的 **Action**
- Loop 動畫確保首尾幀銜接流暢
- 加入 **Root Motion** 或固定根骨骼（依需求）

### 2.4 臉部動畫
- 利用 CC4 匯出的 Blendshapes 製作表情動畫
- 建議製作獨立的臉部動畫 Layer，可與身體動畫混合

### 2.5 匯出至 UE5
- 格式：**FBX**
- 匯出設定：
  - ✅ Bake Animation
  - ✅ NLA Strips（或每個 Action 單獨匯出）
  - ✅ Apply Modifiers
  - Scale：1.0（確認 UE5 單位一致）

---

## 第三階段：UE5 即時渲染

### 3.1 專案設定
```
UE5 專案設定建議：
├── Rendering
│   ├── Lumen（全域光照）— 畫質優先
│   ├── 或 Baked Lighting — 效能優先
│   └── Nanite — 高面數模型自動 LOD
├── Plugins 啟用
│   ├── Ultraleap Tracking（Leap Motion）
│   ├── Spout Plugin for UE（畫面傳輸）
│   ├── OSC Plugin（內建）
│   └── Live Link（可選，用於即時動捕）
└── Target FPS
    ├── 螢幕：60fps
    └── VR：90fps
```

### 3.2 角色匯入
1. 匯入 FBX 到 UE5（建立 Skeletal Mesh）
2. 建立 **Animation Blueprint**
3. 設定 **State Machine**：

```
                    ┌──────────┐
                    │  Idle    │◄────────── 預設狀態
                    │ (breathe)│
                    └────┬─────┘
                         │
              ┌──────────┼──────────┐
              │          │          │
         偵測到手    手勢：揮手   手勢：靠近
              │          │          │
              ▼          ▼          ▼
        ┌──────────┐ ┌────────┐ ┌──────────┐
        │ Attentive│ │ Wave   │ │ Reach    │
        │  Look    │ │ Hello  │ │ Hand     │
        └──────────┘ └────────┘ └──────────┘
              │          │          │
              └──────────┼──────────┘
                         │
                    ┌────▼─────┐
                    │ Interact │ ◄─── 進入互動模式
                    │  State   │
                    └──────────┘
                    ┌──────────────────────┐
                    │ 根據手勢切換子狀態：  │
                    │ • 開心 → happy        │
                    │ • 拍手 → clap         │
                    │ • 比心 → blow_kiss    │
                    │ • 手離開 → idle       │
                    └──────────────────────┘
```

### 3.3 Leap Motion 整合（UE5 Ultraleap Plugin）
```
設定步驟：
1. 安裝 Ultraleap Tracking Plugin（from Marketplace 或 GitHub）
2. 啟用 Plugin → Edit > Plugins > Ultraleap
3. 新增 Leap Motion Controller Actor 到場景
4. 在 Character Blueprint 中：
   a. 取得 Leap Motion 手部資料（Hand Position, Finger Bones）
   b. 計算手勢狀態（自訂或使用內建手勢辨識）
   c. 根據手勢觸發 Animation State Machine 轉場
```

### 3.4 手勢辨識邏輯（Blueprint / C++）

| 手勢 | 判定條件 | 觸發動畫 |
|------|----------|----------|
| 揮手 | 手掌張開 + 左右擺動速度 > 閾值 | `wave_hello` |
| 握拳 | 所有手指彎曲 > 80% | `angry_pout` |
| 比心 | 拇指 + 食指接近 + 其餘彎曲 | `blow_kiss` |
| 伸手 | 手掌朝前 + 手向前推 | `reach_hand` |
| 拍手 | 雙手偵測 + 手掌距離快速縮減 | `clap_hands` |
| 手張開（靜止） | 手掌張開 + 低速度 | `happy_reaction` |
| 無手偵測 | 超過 3 秒無輸入 | 回到 `idle` |

### 3.5 POV 攝影機設定
```
Camera 設定：
├── 位置：場景中央，模擬第一人稱坐姿高度（約 120cm）
├── FOV：90°（自然視野）
├── 角色位置：攝影機前方 80-150cm
├── 角色朝向：永遠面對攝影機（使用 Look At 節點）
└── 攝影機可選功能：
    ├── 輕微晃動（模擬呼吸/自然感）
    └── 根據手的位置微調視角（增加沉浸感）
```

---

## 第四階段：TouchDesigner 整合（選用）

### 4.1 使用情境
TouchDesigner 在此專案中可作為：
- **後處理引擎**：對 UE5 輸出的畫面做額外視覺效果
- **互動控制中樞**：統一管理 Leap Motion 輸入和媒體輸出
- **投影映射**：若需要投影到異形螢幕或多螢幕
- **備用 Leap Motion 處理**：TD 的 Leap Motion CHOP 設定更直覺

### 4.2 UE5 ↔ TouchDesigner 通訊

#### 方案 A：畫面傳輸（Spout）
```
UE5 ──[Spout Sender]──→ TouchDesigner [Spout In TOP]
                              │
                              ▼
                        後處理 / 合成
                              │
                              ▼
                        [Window COMP] → 螢幕輸出
```

#### 方案 B：雙向資料通訊（OSC）
```
TouchDesigner                              UE5
┌──────────────────┐                ┌──────────────────┐
│ Leap Motion CHOP │                │                  │
│       │          │    OSC 傳送     │ OSC Receiver     │
│       ▼          │ ──────────────→│      │           │
│ 手勢辨識 Script  │                │      ▼           │
│       │          │                │ Animation BP     │
│       ▼          │    OSC 回傳     │ State Machine    │
│ OSC Out CHOP     │ ◄──────────────│      │           │
│       │          │  (角色狀態)     │ Spout Sender     │
│       ▼          │                │      │           │
│ 視覺回饋/特效    │                └──────┼───────────┘
│       │          │                       │
│ Spout In TOP  ◄──┼───────────────────────┘
│       │          │
│ Composite TOP    │
│       │          │
│ [Window COMP]    │
└──────────────────┘
```

#### 方案 C：純 UE5（簡化架構）
```
不使用 TouchDesigner，全部在 UE5 中完成：
├── Ultraleap Plugin → 手部追蹤
├── Animation Blueprint → 動畫控制
├── Post Process Volume → 後處理效果
└── Output → 直接螢幕/VR 輸出

優點：架構簡單、延遲最低
缺點：少了 TD 的彈性節點式視覺處理
```

---

## 第五階段：TouchDesigner 節點架構（詳細）

若選用 TD 作為互動控制中樞：

```
=== CHOP 網路（手勢輸入）===

[Leap Motion CHOP]
    │
    ├── [Select CHOP] ─── 左手資料
    │       │
    │       ▼
    │   [Math CHOP] ─── 正規化座標
    │       │
    │       ▼
    │   [Filter CHOP] ─── 平滑化（避免抖動）
    │
    ├── [Select CHOP] ─── 右手資料
    │       │
    │       ▼
    │   [Math CHOP] ─── 正規化座標
    │       │
    │       ▼
    │   [Filter CHOP] ─── 平滑化
    │
    └── [Script CHOP] ─── 手勢辨識 Python 腳本
            │
            ├── gesture_id (int)
            ├── gesture_confidence (float)
            ├── hand_distance (float)
            └── hand_velocity (float)


=== DAT 網路（狀態管理）===

[CHOP Execute DAT]  ◄── 監聽手勢變化
    │
    ▼
[Table DAT] ─── 狀態查詢表
    │            gesture_id → animation_name → priority
    ▼
[OSC Out DAT] ─── 傳送指令到 UE5
    │
    │  傳送資料格式：
    │  /character/animation  "wave_hello"
    │  /character/emotion    "happy"
    │  /character/lookat     [x, y, z]
    │
    ▼
[OSC In DAT] ◄── 接收 UE5 狀態回報


=== TOP 網路（視覺處理）===

[Spout In TOP] ◄── UE5 渲染畫面
    │
    ├── [Level TOP] ─── 色彩校正
    │
    ├── [Bloom TOP] ─── 發光效果
    │
    ├── [Composite TOP] ─── 合成 UI / 粒子特效
    │       │
    │       ├── [Text TOP] ─── 角色對話字幕
    │       ├── [Movie File In TOP] ─── 2D 特效素材
    │       └── [Particle SOP → Render TOP] ─── 粒子效果
    │
    └── [Fit TOP] ─── 調整解析度
            │
            ▼
        [Window COMP] ─── 輸出到螢幕/投影
```

### 5.1 手勢辨識 Python Script（TD 內使用）

```python
# gesture_recognition.py — 在 Script CHOP 中運行

def classify_gesture(hand_data):
    """
    hand_data 包含：
    - palm_position: [x, y, z]
    - palm_normal: [x, y, z]
    - grab_strength: 0.0 ~ 1.0
    - pinch_strength: 0.0 ~ 1.0
    - finger_extended: [thumb, index, middle, ring, pinky] (bool)
    - palm_velocity: [x, y, z]
    """

    grab = hand_data['grab_strength']
    pinch = hand_data['pinch_strength']
    fingers = hand_data['finger_extended']
    velocity = hand_data['palm_velocity']
    speed = (velocity[0]**2 + velocity[1]**2 + velocity[2]**2) ** 0.5

    # 揮手：手掌張開 + 左右擺動
    if all(fingers) and abs(velocity[0]) > 0.3 and speed > 0.4:
        return 'wave_hello', min(speed, 1.0)

    # 握拳
    if grab > 0.8:
        return 'angry_pout', grab

    # 比心：拇指+食指捏合
    if pinch > 0.8 and not fingers[2] and not fingers[3] and not fingers[4]:
        return 'blow_kiss', pinch

    # 手掌推出
    palm_z_vel = velocity[2]
    if all(fingers) and palm_z_vel < -0.3:
        return 'reach_hand', min(abs(palm_z_vel), 1.0)

    # 手張開靜止
    if all(fingers) and speed < 0.1:
        return 'happy_reaction', 0.8

    # 無明確手勢
    return 'idle', 0.0
```

---

## 第六階段：場景與美術設計

### 6.1 場景建議
```
推薦場景設定（在 UE5 中建立）：
├── 室內溫馨風格
│   ├── 柔和燈光（Lumen GI）
│   ├── 窗戶自然光
│   ├── 簡約家具（聚焦角色）
│   └── 景深效果（背景模糊，突出角色）
│
├── 或 抽象空間
│   ├── 純色/漸層背景
│   ├── 粒子飄浮效果
│   └── 隨互動變化的環境色
│
└── 或 戶外花園
    ├── 自然光照
    ├── 植物和花瓣粒子
    └── 動態天空
```

### 6.2 燈光設定（UE5）
- **主光源**：Directional Light（模擬窗戶光），暖色調
- **補光**：Rect Light 放在角色側面，柔和填充
- **背光**：Point Light 在角色背後，製造輪廓光
- **環境光**：Sky Light + Lumen GI

---

## 硬體需求

| 設備 | 規格建議 | 必要性 |
|------|----------|--------|
| **GPU** | RTX 3070 以上（推薦 RTX 4070+） | 必要 |
| **CPU** | Intel i7-12th / AMD Ryzen 7 以上 | 必要 |
| **RAM** | 32GB 以上 | 必要 |
| **Leap Motion** | Ultraleap Controller 2（或舊版 Leap Motion Controller） | 必要 |
| **螢幕** | 1080p 以上，低延遲 | 必要 |
| **VR 頭顯** | Meta Quest 3 / Valve Index（若需 VR 模式） | 選用 |
| **SSD** | 500GB+ NVMe | 建議 |

---

## 開發時程估計

| 階段 | 工作內容 | 預估時間 |
|------|----------|----------|
| 1. 角色創建 | CC4 建模 + 設定 | 1-2 週 |
| 2. 動畫製作 | Blender 動畫 14 組 clips | 2-3 週 |
| 3. UE5 場景 | 場景搭建 + 燈光 + 材質調整 | 1-2 週 |
| 4. UE5 互動 | Animation BP + Leap Motion 整合 | 2-3 週 |
| 5. TD 整合 | Spout/OSC + 後處理 + 輸出 | 1-2 週 |
| 6. 測試優化 | 效能調校 + 手勢靈敏度調整 | 1-2 週 |
| **合計** | | **8-14 週** |

---

## 軟體版本建議

| 軟體 | 建議版本 | 備註 |
|------|----------|------|
| Character Creator | 4.x | 最新版 |
| Blender | 4.0+ | 搭配 CC/iC Blender Tools |
| Unreal Engine | 5.3 或 5.4 | Lumen + Nanite 穩定版 |
| TouchDesigner | 2024.x | 確認 Leap Motion CHOP 支援 |
| Ultraleap SDK | Gemini v5+ | 對應 Leap Motion Controller 2 |
| Spout | 2.007+ | UE5 ↔ TD 畫面傳輸 |

---

## 檔案結構建議

```
artt1006/
├── PROJECT_PLAN.md              ← 本文件
├── cc4/                         ← Character Creator 4 專案檔
│   ├── character_project.ccProject
│   └── exports/
│       └── character_v01.fbx
├── blender/                     ← Blender 專案
│   ├── character_rigged.blend
│   ├── animations/
│   │   ├── idle_breathe.fbx
│   │   ├── wave_hello.fbx
│   │   └── ...
│   └── exports/
│       └── character_all_anims.fbx
├── ue5/                         ← Unreal Engine 5 專案
│   └── VirtualCompanion/
│       ├── VirtualCompanion.uproject
│       ├── Content/
│       │   ├── Characters/
│       │   ├── Animations/
│       │   ├── Blueprints/
│       │   └── Maps/
│       └── Source/
├── touchdesigner/               ← TouchDesigner 專案
│   ├── main_project.toe
│   ├── gesture_recognition.py
│   └── assets/
│       ├── ui_elements/
│       └── vfx/
└── docs/                        ← 文件資料
    ├── gesture_reference.md
    └── setup_guide.md
```

---

## 下一步行動

1. **確認硬體**：確保有 Leap Motion Controller 和足夠 GPU 效能
2. **安裝軟體**：CC4, Blender 4.x, UE5, TouchDesigner, Ultraleap SDK
3. **建立角色**：在 CC4 中開始設計虛擬伴侶
4. **原型測試**：先用 UE5 簡單模型 + Leap Motion 測試手勢辨識
5. **逐步整合**：確認每個環節後再串接下一段
