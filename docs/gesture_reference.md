# 手勢辨識參考表

## 手勢定義

| ID | 手勢名稱 | 動作描述 | 觸發動畫 | 情緒 |
|----|----------|----------|----------|------|
| 0 | `none` | 無手偵測 | `idle_breathe` | neutral |
| 1 | `idle` | 手在範圍內但無動作 | `idle_breathe` | neutral |
| 2 | `wave_hello` | 手掌張開左右揮動 | `wave_hello` | friendly |
| 3 | `happy_reaction` | 手掌張開靜止 | `happy_reaction` | happy |
| 4 | `shy_reaction` | 手半握靜止 | `shy_reaction` | shy |
| 5 | `reach_hand` | 手掌向前推出 | `reach_hand` | curious |
| 6 | `angry_pout` | 握拳 | `angry_pout` | upset |
| 7 | `blow_kiss` | 拇指食指捏合 | `blow_kiss` | love |
| 8 | `clap_hands` | 雙手拍合 | `clap_hands` | excited |
| 9 | `surprised` | 手快速上舉 | `surprised` | surprised |
| 10 | `nod_yes` | （保留：點頭，需 head tracking） | `nod_yes` | — |
| 11 | `shake_no` | （保留：搖頭，需 head tracking） | `shake_no` | — |

## 辨識參數

| 參數 | 預設值 | 說明 |
|------|--------|------|
| `WAVE_SPEED_THRESHOLD` | 0.35 | 揮手觸發的最低水平速度 |
| `GRAB_THRESHOLD` | 0.80 | 握拳判定的 grab_strength 閾值 |
| `PINCH_THRESHOLD` | 0.80 | 捏合判定的 pinch_strength 閾值 |
| `PUSH_VELOCITY_THRESHOLD` | 0.30 | 推手觸發的最低 Z 軸速度 |
| `STILL_SPEED_THRESHOLD` | 0.10 | 靜止判定的最高速度 |
| `CLAP_DISTANCE_THRESHOLD` | 0.06 | 拍手判定的雙手最大距離 |
| `NO_HAND_TIMEOUT_FRAMES` | 180 | 無手偵測後回到 none 的幀數 |
| `HOLD_FRAMES_REQUIRED` | 6 | 手勢需持續的最低幀數 |
| `COOLDOWN_FRAMES` | 15 | 手勢切換的冷卻幀數 |

## OSC 訊息格式

### TouchDesigner → UE5 (Port 9000)

| 位址 | 參數 | 範例 |
|------|------|------|
| `/companion/gesture` | `<name> <confidence>` | `/companion/gesture "wave_hello" 0.85` |
| `/companion/animation` | `<clip> <blend_time>` | `/companion/animation "wave_hello" 0.3` |
| `/companion/emotion` | `<emotion>` | `/companion/emotion "happy"` |
| `/companion/lookat` | `<x> <y> <z>` | `/companion/lookat 0.12 0.35 -0.08` |

### UE5 → TouchDesigner (Port 9001)

| 位址 | 參數 | 說明 |
|------|------|------|
| `/companion/state` | `<state_name>` | 角色當前狀態 |
| `/companion/anim_done` | `<clip_name>` | 動畫播放完畢通知 |

## 調校建議

### 靈敏度太高（誤觸發多）
- 提高各 THRESHOLD 值
- 增加 `HOLD_FRAMES_REQUIRED`（例如 6 → 10）
- 增加 `COOLDOWN_FRAMES`（例如 15 → 25）

### 靈敏度太低（反應遲鈍）
- 降低各 THRESHOLD 值
- 減少 `HOLD_FRAMES_REQUIRED`（例如 6 → 3）
- 減少 `COOLDOWN_FRAMES`（例如 15 → 8）

### Leap Motion 追蹤不穩定
- 確認控制器放置在穩定平面
- 避免強烈直射光源
- 手與控制器保持 10-60cm 距離
- 在 Filter CHOP 增加 Lag 值來平滑化
