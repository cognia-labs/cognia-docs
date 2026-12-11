---
title: "0256 — Provider 凭证离开设置行"
description: "每个 Provider 配置行携带的凭证在设置持久化边界处被拆分出去，按数据库维度保存在平台密钥存储中（桌面端 OS Keyring、移动端 Keychain/Keystore、Web 端 Browser Vault 或设备密钥包装的 IndexedDB、无头 Host 的服务存储）。持久化的 settings 行仅保留指针与版本号，读取时再合并回内存，使所有同步读取方继续看到完整的 Provider 配置行。"
---

# ADR 0256 — Provider 凭证离开设置行

**Status:** Accepted
**Date:** 2026-11-15

**Related:**
- [ADR-0215](./0215-one-person-one-encrypted-sync-space-many-writable-hosts) §7：“BYOK 密钥率先移出明文 `settings` 行”。本 ADR 即为该步骤；跨设备密钥同步仍在范围之外。
- [ADR-0067](./0067-src-tauri-crate-decomposition-and-build-speed)：桌面端 `secret_store_*` 命令背后的 `cognia-secrets` crate。
- [ADR-0224](./0224-an-always-on-host-is-a-peer-the-user-brings)：Host 密封的 Provider 密钥（`lib/host-secrets/`）是独立来源，保持不变。

**Evidence:** 审计报告 `docs/evidence/2026-11-14-provider-configuration-mode-audit.md` 发现项 F2。提交 `45b57790de` 使验证指纹不再包含凭证（contract v3），并添加了 schema 感知投影 `packages/provider-types/src/provider-secrets.ts`。

## 背景

`saveSettings`（`lib/db/settings.ts`）将整个 `AppSettings` 单例写入 Dexie 的 `settings` 表。该行以明文保存所有 Provider 凭证：

- `providerSettings[*]` 与 `customProviders[*]`：`apiKey`、`apiKeys` 池、`apiKeyUsageStats`（以原始密钥为键）、`oauthRefreshToken`、含凭证的 `customHeaders`、Bedrock `apiKey` / `accessKeyId` / `secretAccessKey` / `sessionToken`、OpenRouter `provisioningApiKey` 与 `byokKeys`、CLIProxyAPI `managementKey`，以及 `providerSpecificParams` / `advancedParams` 中类似凭证的字段；
- 历史顶层字段 `apiKey`。

该表归类为 `metadata-only`，因此账号内容加密中间件不会对其进行加密。而大量调用方会从内存设置中同步读取密钥（`createProviderSettingsSnapshot`、`resolveFeatureProvider`、`getActiveCredential`），不可能在不重写全部调用方的情况下将每次读取改为异步查询。

塑造本决策的约束：

- **三端外壳加无头 Host。** Web 端没有 OS Keyring，且可能在未解锁 Browser Vault 时运行；现有 `BrowserVaultStore` 会退回到进程内存，刷新即丢失密钥。
- **settings 数据库按账号与运行时目标隔离。** 两个数据库绝不能意外共享密钥，且迁移会把记录复制到新库名后再删除旧库。
- **浮层窗口**（桌宠、划词工具栏、托盘面板、聊天副窗等）无法调用 `secret_store_*`，且都不读取 Provider 凭证。
- **多个直接写库方** 会读出行后修改单个字段再写回（桌宠包、孪生脱敏密钥、订阅生命周期、账号同步应用器、备份恢复）。

## 决策

### 1. 在持久化边界拆分，在读取时合并

只有 `getSettings` 和 `saveSettings` 知道凭证是分离存储的。`getSettings` 返回的内存 `AppSettings` 与以往一样完整，因此 settings store 与所有同步读取方无需修改。

- `splitProviderSecrets` / `joinProviderSecrets`（`packages/provider-types/src/provider-secrets.ts`）使用与 `stripProviderSecrets` 相同的字段清单，将单条 Provider 记录拆分为公开行与稀疏凭证记录。`stripProviderSecrets` 改建在拆分之上，因此新增凭证字段只需在一处声明即可同时覆盖导出与持久化。拆分后再合并可无损还原原始行。
- `lib/settings/provider-secret-split.ts` 将该拆分应用到设置单例（内置映射、自定义列表、顶层 `apiKey`）。它会先升级 v2 验证指纹，因为 v2 指纹内嵌原始密钥，必须在密钥仍在时重写。
- 验证状态、v3 指纹与 `currentKeyIndex` 不属于密钥，继续留在设置行中。

### 2. 每个设置数据库对应一个密钥 Blob

`lib/settings/provider-secret-store.ts` 按 Dexie 数据库名保存一份 JSON Blob，命名空间为 `cognia-provider-secrets`，条目键为数据库名。Blob 结构为 `{ v: 1, db, rev, apiKey?, providerSettings, customProviders }`。

| 运行外壳 | 后端 |
| ----- | ------- |
| Tauri 桌面端（主窗口） | `createLocalKeyringStore`：当前进程的 `secret_store_*` 命令，绝不走远端路由传输 |
| 无头 Host | `createKeyringStore`：经由 companion RPC 访问服务级密钥存储 |
| Capacitor 移动端 | `createKeyringStore`：iOS Keychain / Android Keystore |
| Web | `lib/settings/web-provider-secret-store.ts`：Browser Vault 解锁时写入账户 Vault；否则使用不可导出设备密钥加密为 AES-GCM 密文存入 `cognia-provider-secrets` IndexedDB（与快速解锁相同的设备 pepper 模式）。锁定期间写入的值会在下次 Vault 解锁读取时自动提升进 Vault。 |

Web 端的设备密钥包装存储可防静态导出或复制泄露，但不防同一页面中以当前用户身份运行的代码直接调用该密钥；其安全边界与快速解锁一致，且显著强于明文存储。

### 3. 设置行只保留指针和版本号

持久化的设置行携带 `providerSecretsRef: { db, rev }`。它不属于 `AppSettings`：`getSettings` 会剥离它，任何导出都不会携带它，账号同步不可见（非 `shared` 键），companion 投影采用白名单也不会暴露它。

- **版本号（Revision）。** 每次写入 Blob 都生成新的随机 `rev` 并记录在行中。进程按数据库缓存 Blob，且仅当行内 `rev` 匹配时信任缓存，从而确保其他标签页或窗口的密钥更新会在下次读取生效，旧缓存不会覆盖新密钥。
- **无指针则无 Blob。** 没有指针的行不包含存储中的凭证，因此同名数据库删除重建后不会读到残留 Blob。
- **迁移复制。** 数据库迁移会连同指针一起复制行到新库名下。首次读取时，若新库名下的 Blob 版本不匹配而 `ref.db` 下的 Blob 匹配，则使用该 Blob，并在下次持久化时接管到自身条目下，待旧库不存在后删除旧条目。版本校验可阻止来自其他设备的行误命中无关 Blob。

### 4. 先写 Blob 再写行，不可用时拒绝而非丢数据

`saveSettings` 计算合并后的行并拆分，随后：

1. 当凭证记录有变化时先写 Blob（未变化则不写，普通保存零额外密钥存储调用）；
2. 再写入带新指针的公开设置行。

若密钥存储不可读写，涉及凭证变更的保存会以 `ProviderSecretStoreUnavailableError` 失败且不做任何写入。不涉及凭证变更的保存仍会成功，包括存储拒绝迁移旧明文时：行保持原样（保留原明文与旧指针）。浮层窗口仅走不触碰凭证的保存路径。

### 5. 现有明文行迁移

仍含明文凭证的行会在任意外壳的下一次持久化时完成迁移。`getSettings` 发现行内存在明文时，会通过同一保存队列按数据库与进程触发一次迁移；迁移会重读原始行，若已被其他写入方清理则空操作。对于行内仍存在的明文字段，其优先级高于 Blob（因为只有旧版本或直接写库方会写入明文）。当密钥存储不可用时，明文保持不动直到后续重试成功。

### 6. 导出、备份与恢复

- 两种备份构建器都通过 `getSettings` 读取，因此“包含 API 密钥”继续导出密钥，默认导出继续剥离密钥。
- 恢复（`lib/data/apply-package.ts`）在事务内仅写入公开行。若启用“包含 API 密钥”，会在事务前将备份的凭证记录合入当前数据库的 Blob（按 Provider 以备份为准）；未启用时，当前设备已有 Provider 的密钥保持不变。
- Provider 导入/导出弹窗与配置档案传输读取内存设置，保持不变。

### 7. 删除

删除账号数据库、运行时目标、已移除 Host 的目标数据库、清空 settings 表以及清除全部数据时，都会一并删除对应数据库的凭证 Blob。

## 影响

- 一旦平台密钥存储可用，任何外壳都不会再把 Provider 凭证写入持久化的 `settings` 行；测试通过直接读取原始 IndexedDB 行作为门禁。
- 记录密钥使用统计（`apiKeyUsageStats`）的密钥轮换会在每次使用密钥池的轮次写一次 Blob。暂未将其改按摘要索引，以免为一个默认关闭的特性增加第二套持久化派生索引。
- 处于不安全来源（无 WebCrypto）的 Web 环境无法保存 Provider 凭证；保存时会报告存储不可用，而不是退回明文。
- 设置行中的其他密钥（搜索 Provider 密钥、TTS 与实时语音密钥、Web 端网络代理密码）不在本 ADR 范围内，后续可按各自字段清单复用同一套拆分与 Blob 机制。

## 术语表

- **密钥 Blob（Secret blob）**：按数据库维度存放在平台密钥存储中的所有 Provider 凭证记录。
- **凭证记录（Secret record）**：`splitProviderSecrets` 产出的单条 Provider 记录的稀疏纯凭证部分。
- **指针（Pointer，`providerSecretsRef`）**：持久化设置行中的 `{ db, rev }` 对，指明其凭证所属的数据库 Blob 与期望版本号。
