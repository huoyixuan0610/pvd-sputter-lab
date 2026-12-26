# SP 300 · 直流磁控溅射与薄膜诊断实训台

[进入三维整机](https://huoyixuan0610.github.io/pvd-sputter-lab/)　[看一次误修与复验](https://huoyixuan0610.github.io/pvd-sputter-lab/#replay)　[八节操作课](https://huoyixuan0610.github.io/pvd-sputter-lab/#learn)　[六页手册](docs/guide.pdf)　[下载与演示视频](https://github.com/huoyixuan0610/pvd-sputter-lab/releases/tag/v1.0.0)

[![SP 300 剖面，挡板打开，转台旋转，正在进行计时沉积](docs/assets/sputter.png)](https://huoyixuan0610.github.io/pvd-sputter-lab/)

同样是 **81.12 nm** 的九点平均读数，一张片的实际沉积不足，另一张片的膜厚仪读数偏低。先看腔室里的动作和趋势，再用独立证据决定改工艺还是查量具。全部数据来自教学仿真。

## 在整机上完成一张工单

1. 选择标称验证。点“整机”看前开门，再用“腔体剖面”和“泵阀管线”查状态。鼠标拖动旋转、滚轮缩放，在图上点部件查询。手机也可用部件列表。无 WebGL 时进入二维站图。
2. 在操控页按亮起的顺序手动执行装片、关门与冷却、粗抽。试试跳步点火、开门与暂停。暂停冻结仿真时间。点击连续运行可以自动走完当前片。
3. 预溅射和正式沉积时对照挡板、功率、转速与膜厚曲线。开门取片后检查 317 点、标准片及独立监控、转速与计时，最后综合判片。八张工单可分别重开。
4. 运行膜偏薄 B。先选错一次措施，验证异常是否仍被拦截。做对后完成两张独立验证片，每张都要重新装片、抽空、沉积并判片。复演会在人工确认前停下。中止不会代替故障处理。
5. 在记录页查看每张片的曲线，导出事件和逐时信号。保存仅写入当前浏览器，恢复运行中的进度时先暂停。新工单会覆盖当前未保存的练习。

## 三个可单独操作的工程实验

| 实验 | 改变什么 | 怎么核对 |
|---|---|---|
| [真空调压](https://huoyixuan0610.github.io/pvd-sputter-lab/vacuum.html) | 手动调进气、节流，再切到自动稳压 | 两个样本都读 0.500 Pa，查阀位、独立流量和三点辨识 |
| [摆动挡板](https://huoyixuan0610.github.io/pvd-sputter-lab/shutter.html) | 改盘径、止挡和探头位置，扫过整个角度 | 探头移到 Z145，端点都没撞，47.726° 处发生干涉。[尺寸图](docs/cad/BLADE.svg) · [闭合 STEP](docs/cad/BLADE-closed.step) · [打开 STEP](docs/cad/BLADE-open.step) |
| [膜厚量测](https://huoyixuan0610.github.io/pvd-sputter-lab/film.html) | 调整转速、速率、量具或测点布局 | 0.97 nm/s 时九点最低 79.64 nm，317 点最低 75.50 nm。同一张片得到不同判定 |

[![摆动挡板的全行程间隙审查](docs/assets/interference.png)](https://huoyixuan0610.github.io/pvd-sputter-lab/shutter.html)

## 可复查的仿真记录

- [工单汇总](docs/data/orders.csv) 和 [4,439 行时序样本](docs/data/trace.csv) 包括标称、低速率、量具低读、边缘不足、失速、冷却丢失、挡板限位与稳压失败。切断前和切断后信号按原顺序保留，时间可以相同。
- [93 条排障事件](docs/data/replay.csv) 从工单 B 开始，保留首次误修和两张验证片，止于人工放行前。独立工单中没有真实产品。
- [区组与留出实验](docs/data/film-doe.csv)、[独立计算](docs/data/film-oracle.csv)、[量测重复性](docs/data/film-audit.csv)。使用模拟晶圆，不能据此估计量产良率。

## 离线与复跑

完整解压后双击 `docs/index.html`。无需登录、网络或服务器。要改动参数并复核，在仓库根目录使用 [复现说明](VALIDATION.md)。另见 [工程报告](https://huoyixuan0610.github.io/pvd-sputter-lab/report.html)、[真空与时序](engineering/MACHINE.md)、[机械计算](engineering/BLADE.md) 及 [膜厚算法](engineering/FILM.md)。

项目使用 AI 辅助开发。整机为原创教学布局，CAD 仅为挡板关键实体。气路、放电、隔离和处置均已简化，未连接真实设备，不提供实际生产参数、安全认证或现场操作说明。三维渲染使用本地 [Three.js r160 · MIT](docs/assets/THREE-LICENSE.txt)。
