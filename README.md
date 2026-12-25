# Sofia Drop

在手机和电脑之间传文字与文件。打开同一个 HTTPS 网址即可发送、查找、下载。单用户自托管，基于 Node.js、SQLite 与本地 WebAssembly 模型，无需外部数据库。

## 特性

- **轻量即用**：单页前端 + SQLite 存储，支持文字消息、点选/拖拽/粘贴上传文件。
- **滚动淘汰**：文件超出总容量时，自动删除最早的文件及其记录，纯文字不受滚动清理影响。写入前校验磁盘预留空间。
- **隐私折叠**：默认使用本地 WebAssembly 模型识别个人信息并自动折叠。可选切换云端决策模型与摘要模型。
- **两种一键脚本**：提供 Linux（systemd）与 Docker Compose 安装方式，首次部署自动生成站点证书与随机登录密码。

## 部署

本项目暂无预编译 Release，先克隆源码仓库并进入目录：

```bash
git clone https://github.com/NightVoyagerA3A0/Sofia-Drop.git
cd Sofia-Drop
```

以下两种方式任选其一，将 `drop.example.com` 替换为实际访问的域名或 IPv4 地址，端口可选（`1024–65535`，默认 `8445`）。

### Linux（systemd）

```bash
sudo bash install.sh drop.example.com 8445
```

**必要条件**：
- 使用 systemd（247 及以上）与 glibc 的 Linux，具备 `sudo`/root 权限。
- 优先使用已安装的 Node.js 24 及以上版本。若缺失，脚本在 `x86_64` / `aarch64` 架构下自动下载 Node.js 24.21.0 官方包并校验内置 SHA-256，放入应用目录。
- 依赖 `openssl`（1.1.1+）、`curl`、`tar`、`xz`，缺失时尝试通过 `apt-get` 或 `dnf` 安装。

**目录与运维**：
- 服务名：`sofia-drop`。程序目录：`/opt/sofia-drop`。数据目录：`/var/lib/sofia-drop`。证书与凭据：`/etc/sofia-drop`。
- 查看状态：`systemctl status sofia-drop`。查看日志：`journalctl -u sofia-drop`。
- 再次执行同一安装命令可原地更新程序并重启，保留数据与现有凭据。

### Docker Compose

```bash
bash docker-install.sh drop.example.com 8445
```

**必要条件**：
- Bash、OpenSSL 1.1.1+，以及支持 `up --wait` 的 Docker Compose v2。
- 镜像基于 `node:24-bookworm-slim` 构建，构建阶段自动运行 `node test.mjs` 自检，容器以只读根文件系统、降权（`cap_drop: ALL`、`no-new-privileges`）方式运行。

**目录与运维**：
- 证书与密码保存在当前目录 `.runtime/`。数据保存在 Compose 命名卷 `storage`。
- 查看日志：`docker compose logs -f`。停止服务：`docker compose down`（**切勿附加 `-v`**，否则会删除数据卷）。
- 升级时保持原端口再次执行 `bash docker-install.sh <地址> <端口>`。

### 首次访问与证书

- 首次安装会生成用户名为 `sofia` 的随机密码（显示于终端），以及有效期 365 天的自签名 EC P-256 站点证书。
- 访问 `https://<域名或IPv4>:<端口>/` 前，通过可信渠道核对安装终端输出的 SHA-256 指纹并在设备上信任证书。
- 如使用自有证书，可在首次运行前将完整证书链和私钥命名为 `cert.pem`、`key.pem` 放入配置目录（`/etc/sofia-drop` 或 `.runtime`）。自签名证书不自动续期。更换证书后需重启 Linux 服务或重建容器。
- 安装脚本不修改防火墙策略，请按需放行对应端口。

## 使用与配置

- **收发与折叠**：发送文字或上传文件（单文件上限在设置中配置，范围 `1–300 MiB`）。被折叠的条目点击可展开原文，再次点击或离开页面后自动收起。
- **搜索与定位**：搜索仅匹配普通消息、可见文件名、摘要与来源，不检索折叠原文及附件正文。搜索结果可点“定位”查看上下文记录。
- **隐私判断（本地与云端二选一）**：
  - **本地模式（默认）**：由服务端离线运行 Newmean PII Small，仅返回是否允许直接展示，无需下载额外运行时。受模型能力所限，可能漏掉无明显身份特征的隐私或商业秘密。
  - **云端模式**：分设**决策模型**（判断是否折叠、是否适合摘要并复核结果）与**摘要模型**（可单独关闭，默认长文起点 300 字，范围 `50–32000` 字）。需填写服务商（OpenAI 或 Google AI Studio）、含版本路径的 API 地址与 API Key。模型列表由对应接口实时获取，选择后再发起测试与保存（测试会发送固定示例发起真实请求，可能计费）。
  - **协议支持**：OpenAI 使用 `/v1/models`、`/v1/decisions`、`/v1/responses`。Google 使用 `/v1beta/models`、`/v1beta/decisions`、`generateContent`。不支持仅提供 Chat Completions 的网关。
  - **生效范围**：设置保存只影响新消息与手动重试，不自动处理历史记录。保存时会中止当前排队任务（可手动重试）。切回本地模式将停止云端调用并保留已存配置。
- **文件存储**：默认总容量 `1024 MiB`、单文件上限 `300 MiB`、磁盘预留 `1536 MiB`。上传前检查磁盘可用空间，不足则拒绝写入。上传成功后若超出总容量，按发送顺序删除最早的文件及记录，纯文字不参与滚动删除。缩小容量前需先手动清理超额文件。

## 安全边界

- **单用户信任模型**：项目不提供多用户隔离。HTTPS 保护传输链路。服务器本身属于信任边界，消息、文件、模型配置与填写的 API Key 均在服务端明文存储，请妥善保护数据目录、配置目录及备份，不要公开运行目录。
- **凭据预检**：本地与云端模式均会先对常见密钥、验证码格式及超长文本（超过 32000 字符）执行规则拦截，命中或判断失败的条目保持折叠。
- **云端数据边界**：云端仅接收当条待判断的文字或文件名，不发送附件正文与历史记录。请勿向免费云端服务提交敏感、机密或个人信息。
- **自定义接口校验**：云端 API 地址必须为可通过公网 IPv4 解析访问的 HTTPS 域名，服务端会过滤常见私网、回环及部分保留地址段，且不跟随重定向。已保存的 API Key 不会回传给浏览器。

## 备份、升级与自检

- **备份与恢复**：升级或迁移前先停止服务（`systemctl stop sofia-drop` 或 `docker compose down`），完整备份数据目录/命名卷（`/var/lib/sofia-drop` 或 `storage` 卷）以及配置目录（`/etc/sofia-drop` 或 `.runtime/`）。
- **自检测试**：在源码根目录执行 `node test.mjs`。测试基于独立临时目录与临时 SQLite 数据库离线运行，覆盖前端脚本解析、未授权拦截、本地推理折叠与展开、搜索隔离、单文件与容量滚动淘汰、服务商切换、模拟 Google 模型列表分页及密钥按地址与服务商隔离。

## 许可与第三方来源

- **项目自有源码**：采用 **MIT + NO CLAUDE License（`LicenseRef-MITNC-1.0`）**，详见 [LICENSE](LICENSE)（条款源自 `the-shop/mitnc` 的 `versions/MITNC-1.0/LICENSE`）。该许可包含针对 Anthropic, PBC 及其关联方、产品与自动化系统（包括 Claude 系列模型与爬虫等）的排除条款，属于**源码可用许可**，而非标准 MIT 开源许可。
- **第三方组件**：按各自原许可分发，不受本项目附加限制。Powered by [newmean.ai](https://newmean.ai)。
  - `model/`（`model_q4.onnx`、`tokenizer.web.json`）：来自 Hugging Face [newmean-ai/pii-small](https://huggingface.co/newmean-ai/pii-small/tree/v1.1.0)（v1.1.0），Apache-2.0 许可，详见 `model/LICENSE` 与 `model/NOTICE`。
  - `vendor/pii/`：`@newmean-ai/pii` 1.7.3，来自 GitHub [newmean-ai/pii](https://github.com/newmean-ai/pii)，Apache-2.0 许可，详见 `vendor/pii/LICENSE` 与 `vendor/pii/NOTICE`。
  - 安装或构建时使用的 Node.js 24.21.0 二进制包与 `node:24-bookworm-slim` 基础镜像适用其各自原许可。
