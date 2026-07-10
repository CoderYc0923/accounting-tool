# DeepSeek BYOK 接入教程

本应用支持 Bring Your Own Key（BYOK）方式接入 DeepSeek 模型，费用由用户在 DeepSeek 平台自行承担。

## 1. 注册 DeepSeek 账号

访问 [DeepSeek 开放平台](https://platform.deepseek.com/) 注册账号并完成实名认证。

## 2. 创建 API Key

1. 登录后进入「API Keys」页面
2. 点击「创建 API Key」
3. 复制生成的 Key（格式如 `sk-...`），**仅显示一次，请妥善保存**

## 3. 在 App 中配置

1. 打开 App → **我的** → **AI 模型设置**
2. 选择「DeepSeek」作为首选模型
3. 粘贴 API Key 并保存
4. 界面将显示掩码提示（如 `sk-***abc`），不会存储或展示完整 Key

## 4. 计费说明

- DeepSeek 按 Token 用量计费，详见平台定价页
- 对话、报告解读、预算建议均会消耗 Token
- 平台提供的智谱 GLM-4-Flash 为免费/平台承担，DeepSeek 为可选升级

## 5. 清除 Key

在 **我的 → AI 模型设置** 点击「清除 Key」，将删除本地加密存储并恢复默认智谱模型。

## FAQ

**Q: Key 存在哪里？**  
A: 服务端 AES-256-GCM 加密存储，日志中不会打印明文 Key。

**Q: 未配置 Key 能用吗？**  
A: 可以。文本解析会降级为关键词规则；对话等功能需配置智谱或 DeepSeek Key。

**Q: 配置后仍报错？**  
A: 检查 Key 是否有效、DeepSeek 账户余额是否充足，或尝试勾选「降级智谱」选项。
