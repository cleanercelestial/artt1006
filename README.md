# POV Virtual Companion — ARTT1006

使用 3D 動畫角色 + 手勢追蹤的 POV 虛擬伴侶互動原型。

## 快速啟動（Prototype）

```bash
cd prototype
npx serve -l 3000 --cors
```

打開瀏覽器前往 **http://localhost:3000**

### 需求
- 有 webcam 的電腦（手部追蹤用）
- 現代瀏覽器（Chrome / Edge 建議）
- Node.js（用於啟動本地伺服器）

### 操作方式
- **攝影機手勢**：伸出手，系統會自動辨識手勢並觸發角色反應
- **鍵盤**：按 `1`-`8` 手動切換手勢（不需要攝影機也能用）
- **滑鼠**：角色眼睛會跟隨滑鼠位置

| 按鍵 | 手勢 | 角色反應 |
|------|------|----------|
| `1` | 待機 | 溫柔浮動 |
| `2` | 揮手 | 搖擺打招呼 |
| `3` | 開心 | 彈跳微笑 |
| `4` | 害羞 | 縮小臉紅 |
| `5` | 伸手 | 前傾靠近 |
| `6` | 驚訝 | 彈起睜大眼 |
| `7` | 生氣 | 抖動皺眉 |
| `8` | 愛心 | 側頭微笑 |

## 技術架構

```
Character Creator 4 → Blender → Unreal Engine 5 → TouchDesigner
       (建模)        (動畫)      (即時渲染)      (手勢追蹤/後處理)
```

詳細規劃請見 [PROJECT_PLAN.md](PROJECT_PLAN.md)

## 專案結構

```
├── prototype/          ← Web 原型（可直接運行）
├── touchdesigner/      ← TouchDesigner 腳本
├── ue5/                ← UE5 Blueprint 架構參考
├── docs/               ← 設定指南與手勢參考
└── PROJECT_PLAN.md     ← 完整專案規劃
```
