# 课程汇报 HTML

双击 [index.html](index.html) 可在浏览器离线播放。复制或分发时保留整个 `report/` 目录，CSS、脚本、实验数据和 SVG 使用相对路径。最后一页的复跑说明与协议源文档指向仓库内的相邻目录。

| 操作 | 快捷键 |
| --- | --- |
| 上一页或上一步 | ← / Page Up |
| 下一页或下一步 | → / Page Down / 空格 |
| 首页、末页 | Home / End |
| 打开目录 | O |
| 切换全屏 | F |

履约流程页支持点击步骤和自动播放。随机投影页可切换二元挑战，计时页可切换投影轮数，漏检率页可查看置信区间。打印时每张幻灯片单独成页。

实验数据取自 `../demo/results-windows-amd64.json`。更新原始结果后，在仓库根目录运行下面的命令同步 HTML 的数据文件。

```sh
node -e "const fs = require('node:fs'); fs.writeFileSync('report/assets/benchmark.js', 'window.benchmarkData = ' + fs.readFileSync('demo/results-windows-amd64.json', 'utf8').trim() + ';\n')"
```

图标来源 [Lucide](https://lucide.dev/icons/)，许可见 [LICENSE.txt](assets/icons/LICENSE.txt)。
