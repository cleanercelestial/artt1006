# 環境設定指南

## 1. 軟體安裝

### Character Creator 4
1. 從 [Reallusion 官網](https://www.reallusion.com/character-creator/) 下載安裝
2. 啟動後確認授權

### Blender 4.x
1. 從 [blender.org](https://www.blender.org/download/) 下載
2. 安裝 **CC/iC Blender Tools** 插件：
   - 從 [GitHub](https://github.com/soupday/cc_blender_tools) 下載 zip
   - Blender → Edit → Preferences → Add-ons → Install → 選擇 zip
   - 啟用 `CC/iC Blender Tools`

### Unreal Engine 5
1. 安裝 Epic Games Launcher
2. 安裝 UE 5.3 或 5.4
3. 啟用必要 Plugins：
   - **Ultraleap Tracking**：從 Marketplace 或 [GitHub](https://github.com/ultraleap/UnrealPlugin) 安裝
   - **OSC Plugin**：UE5 內建，Edit → Plugins → 搜尋 "OSC"
   - **Spout Plugin**（選用）：從 [GitHub](https://github.com/AgoraIO-Extensions/Spout-UE) 取得

### TouchDesigner
1. 從 [derivative.ca](https://derivative.ca/download) 下載安裝
2. 確認版本支援 Leap Motion CHOP（2024.x 以上）

### Ultraleap SDK
1. 從 [Ultraleap 官網](https://developer.leapmotion.com/) 下載 Gemini SDK
2. 安裝後執行 Ultraleap Tracking Service
3. 使用 Ultraleap Visualizer 確認硬體連接正常

---

## 2. UE5 專案建立

```
步驟：
1. 新建專案 → Games → Blank → C++ 或 Blueprint
2. 專案設定：
   - Project Settings → Rendering:
     - Global Illumination: Lumen
     - Reflections: Lumen
     - Hardware Ray Tracing: 依 GPU 決定
   - Project Settings → Plugins:
     - 啟用 Ultraleap, OSC
3. 建立資料夾結構：
   Content/
   ├── Characters/
   │   ├── Meshes/
   │   ├── Materials/
   │   └── Animations/
   ├── Blueprints/
   │   ├── BP_CompanionCharacter
   │   ├── BP_GestureController
   │   └── BP_POVCamera
   └── Maps/
       └── MainInteractionMap
```

---

## 3. Leap Motion 在 UE5 中的設定

1. 將 Leap Motion Controller 放置在桌面上（或安裝在 VR 頭顯）
2. 確認 Ultraleap Tracking Service 正在運行
3. 在 UE5 場景中：
   - 新增 `Ultraleap Tracking Component` 到 GameMode 或 Pawn
   - 設定 Tracking Mode：`Desktop`（桌面模式）或 `HMD`（VR 模式）
4. 在 Blueprint 中讀取手部資料：
   - `Get Tracking Data` → 取得左右手 Frame
   - `Get Hand` → 取得手掌位置、旋轉、手指資料

---

## 4. TouchDesigner 專案設定

```
建立步驟：
1. 開啟 TouchDesigner → 新專案
2. 建立以下 Container：
   ├── /project1/LeapInput      (Leap Motion 輸入)
   ├── /project1/GestureLogic   (手勢辨識)
   ├── /project1/OSCBridge      (OSC 通訊)
   ├── /project1/VisualFX       (視覺效果)
   └── /project1/Output         (輸出管理)

3. LeapInput Container：
   - Leap Motion CHOP → Filter CHOP → Null CHOP (out)

4. GestureLogic Container：
   - In CHOP (from LeapInput) → Script CHOP (gesture_recognition.py)
   - → Null CHOP (out)

5. OSCBridge Container：
   - CHOP Execute DAT (監聽 GestureLogic 輸出)
   - OSC Out CHOP (傳送到 UE5, port 9000)
   - OSC In DAT (接收 UE5 回傳, port 9001)

6. VisualFX Container：
   - Spout In TOP (接收 UE5 渲染畫面)
   - → Level TOP → Bloom TOP → Composite TOP
   - → Fit TOP → Null TOP (out)

7. Output Container：
   - In TOP (from VisualFX) → Window COMP
```

---

## 5. Spout 連接設定（UE5 → TouchDesigner）

### UE5 端
1. 在關卡中新增 `Spout Sender` Actor
2. 設定輸出名稱，例如 `UE5_CompanionRender`
3. 選擇要傳送的 Render Target

### TouchDesigner 端
1. 新增 `Spout In TOP`
2. 在參數中選擇 `UE5_CompanionRender`
3. 確認畫面正常接收

---

## 6. OSC 通訊設定

### TouchDesigner → UE5
- TouchDesigner: OSC Out CHOP
  - Network Address: `127.0.0.1`
  - Port: `9000`
- UE5: Blueprint 中使用 OSC Server
  - Listen Port: `9000`

### UE5 → TouchDesigner
- UE5: Blueprint 中使用 OSC Client
  - Target: `127.0.0.1:9001`
- TouchDesigner: OSC In DAT
  - Port: `9001`

---

## 7. 測試流程

1. **Step 1** — 確認 Leap Motion 硬體正常（Ultraleap Visualizer）
2. **Step 2** — 在 TouchDesigner 中確認 Leap Motion CHOP 有資料
3. **Step 3** — 測試手勢辨識腳本輸出正確
4. **Step 4** — 啟動 UE5，確認 OSC 接收正常
5. **Step 5** — 確認 Spout 畫面傳輸正常
6. **Step 6** — 全流程測試：手勢 → 辨識 → 動畫觸發 → 畫面輸出
