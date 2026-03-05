# TouchDesigner 節點連線指南 — 3D 動畫 Clip 切換

當你把每個手勢反應都做成獨立的 3D 動畫 clip（FBX 檔案），
以下是 TouchDesigner 中完整的節點連線方式。

---

## 總覽：三條平行管線

```
管線 A：手勢輸入  [Leap Motion] → [辨識] → [gesture_id 輸出]
                                                │
管線 B：動畫控制                                 ▼
                  [FBX clips] → [切換/混合] → [渲染 3D]
                                                │
管線 C：畫面輸出                                 ▼
                  [後處理] → [合成] → [螢幕/投影輸出]
```

---

## 方案 A：多個 FBX COMP + Switch（推薦，最直覺）

每個動畫 clip 是獨立的 FBX 檔案，用 Switch 節點切換。

```
=================================================================
  CHOP 網路（手勢輸入）
=================================================================

  ┌──────────────────┐
  │ Leap Motion CHOP │  ← 硬體輸入
  └────────┬─────────┘
           │
           ▼
  ┌──────────────────┐
  │  Filter CHOP     │  ← 平滑化，減少抖動
  │  Filter Width: 3 │
  └────────┬─────────┘
           │
           ▼
  ┌──────────────────┐
  │  Script CHOP     │  ← 載入 gesture_recognition.py
  │  (手勢辨識)       │
  │                  │
  │  輸出 channels:  │
  │  ├ gesture_id    │  ← 0=none, 1=idle, 2=wave, 3=happy...
  │  ├ confidence    │
  │  ├ palm_x/y/z   │
  │  └ hand_detected │
  └────────┬─────────┘
           │
           ▼
  ┌──────────────────┐
  │  Null CHOP       │  ← 乾淨的輸出節點，名稱: gesture_out
  │  "gesture_out"   │
  └──────────────────┘


=================================================================
  COMP 網路（3D 動畫 clips）
=================================================================

  每個 FBX 檔案載入為獨立的 Geometry COMP：

  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
  │ Geo COMP        │  │ Geo COMP        │  │ Geo COMP        │
  │ "idle_breathe"  │  │ "wave_hello"    │  │ "happy_react"   │
  │                 │  │                 │  │                 │
  │ 內部節點:       │  │ 內部節點:       │  │ 內部節點:       │
  │ ┌─────────────┐ │  │ ┌─────────────┐ │  │ ┌─────────────┐ │
  │ │FBX SOP      │ │  │ │FBX SOP      │ │  │ │FBX SOP      │ │
  │ │idle.fbx     │ │  │ │wave.fbx     │ │  │ │happy.fbx    │ │
  │ └──────┬──────┘ │  │ └──────┬──────┘ │  │ └──────┬──────┘ │
  │        ▼        │  │        ▼        │  │        ▼        │
  │ ┌─────────────┐ │  │ ┌─────────────┐ │  │ ┌─────────────┐ │
  │ │Material SOP │ │  │ │Material SOP │ │  │ │Material SOP │ │
  │ │(Phong MAT)  │ │  │ │(Phong MAT)  │ │  │ │(Phong MAT)  │ │
  │ └──────┬──────┘ │  │ └──────┬──────┘ │  │ └──────┬──────┘ │
  │        ▼        │  │        ▼        │  │        ▼        │
  │ ┌─────────────┐ │  │ ┌─────────────┐ │  │ ┌─────────────┐ │
  │ │Out SOP      │ │  │ │Out SOP      │ │  │ │Out SOP      │ │
  │ └─────────────┘ │  │ └─────────────┘ │  │ └─────────────┘ │
  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘
           │                    │                    │
           │    (同樣建立: shy, reach, surprised,    │
           │     angry, love, clap...)               │
           │                    │                    │
           ▼                    ▼                    ▼

  ┌──────────────────────────────────────────────────────────┐
  │                    Switch TOP                             │
  │                    "clip_switch"                          │
  │                                                          │
  │  Index ← 連接到 gesture_out 的 gesture_id channel        │
  │                                                          │
  │  輸入 0: idle_breathe 的 Render TOP                      │
  │  輸入 1: idle_breathe 的 Render TOP  (same for gesture 1)│
  │  輸入 2: wave_hello 的 Render TOP                        │
  │  輸入 3: happy_react 的 Render TOP                       │
  │  輸入 4: shy_react 的 Render TOP                         │
  │  輸入 5: reach_hand 的 Render TOP                        │
  │  輸入 6: surprised 的 Render TOP                         │
  │  輸入 7: angry_pout 的 Render TOP                        │
  │  輸入 8: love 的 Render TOP                              │
  └──────────────────────────────────────────────────────────┘


  但每個 Geo COMP 需要自己的渲染：

  ┌───────────────────────────────────────────────────────┐
  │  每個 clip 的渲染設定（在各自的 Container 內）：       │
  │                                                       │
  │  [Geo COMP] ──→ [Camera COMP] ──→ [Light COMP]       │
  │       │              │                  │             │
  │       └──────────────┴──────────────────┘             │
  │                      │                                │
  │                      ▼                                │
  │               [Render TOP]                            │
  │               解析度: 1920×1080                       │
  │               Camera: 同一個 POV Camera               │
  │               Lights: 共用燈光                        │
  │                      │                                │
  │                      ▼                                │
  │               [Null TOP] ── 輸出到 Switch TOP         │
  └───────────────────────────────────────────────────────┘
```

---

## 方案 B：單一 FBX + 時間軸控制（效能更好）

把所有動畫 bake 到同一個 FBX 的不同 frame range。

```
=================================================================
  準備工作（在 Blender 中）
=================================================================

  在 Blender 匯出 FBX 前，把所有動畫排在同一條時間軸：

  Frame    0 - 150  : idle_breathe (loop)
  Frame  151 - 210  : wave_hello
  Frame  211 - 280  : happy_reaction
  Frame  281 - 350  : shy_reaction
  Frame  351 - 410  : reach_hand
  Frame  411 - 470  : surprised
  Frame  471 - 530  : angry_pout
  Frame  531 - 590  : blow_kiss
  Frame  591 - 650  : clap_hands

  匯出為一個 FBX 檔案: character_all_anims.fbx


=================================================================
  TouchDesigner 節點
=================================================================

  ┌──────────────────┐
  │ Leap Motion CHOP │
  └────────┬─────────┘
           ▼
  ┌──────────────────┐
  │ Filter CHOP      │
  └────────┬─────────┘
           ▼
  ┌──────────────────┐
  │ Script CHOP      │  ← gesture_recognition.py
  │ 輸出: gesture_id │
  └────────┬─────────┘
           │
           ▼
  ┌────────────────────────────────────────────┐
  │ Script CHOP "frame_mapper"                  │
  │                                            │
  │  根據 gesture_id 輸出對應的 frame range:   │
  │                                            │
  │  gesture_id → start_frame, end_frame, loop │
  │  0 (none)   → 0,   150,  True             │
  │  1 (idle)   → 0,   150,  True             │
  │  2 (wave)   → 151, 210,  False            │
  │  3 (happy)  → 211, 280,  False            │
  │  4 (shy)    → 281, 350,  False            │
  │  ...                                       │
  │                                            │
  │  輸出 channel: "target_frame"              │
  └────────────────┬───────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ Geometry COMP "character"                 │
  │                                          │
  │  內部：                                  │
  │  ┌──────────────────────────────┐        │
  │  │ FBX SOP                      │        │
  │  │ File: character_all_anims.fbx│        │
  │  │                              │        │
  │  │ ★ Animation 參數:           │        │
  │  │   Play Mode: Specify Index   │        │
  │  │   Index ← target_frame      │  ← ★ 關鍵連接
  │  │                              │        │
  │  └──────────────┬───────────────┘        │
  │                 ▼                        │
  │  ┌──────────────────────────────┐        │
  │  │ Material SOP                 │        │
  │  │ (PBR / Phong MAT)           │        │
  │  └──────────────┬───────────────┘        │
  │                 ▼                        │
  │  ┌──────────────────────────────┐        │
  │  │ Out SOP                      │        │
  │  └──────────────────────────────┘        │
  └──────────────────┬───────────────────────┘
                     │
                     ▼
  ┌──────────────────────────────────────────┐
  │ Camera COMP "pov_camera"                  │
  │ Position: (0, 1.2, 1.5)                  │
  │ Look At: character                        │
  │ FOV: 65                                  │
  └──────────────────┬───────────────────────┘
                     │
  ┌──────────────────┐
  │ Light COMP       │  Key light
  │ (Directional)    │
  └──────────────────┘
  ┌──────────────────┐
  │ Light COMP       │  Fill light
  │ (Point)          │
  └──────────────────┘
                     │
                     ▼
  ┌──────────────────────────────────────────┐
  │ Render TOP "main_render"                  │
  │ Resolution: 1920 × 1080                  │
  │ Camera: pov_camera                        │
  │ Geometry: character                       │
  │ Lights: *                                │
  └──────────────────┬───────────────────────┘
                     │
                     ▼
              (接續後處理管線)
```

---

## 方案 B 的 Frame Mapper 腳本

```python
# frame_mapper.py — Script CHOP
# 根據 gesture_id 控制 FBX 動畫播放位置

CLIP_RANGES = {
    0: (0,   150, True),    # none → idle loop
    1: (0,   150, True),    # idle → idle loop
    2: (151, 210, False),   # wave
    3: (211, 280, False),   # happy
    4: (281, 350, False),   # shy
    5: (351, 410, False),   # reach
    6: (411, 470, False),   # surprised
    7: (471, 530, False),   # angry
    8: (531, 590, False),   # love
    9: (591, 650, False),   # clap
}

_current_clip = 0
_current_frame = 0.0
_blending = False
_blend_progress = 0.0
_prev_frame = 0.0

BLEND_SPEED = 5.0  # frames per second for crossfade

def onCook(scriptOp):
    global _current_clip, _current_frame, _blending, _blend_progress, _prev_frame

    gesture_chop = op('gesture_out')
    if gesture_chop is None:
        return

    gesture_id = int(gesture_chop['gesture_id'])
    dt = 1.0 / me.time.rate

    # Clip changed?
    if gesture_id != _current_clip:
        _prev_frame = _current_frame
        _current_clip = gesture_id
        start, end, loop = CLIP_RANGES.get(gesture_id, (0, 150, True))
        _current_frame = float(start)
        _blending = True
        _blend_progress = 0.0

    # Advance frame within current clip range
    start, end, loop = CLIP_RANGES.get(_current_clip, (0, 150, True))
    _current_frame += me.time.rate * dt

    if _current_frame > end:
        if loop:
            _current_frame = start
        else:
            _current_frame = end
            # 非 loop 動畫播完後回到 idle
            _current_clip = 1
            _current_frame = 0.0

    # Blend between previous and current frame
    if _blending:
        _blend_progress += BLEND_SPEED * dt
        if _blend_progress >= 1.0:
            _blending = False
            _blend_progress = 1.0
        output_frame = _prev_frame + (_current_frame - _prev_frame) * _blend_progress
    else:
        output_frame = _current_frame

    scriptOp.clear()
    target = scriptOp.appendChan('target_frame')
    target[0] = output_frame

    clip_chan = scriptOp.appendChan('current_clip')
    clip_chan[0] = _current_clip

    is_loop = scriptOp.appendChan('is_looping')
    is_loop[0] = 1.0 if CLIP_RANGES.get(_current_clip, (0,0,True))[2] else 0.0
```

---

## 後處理 + 輸出管線（兩個方案共用）

```
  ┌──────────────────────────────────────────┐
  │ Render TOP (from above)                   │
  └────────────────┬─────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ Bloom TOP                                 │
  │ Size: 0.3  │  Intensity: 0.4             │
  └────────────────┬─────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ Level TOP                                 │
  │ Brightness: 1.05  │  Gamma: 0.95         │
  └────────────────┬─────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ Composite TOP                             │
  │                                          │
  │  輸入 0: 渲染畫面（上方管線）              │
  │  輸入 1: UI 覆蓋（手勢名稱 Text TOP）     │
  │  輸入 2: 粒子特效（可選）                  │
  │                                          │
  │  Operation: Over                          │
  └────────────────┬─────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ Fit TOP                                   │
  │ Resolution: 符合輸出裝置                   │
  └────────────────┬─────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ Window COMP                               │
  │ 全螢幕 或 指定螢幕輸出                     │
  └──────────────────────────────────────────┘
```

---

## 視線追蹤（角色看向手的位置）

```
  ┌──────────────────┐
  │ gesture_out      │
  │ (Null CHOP)      │
  │ channels:        │
  │  palm_x/y/z      │
  └────────┬─────────┘
           │
           ▼
  ┌──────────────────────────────────────────┐
  │ Math CHOP "look_remap"                    │
  │                                          │
  │  將 palm 座標映射到 3D 世界座標：         │
  │  palm_x (0~1) → world_x (-1 ~ 1)        │
  │  palm_y (0~1) → world_y (0.5 ~ 2.0)     │
  │  palm_z        → world_z (0.5 ~ 2.0)    │
  └────────────────┬─────────────────────────┘
                   │
                   ▼
  ┌──────────────────────────────────────────┐
  │ 方式一：控制角色頭部骨骼                   │
  │                                          │
  │ 用 CHOP Export 將 world_x/y/z 連接到     │
  │ Geometry COMP 內的骨骼旋轉參數             │
  │ (Head bone rx/ry/rz)                     │
  └──────────────────────────────────────────┘

  ┌──────────────────────────────────────────┐
  │ 方式二：控制角色整體朝向                   │
  │                                          │
  │ 用 CHOP Export 將 world_x/y 連接到       │
  │ Geometry COMP 的 Rotate 參數              │
  │ (ry = world_x, rx = world_y)             │
  └──────────────────────────────────────────┘
```

---

## 建議使用方案

| 情境 | 推薦方案 |
|------|----------|
| 動畫數量少（< 5 個） | **方案 A**（多 FBX + Switch） |
| 動畫數量多（5+ 個） | **方案 B**（單 FBX + frame range） |
| 需要即時混合/過渡 | **方案 B**（可控制 blend） |
| 每個 clip 材質不同 | **方案 A**（各自獨立材質） |
| 追求最佳效能 | **方案 B**（只載入一個模型） |

---

## TouchDesigner 建立步驟（方案 B，推薦）

1. **新增 Leap Motion CHOP** → 連接控制器
2. **新增 Filter CHOP** → 連接到 Leap Motion
3. **新增 Script CHOP** → 貼入 gesture_recognition.py
4. **新增 Null CHOP** "gesture_out" → 連接到 Script CHOP
5. **新增 Script CHOP** "frame_mapper" → 貼入 frame_mapper.py
6. **新增 Geometry COMP** → 內部放 FBX SOP（載入你的角色 FBX）
7. **FBX SOP 的 Index 參數** → 用 expression: `op('frame_mapper')['target_frame']`
8. **新增 Camera COMP** → 設定 POV 視角
9. **新增 Light COMP** × 2（主光 + 補光）
10. **新增 Render TOP** → 指定 Camera 和 Geometry
11. **新增 Bloom TOP + Level TOP** → 後處理
12. **新增 Window COMP** → 全螢幕輸出
