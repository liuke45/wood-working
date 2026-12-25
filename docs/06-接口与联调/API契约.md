# 木序 API 契约

版本：`/api/v1`　当前实现：`apps/api/muxu_api`。

## 文档入口

接口新增或变更时，按[前后端联调规范](前后端联调规范.md)核对类型、样例、错误、兼容性和真实服务结果。字段单位查[业务术语与数据字典](../02-产品与业务/业务术语与数据字典.md)。

- FastAPI 启动后访问 `/docs` 查看交互式 OpenAPI。
- `/openapi.json` 返回机器可读契约；响应模型和校验规则由 Pydantic 生成。
- API 变更保持 `/api/v1` 向后兼容；破坏性字段变更须升级主版本路径，并同步更新 `apps/web/app/api-client.ts`。

## 认证

`POST /api/v1/auth/register` 与 `POST /api/v1/auth/login` 使用 JSON `{ "email", "password" }`，返回 `{ "access_token", "refresh_token", "token_type": "bearer", "expires_in", "user" }`。需认证接口通过 `Authorization: Bearer <access_token>` 传递 token。`POST /api/v1/auth/refresh` 使用 refresh token 轮换会话，`POST /api/v1/auth/logout` 撤销当前 refresh token。找回密码和邮件验证尚未实现。

## 资源

| 资源 | 路由 | 能力 |
|---|---|---|
| 当前账户 | `GET /api/v1/auth/me` | 验证 token 并取得账户 |
| 木材目录 | `GET /api/v1/catalog/materials` | 公开木材资料、示例单价和来源 |
| 工具目录 | `GET /api/v1/catalog/tools` | 公开工具分类、说明和练习提示 |
| 设计方案 | `/api/v1/projects` | 分页列表、新增、读取、更新、删除 |
| 制作手记 | `/api/v1/notes` | 分页列表、新增、更新、删除 |
| 木工房练习 | `/api/v1/workshop/progress` | 读取或替换去重后的练习步骤 |
| 定制咨询 | `/api/v1/inquiries` | 分页列表、新建咨询并保存提交时的设计参数快照 |
| 客户 | `/api/v1/customers` | 账户隔离的客户资料 CRUD |
| 沟通记录 | `/api/v1/inquiries/{id}/communications` | 查看并追加咨询沟通记录 |
| 内部报价草稿 | `/api/v1/inquiries/{id}/quote` | 保存或读取成本分项、预留比例及总额 |
| 订单 | `/api/v1/orders` | 从已有报价建立订单并记录每次状态变化 |

方案更新需要提交读取时的 `revision`。版本过期返回 `409 Conflict`，避免静默覆盖其他设备上的新版本。所有资源按账户过滤，跨账户访问返回 `404`。

## 设计参数

`data` 复用正式设计器字段：`index`、`kind`、`w`、`d`、`h`、`species`、`shelves`、`joint`、`goal`。尺寸为毫米。旧 `muxu-review-v1` 方案未包含 `kind` 时，服务端依据 `index` 补齐家具类型；数据仍需经字段范围验证。

## 材料库存

`GET /api/v1/stock` 返回当前账户的木材、五金、在库量 `balance`、预留量 `held`、可用量 `available` 和流水 `entries`。可用量等于在库量减预留量。

`POST /api/v1/stock` 接收正整数 `quantity` 和 `action`。首次 `receive` 填写 `kind`、`name`（含规格）、`unit` 与补货提醒线 `minimum`，补货指定 `item_id`。`reserve` 和 `release` 需指定材料和已确认的 `order_id`。超出可用量或该单预留量返回 409。

`PATCH /api/v1/orders/{id}/status` 开工时提交 `{"status":"in_production","batch_issue":true}` 保留预留。省略 `batch_issue` 或传 `false` 时一次性领用全部预留。分批开工后，向 `POST /api/v1/stock` 传 `action=issue`、`item_id`、`order_id` 和正整数 `quantity`。仅制作中可领，每次不得超过该订单该材料剩余预留。转待交付或取消时自动释放剩余预留，与订单阶段同事务写入。原规格退库上限按实领减已退和已裁结清原板数计算。

## 错误

订单从已报价咨询以 `confirmed` 建立，随即锁定报价。允许按 `confirmed → in_production → ready → completed` 前进，完成前可转 `cancelled`。取消后咨询关闭，待交付期间咨询保持制作中。跳级、重复、回退、终态变更与成单后修改报价返回 409。状态与事件在同一事务写入。确认由工作台操作者登记，尚无客户在线签署。

错误响应沿用 FastAPI `detail`：

- `401`：缺少、过期或无效的 Bearer token。
- `404`：资源不存在或不属于当前账户。
- `409`：邮箱重复或方案版本冲突。
- `422`：请求字段和业务取值未通过验证。

报价总额按所有成本分项求和后应用预留比例，并向上取整到整数元。报价属于内部工作草稿，不表示客户已接受或生产结算金额。订单状态变化逐条写入事件记录。

### 余料退库

POST /api/v1/stock 的 return 操作需传 item_id、order_id 和正整数 quantity。按该订单该材料的实领量减原规格累计退库量和已裁原板数校验，超量返回 409。退库增加在库和可用量，预留量不变。

### 建单快照

订单响应的 bill 包含 version、wood、parts 和 hardware。每行零件依次为名称、件数、长、宽、厚（mm）。新订单由服务端从咨询生成，旧订单为 null。排料在浏览器试算，不写库存。

### 库存板材对比与裁切余料

POST /api/v1/stock 的 split 操作关联原板 item_id、order_id，quantity 固定为 1，rest_length、rest_width 为沿原纹向测得的正整数毫米。原板已领数量减去已退和已裁切数量为可退上限。新材料沿用原木种、厚度和单位张。

### 多规格混排与多块余料

库存板材对比中展开混合排料，按全单木件顺纹、3 mm 锯缝、零余量试排。核对库存张数、本单预留、缺件和 CSV 坐标。split 可传 pieces 数组（1–32 块），每块带 x、y、length、width 整数毫米，左上为原点。保留旧单块字段。越界、重叠或满面积拒绝整批；同批同规格合并，原板仅结清一张。

### 排料保存与开料单

POST /api/v1/stock 使用 save_plan 或 reserve_plan，传 order_id、quantity=1、revision（首次 0）。保存时另传 sheets，每板含 item_id、cuts 和可选 defect。cuts 每行含 name、x、y、length、width，缺陷只传矩形坐标与尺寸。均为整数毫米。订单 cut_plan 返回最新 revision、sheets、missing。预留按已存版本补差，版本冲突或库存不足返回 409。

### 订单生产工序

PATCH /api/v1/orders/{id}/status 在制作中可提交 status=in_production 和 entry。revision 为已登记条数，step 为 0–8，action 为 log、finish、redo 或 check，minutes 为新增分钟（0–1440），note 为备注。check 的 checks 须包含尺寸外观、结构稳固、配件包装。订单 work 返回 done、checked 和 entries。

### 订单成本与毛利

迁移至 0009_costs。GET /api/v1/orders/{id}/costs 读取最新流水，PUT 保存订单级单价与费率（金额为整数分，revision 初始 0）。净用量为实领减原规格退库；裁切余料手工抵扣。人工按累计分钟含返工加补录分钟乘时薪，四舍五入至分。报价减总成本为预计毛利，取消单不估收入。实际成本减原五项预算为偏差。核对重复提交返回 409。

### 采购付款与经营支出

GET /api/v1/business/outlays 返回本账户 batches、history、today。POST 提交 id（UUID，重试复用）、day、category、amount（正整数分）、note，采购付款须传 move_id。月报 cash 新增 purchases、expenses、categories、net_flow。

### 订单收付登记

GET /api/v1/orders/{id}/payments 读取账本，POST 追加 revision、kind（定金、进度款、尾款、退款、到期日）、day、amount（分）、note。到期日金额为 0，日期为空清除。按北京时间核对余额，版本冲突或超额返回 409。月报 cash 的 incoming、outgoing、net 单位为分。

### 采购批次与经营月报

POST /api/v1/stock 的 receive 支持 supplier、batch 和 unit_price（整数分，可省略）。库存流水 purchase 返回采购信息。GET /api/v1/business/monthly?month=2026-12 按当前账户完工订单汇总：revenue 是报价总额，profit 和 materials 仅含已核算订单，金额为分；usage 按单位汇总净用量，reworked 为发生返工的订单数。

### 对账与月报 0013_finance

GET /api/v1/business/finance 查看资金、到期和变更记录；POST 携带 revision、action（账户、归属、应付日、退款、冲销）、target、account、amount（分）、day、note。历史及新增收支默认记入默认账户。期初在全部流水前生效。原日冲销须填写原因；供应商退回货款恢复应付。展开工作台对账查看逾期及七天提醒。导出月报 CSV，核对账户月末合计减月初合计等于净现金流，包含供应商退款。
