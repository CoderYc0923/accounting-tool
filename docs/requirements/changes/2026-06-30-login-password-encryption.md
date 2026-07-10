# 登录密码 RSA 传输加密

| 字段 | 值 |
|------|-----|
| **变更 ID** | `login-password-encryption` |
| **归档日期** | 2026-06-30 |
| **状态** | 已归档 / 已实现 |
| **相关 Spec** | `user-auth-transport-security` |

## 背景

登录/注册请求曾在 HTTP 层以 JSON 明文传输密码，存在中间人窃听或日志泄露风险。数据库虽已用 bcrypt 存储哈希，但传输链路不符合「密码不以明文离开客户端」的安全要求。

## 变更内容

- 新增 RSA 密钥对与公钥下发接口，客户端加密敏感字段
- 登录、注册、隐私锁接口改为接收 RSA 密文，服务端解密后走 bcrypt 流程
- 前端提交前用公钥加密，请求体不再出现明文 `password`
- 补充 RSA 密钥配置与开发文档

## 交付物

- `GET /api/auth/public-key` 公钥接口
- 前后端密码加密工具（Web Crypto + Node crypto）
- `user-auth-transport-security` OpenSpec 规格
- `.env.example` RSA 配置说明

## 影响范围

| 模块 | 说明 |
|------|------|
| backend/ | `routes/auth.ts`、密码加解密服务、密钥配置 |
| frontend/ | `LoginView.vue`、`api/index.ts`、加密工具 |
| database/ | 无表结构变更 |

## OpenSpec 原文

| 文档 | 链接 |
|------|------|
| Proposal | [proposal.md](../../../openspec/changes/archive/2026-06-30-login-password-encryption/proposal.md) |
| Design | [design.md](../../../openspec/changes/archive/2026-06-30-login-password-encryption/design.md) |
| Tasks | [tasks.md](../../../openspec/changes/archive/2026-06-30-login-password-encryption/tasks.md) |
