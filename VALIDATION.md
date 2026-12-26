# 从离线包复跑

到仓库根目录，能看到 docs、engineering、tests 和 README.md 后再执行命令。只看界面可直接打开 docs/index.html。无需设备或账户。开发验收使用 Node.js 24、Python 3.12 / 3.14 和带 WebGL 的 Edge。

## 控制与机械

```sh
node tests/control.cjs
node tests/vacuum.cjs
node tests/blade.cjs
node tests/film.cjs
node tests/ledger.cjs
```

前四个测试没有额外依赖。控制器回归核对 8 张工单的自动与手动路径、12 处中止、7 张问题工单中止后的原故障、缺失证据、误修及复验。压力试验检查解析瞬态、手动/自动、同压不同流量和三点反演。挡板独立离散扫描配合 12000 组公差扰动，膜厚轨迹与独立数值积分比对。最后一条重写 docs/data 下的 orders、trace 与 replay 三张 CSV，应输出 93 个事件和 4439 条样本。

## 重建薄膜结果与机械文件

```sh
python -B engineering/film_audit.py
node tests/film.cjs
```

仅用标准库。重写 film 前缀的三张 CSV 和页面统计。最坏厚度偏差应小于 0.00001 nm，仅表示两个数值算法的一致性。若有超差，确认先再生成文件，检查转角、单位和积分路径。

可选的 CAD 重建请在单独的 Python 3.12 环境中运行。脚本会重写 docs/cad 中的 STEP。实际环境、几何内核和换行格式可能影响字节结果，先检查几何断言。

```sh
python -m pip install cadquery==2.8.0
python -B engineering/blade.py
```

应读回两种位置各七个有效实体，临界反例在 47.726° 左右，交叠体积约 482.02 mm³。复核 [机械边界](engineering/BLADE.md)。

## 浏览器

可用已有 Playwright 或在本地项目副本执行 `npm install --no-save --package-lock=false playwright`。默认已安装 Microsoft Edge。也可安装 Playwright 的 Chromium 并将 WL_CHANNEL 设为 chromium。测试需要浏览器支持 WebGL，另含二维降级用例。

```sh
node tests/screen.cjs
```

应依次出现三组 PASS。脚本默认以离线文件方式加载，切换机台镜头、尝试越步、恢复暂停状态、导出日志、验证复演等待签核，并在移动宽度打开三个专题和工程报告。若停在启动阶段，核对 Edge 和 Playwright 是否可用。若 WebGL 不可用，可在普通浏览器切换二维图完成操作，但这不能算作三维测试通过。

## 判断证据

可在工单 B 的第 1 片核对标准片低读、错误措施、隔离和第 2、3 片独立复验。满屏曲线或一次成功运行不足以判断整机通过。事件序列与每片履历应能解释拒绝放行的原因。教学程序未连接实机，等待人工确认是本例设计的终点。
