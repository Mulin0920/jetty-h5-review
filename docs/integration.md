# 会话和联调

浏览器与 API 同源，所有业务请求以 /api/v1 开头。适配器在 web/service.jsx。服务返回 JSON，错误字段固定为 code、message。OpenAPI 路径在 /api/v1/openapi.json。

## 创建与恢复

POST /agent/sessions 需要 consent 为 true、consent_version 为 DEMO-1.2、带时区且在服务端五分钟内的 consent_at，以及 source_channel。支持 direct、poster、qr、share、campus、event 和 referral。前端把其他来源归为 direct，防止把自由填写内容当成渠道入库。

201 响应正文只含 session_id。会话凭据由响应头 X-Session-Token 单独返回。此后请求带同名请求头，路径参数 id 是 session_id。sessionStorage 只保存会话标识和凭据。刷新及网络恢复时从 GET /agent/sessions/{id} 回读。当前标签页没有本地报名信息副本。下载到文件系统的副本由试用者保管。

## 联调边界

- POST /agent/sessions/{id}/messages 接收 text，返回 reply、quick_replies、progress 和 actions。报名阶段记录出生年月、意向区域、工作类型、是否自备车、可到岗时间、配送经验与健康证状态。has_ebike 值为 null 也可表示已回答，进度以 fields 为准。模拟政策来自 api/journey.py 的 POLICY。只接受固定输入，未知内容不写入历史。
- 首次收到 show_stations 后展示合成站点。POST /bookings/{id} 使用 station_id 与带时区的 slot_start。改约时增加 previous_id。DELETE /bookings/{id}/{bid} 取消预约。时段和距离为演示值，未接入真实地图。
- PATCH /rights/{id} 只修改已填字段。GET /rights/{id}/copy 导出当前合成记录。DELETE /rights/{id} 要求 confirm 为 true。服务删除记录及关联缓存。前端删除当前标签页的会话。外部下载副本不受影响。
- 提交「转人工」后状态为 handoff。POST /rights/{id}/resume 恢复。遇到未成年人选项则返回 end_minor 并删除本次记录。系统不会代为联系人工客服。
- 变更请求附带 If-Match 版本序号和 X-Request-Id。当前进程内按锁执行更新，重复上一操作返回当前状态。旧版本得到 409，前端回读。中断期间禁用写入，未确认的操作需在恢复后重试。
- 服务端只存会话令牌的摘要。PostgreSQL 16 保存 7 天有效的合成会话，过期读取立即失效，另按分钟清理。Valkey 7.2 保存对应的存活标记。内存模式无需这两个进程。不要把本地桩用于多实例生产部署。
- 六类事件进入本机模拟发件箱，按 HMAC-SHA256 签名并在本地校验，不对外发送。保险箱两个接口仅供内部样本测试。没有 JETTY_LOCAL_FIXTURE_KEY 时默认关闭。只接受固定的模拟值和模拟查阅理由，演示访问审计限当前进程。
- 替换为真实接口前需明确会话签发方式、政策版本、站点与时段、拨号及导航实现、同意文案、数据留存和删除依据。没有默认模型服务地址，不会把个人资料发给大模型。

