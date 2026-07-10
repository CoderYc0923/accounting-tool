## MODIFIED Requirements

### Requirement: 登录接口接受加密密码

系统 SHALL 在登录接口接受 RSA-OAEP 加密后的密码字段，服务端解密后与 bcrypt 哈希比对。

#### Scenario: 使用 encryptedPassword 登录成功

- **WHEN** 客户端使用当前公钥加密密码并提交 `POST /api/auth/login`，请求体包含 `username` 与 `encryptedPassword`（Base64）
- **THEN** 服务端解密 `encryptedPassword` 得到明文密码
- **AND** 使用 bcrypt 与数据库 `password_hash` 比对
- **AND** 成功时返回 JWT token 与用户 profile 字段（与 `GET /api/auth/profile` 一致），客户端无需额外请求 profile 即可完成登录跳转

#### Scenario: 拒绝明文 password 字段

- **WHEN** 请求体包含 `password` 明文字段
- **THEN** 返回 400，提示使用 encryptedPassword

### Requirement: 注册接口接受加密密码

系统 SHALL 在注册接口接受 RSA-OAEP 加密后的密码。

#### Scenario: 使用 encryptedPassword 注册成功

- **WHEN** 客户端提交 `POST /api/auth/register`，包含 `username`、`encryptedPassword` 及可选 `nickname`
- **THEN** 服务端解密并 bcrypt 哈希后入库
- **AND** 成功时返回 JWT 与完整 profile 字段（与 login 一致）
