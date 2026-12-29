# 栈桥骑手报名 · H5 评审工程

用七项虚构资料走完报名、询问政策、预约、改约、取消和撤回。React 手机页和 FastAPI 接口桩同源运行。页面不承担真实应聘或录用。试用时只选界面提供的示例。所有站点、数量、路线和政策均为虚构。

## 启动

在可访问依赖仓库的环境中准备 Docker 和 Compose 插件，在工程根目录运行以下命令。

```sh
docker compose up
```

打开 [本机海报入口](http://127.0.0.1:8187/?source_channel=poster)。首次构建会下载公开镜像和依赖。仅绑定回环网卡。PostgreSQL 与 Valkey 不映射主机端口。初始化服务在隔离卷创建随机凭据。首次运行后保留配套的卷，避免只替换部分凭据。该版本只用于本机联调。

也可以在 Python 3.12 的隔离环境、Node 24 和 pnpm 11.25.0 下运行内存版。这个模式在进程退出时丢弃模拟记录。

```sh
python3 -m pip install -r api/requirements.txt
pnpm --dir web install --frozen-lockfile --ignore-scripts --config.auto-install-peers=false
pnpm --dir web run build
python3 -m uvicorn main:app --app-dir api --host 127.0.0.1 --port 8187 --no-access-log
```

## 从头试一遍

1. 首页不勾选同意，按钮不可用。电话出口只显示模拟分机。再勾选同意，使用当前版本和设备时间开始。
2. 选择「1998 年 6 月」「白帆路」「兼职」。断网 10 秒，重新联网、刷新，进度仍为 3/7。可询问「收入怎么算」，检查来源和演示声明。
3. 选择自备车辆、下周、第一次尝试、办理中。进入三个站点，选时段，检查面试结果、改约及取消。导航为虚构街区示意。模拟拨号不发起真实通话。
4. 点顶部人物图标更正资料、下载副本。点「转人工」后，自动问答暂停。点击继续即可恢复。撤回后删除服务端模拟会话、资料、历史与前端会话标识。选择未满 18 岁也会终止并删除本次演示。
5. 离线语音需要浏览器有本机识别能力并已准备中文语言包。缺任一条件自动提示改用文字。转写结果需再次确认。演示不申请联网转写，也不保存录音。

## 自动检查

需要 Node 24、pnpm 11.25.0 和可运行 Chromium 的本机环境。在没有已安装浏览器的情况下，脚本会让 Playwright 安装其指定的 Chromium。已有兼容浏览器可用 CHROME_PATH 指定可执行文件。

```sh
bash checks/all.sh
```

脚本启动 Compose 并等待就绪，再跑契约、浏览器流程、语音模拟和性能测试。测试只向回环地址发请求。准备好内存版或原生数据库版后，可以改用以下命令。主机 Python 需在对应虚拟环境中。

```sh
RUN_NATIVE=1 APP_ROOT=http://127.0.0.1:8187 bash checks/all.sh
```

[接口说明](docs/integration.md) · [验证记录](docs/verification.md) · [依赖与许可](docs/dependencies.md) · [OpenAPI](docs/openapi.json)

## 评审边界

- 只实现求职者 H5，任务 1、3、5 的服务用本地接口桩代替。没有生产数据、真实模型请求、真实接线、站点导航服务、真实名额调度或微信小程序。没有对人做录用或淘汰决定。
- 演示需要人工确认后才能接入真实站点与真实政策。数据、会话和事件接收均为单进程测试设计，未进行生产安全认证。
- 由 Tally Desk AI 使用 OpenAI Codex 辅助开发。页面、演示文案、自绘单车、路线和站点均为新创作。没有使用在先客户资料。此版本仅供技术评审，授权及后续交付依据另行确认的订单。
- 已在原生环境运行。Docker Compose 仅核验了配置。FastAPI 所需的 typing-extensions 使用 PSF-2.0 许可，须由接收方确认能否作为 Python 运行支持依赖接受。

