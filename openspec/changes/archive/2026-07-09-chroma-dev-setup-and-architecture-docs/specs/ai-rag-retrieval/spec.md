## ADDED Requirements

### Requirement: Chroma 健康诊断

系统 SHALL 提供可脚本化执行的 Chroma/RAG 就绪诊断，检查 `CHROMA_URL` heartbeat 与 `ZHIPU_API_KEY` Embedding 能力，并输出人类可读修复建议（如启动 chromadb 容器）。

#### Scenario: 本地 Chroma 未启动

- **WHEN** 开发者运行 Chroma 健康检查脚本且 8000 端口无服务
- **THEN** 输出 SHALL 含 `chromaHeartbeat: false` 及启动 chromadb 的说明

#### Scenario: RAG 完全就绪

- **WHEN** Chroma heartbeat 成功且 ZHIPU_API_KEY 已配置
- **THEN** 输出 SHALL 含 `ragFullyOperational: true`
