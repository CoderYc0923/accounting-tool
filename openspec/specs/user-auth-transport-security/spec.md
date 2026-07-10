# user-auth-transport-security

## Purpose

定义登录、注册与隐私锁场景下密码在传输层的安全要求：客户端使用 RSA 加密，服务端解密后仍使用 bcrypt 存储。

## Requirements

### Requirement: 客户端可获取 RSA 公钥

系统 SHALL 提供无需登录即可访问的公钥接口，供前端加密密码使用。

#### Scenario: 获取公钥成功

- **WHEN** 客户端请求 `GET /api/auth/public-key`
- **THEN** 响应包含 PEM 或 Base64 格式的 RSA 公钥字段 `publicKey`
- **AND** 响应不包含私钥

#### Scenario: 公钥不可用时

- **WHEN** 服务端未配置有效密钥对
- **THEN** 接口返回 503 及明确错误信息
- **AND** 前端不得回退为明文密码提交

### Requirement: 登录密码不得以明文传输

系统 SHALL 在登录流程中仅接受经 RSA 加密的密码密文，服务端解密后再与数据库中的 bcrypt 哈希比对。

#### Scenario: 使用加密密码登录成功

- **WHEN** 客户端使用当前公钥加密密码并提交 `POST /api/auth/login`，请求体包含 `username` 与 `encryptedPassword`（Base64）
- **THEN** 服务端解密得到明文密码
- **AND** 使用 bcrypt 校验通过后签发 JWT
- **AND** 成功时返回 JWT token 与用户 profile 字段（与 `GET /api/auth/profile` 一致），客户端无需额外请求 profile 即可完成登录跳转
- **AND** 响应中不包含密码或密文

#### Scenario: 提交明文密码被拒绝

- **WHEN** 客户端在登录请求中仅提交明文 `password` 字段而无 `encryptedPassword`
- **THEN** 服务端返回 400，提示须使用加密密码
- **AND** 不执行登录逻辑

#### Scenario: 密文无效

- **WHEN** `encryptedPassword` 无法被私钥正确解密
- **THEN** 服务端返回 400，提示密码格式无效
- **AND** 不泄露解密失败的具体技术细节

### Requirement: 注册密码不得以明文传输

系统 SHALL 在注册流程中仅接受 RSA 加密后的密码密文，解密后仍使用 bcrypt（cost ≥ 10）写入 `password_hash`。

#### Scenario: 使用加密密码注册成功

- **WHEN** 客户端提交 `POST /api/auth/register`，包含 `username`、`encryptedPassword` 及可选 `nickname`
- **THEN** 服务端解密密码并校验长度（≥ 6）
- **AND** 将 bcrypt 哈希存入数据库，不存储明文或 RSA 密文
- **AND** 成功时返回 JWT 与完整 profile 字段（与 login 一致）

#### Scenario: 注册提交明文密码被拒绝

- **WHEN** 注册请求仅含明文 `password`
- **THEN** 服务端返回 400，要求使用 `encryptedPassword`

### Requirement: 隐私锁密码传输加密

系统 SHALL 对隐私锁设置与校验接口中的密码字段采用与登录相同的 RSA 加密传输方式。

#### Scenario: 设置隐私锁

- **WHEN** 已登录用户调用 `POST /api/auth/privacy-lock` 并提交 `encryptedPassword` 与 `enabled: true`
- **THEN** 服务端解密后对密码做 bcrypt 哈希并写入 `privacy_lock_hash`

#### Scenario: 校验隐私锁

- **WHEN** 已登录用户调用 `POST /api/auth/verify-lock` 并提交 `encryptedPassword`
- **THEN** 服务端解密后与 `privacy_lock_hash` 进行 bcrypt 比对并返回 `{ valid: boolean }`

### Requirement: 存储层密码仍使用单向哈希

系统 SHALL 继续在数据库中使用 bcrypt 存储用户密码与隐私锁密码，不因传输加密改为可逆存储。

#### Scenario: 数据库存储形态

- **WHEN** 用户完成注册或修改隐私锁
- **THEN** `users.password_hash` 与 `users.privacy_lock_hash` 均为 bcrypt 哈希字符串
- **AND** 不得写入明文密码
