# pdf2plt-core

PDF（拼接打印的纸样）→ 1:1 PLT 的还原核心，JavaScript（pdf.js 渲染）。当前版本对应网页工具 v0.5.2。

- `core/p2p_*.js`：渲染后的预处理 / 去页码与店标等重复内容 / 标签版式（“行-列”）/ 拼接匹配 / 轮廓追踪
- `core/pltwrite.js`：写 PLT；`core/layout.js`、`core/plt.js`：PLT 相关通用代码
- `tests/`：端到端与评测脚本（需先 `npm install`）
- `tools/sync_core.py`：把 core 同步到网页工具（uni-app）用的脚本。网页工具暂不与本仓库共用，各自维护。

接入 Windows 软件的方式待定（见 app-windows/DEVLOG.md）。
