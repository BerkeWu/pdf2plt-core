# pdf2plt-core

PDF（拼接打印的纸样）→ 1:1 PLT 的还原核心，JavaScript（pdf.js 渲染）。当前版本对应网页工具 v0.5.2。

- `core/p2p_*.js`：渲染后的预处理 / 去页码与店标等重复内容 / 标签版式（“行-列”）/ 拼接匹配 / 轮廓追踪
- `core/pltwrite.js`：写 PLT；`core/layout.js`、`core/plt.js`：PLT 相关通用代码
- `tests/`：端到端与评测脚本（需先 `npm install`）
- `tools/sync_core.py`：把 core 同步到网页工具（uni-app）用的脚本。网页工具暂不与本仓库共用，各自维护。

## C++ 版（Windows 软件使用）

- `cpp/p2p.h|p2p.cpp|p2p_prep.cpp`：与 JS 核心逐函数对应的 C++17 移植（不依赖 Qt）。输入页面位图，输出折线/PLT。
- `qt/p2p_qtpdf.*`：用 Qt PDF（pdfium）渲染页面并提取页码文字；渲染灰度按 pdf.js 校准（gamma 1.2）。
- `tests/p2p_dump_test.cpp`：读 `tests/dump_pages.js` 导出的 pdf.js 位图，与 JS 输出逐字节比对（样例 a.pdf：完全一致）。
- `tests/p2p_pdf_test.cpp`：PDF → Qt PDF → C++ 核心 → PLT 端到端；`tests/cmp_plt.py` 比较两份 PLT 的线条重合度。
- JS 仍是参考实现，改算法时两边同步。
