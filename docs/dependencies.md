# 依赖说明

工程使用 React、React DOM 和 scheduler，均为 MIT。前端构建使用 esbuild，许可为 MIT。浏览器测试用 Playwright，许可为 Apache-2.0。版本见 web/package.json 和 web/pnpm-lock.yaml，未打包 node_modules 或浏览器。

后端运行包的锁定版本和本机读取的许可列在 [python.csv](python.csv)。FastAPI、Pydantic 和 Starlette 的版本要求涉及 typing-extensions，本次使用的 4.16.0 标注 PSF-2.0。该项需要接收方确认是否作为 Python 运行支持组件接受。其余锁定 Python 包的声明为 MIT、BSD 或 Apache-2.0。

PostgreSQL 与 Valkey 属于独立运行服务，镜像通过 Compose 取得。本包不分发第三方二进制文件、容器镜像、运行时或虚拟环境。操作系统基础包及镜像内的间接组件没有完成逐件授权核对。正式采用前仍需按部署环境复核。

页面中的单车、站点示意图和线条图标为新绘制，未引用商业图库或在线字体。
