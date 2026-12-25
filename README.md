# Sofia Drop

Sofia Drop 是一个自托管的简易文字与文件暂存工具，通过浏览器使用，包含以下特性：

1. 识别发送端的设备类型和浏览器，标注内容来源；
2. 按容量滚动清理文件，优先删除最早上传的文件，保留文字记录；
3. 可选用本地微型模型识别并折叠敏感内容，由 [Newmean PII Small](https://huggingface.co/newmean-ai/pii-small/tree/v1.1.0) 提供支持；
4. 可选用外部 API 识别并折叠敏感内容，在需要时生成摘要。

| 折叠 | 展开 |
| :---: | :---: |
| ![默认折叠的消息](docs/folded.png) | ![点击展开后的模拟密钥](docs/expanded.png) |

图中使用的是模拟密钥。

## 安装

### 1. 获取源码

在服务器上安装 Git 后，执行以下命令。

```bash
git clone https://github.com/NightVoyagerA3A0/Sofia-Drop.git
cd Sofia-Drop
```

将下文的 `drop.example.com` 换成浏览器实际访问的域名或 IPv4 地址。使用域名时，请先将其解析到服务器。默认端口为 `8445`，可改为 1024 至 65535 之间的空闲端口。脚本不会修改防火墙，请按需允许访问相应的 TCP 端口。

### 2. 选择一种安装方式

首次安装默认生成有效期为 365 天的自签名证书，不自动续期。如已有证书，请在安装前将完整证书链和私钥分别命名为 `cert.pem` 和 `key.pem`，放入对应的配置目录。

#### Linux（systemd）

适用于使用 glibc 和 systemd 247 及以上版本的 Linux，需 root 权限。配置目录为 `/etc/sofia-drop/`。

```bash
sudo bash install.sh drop.example.com 8445
systemctl is-active sofia-drop
```

返回 `active` 表示服务正在运行。启动失败时运行 `sudo journalctl -u sofia-drop -n 50` 查看日志。

脚本依赖 OpenSSL 1.1.1 及以上版本、curl、tar 和 xz，缺失时尝试通过 apt-get 或 dnf 安装。优先使用系统已有的 Node.js 24 或更高版本。若未安装，脚本可在 x86_64 和 arm64 上下载并校验 Node.js 24.21.0。

#### Docker Compose

需要 Bash、OpenSSL 1.1.1 及以上版本、Docker 和支持 `up --wait` 的 Compose v2。配置目录为源码目录下的 `.runtime/`。

```bash
bash docker-install.sh drop.example.com 8445
docker compose ps
```

确认 `drop` 服务状态为 `healthy`。启动失败时运行 `docker compose logs --tail 50 drop` 查看日志。

### 3. 首次登录

1. 保存安装终端输出的随机密码和证书 SHA-256 指纹。
2. 在浏览器中打开 `https://drop.example.com:8445/`，地址和端口与安装命令保持一致。使用自签名证书时，先核对证书指纹，确认一致后再信任。
3. 使用用户名 `sofia` 和随机密码登录。可在一台设备上发送文字，在另一台设备上登录同一网址，确认消息同步。

默认使用本地模型，无需配置 API Key。

<details>
<summary>更新与备份</summary>

在原源码目录下操作。先停止服务，备份数据和配置，再使用原地址和端口重新安装。

Linux（systemd）

```bash
sudo systemctl stop sofia-drop
# 备份 /var/lib/sofia-drop 与 /etc/sofia-drop
git pull --ff-only
sudo bash install.sh drop.example.com 8445
```

Docker Compose

```bash
docker compose down
# 备份 Compose storage 卷与 .runtime/ 目录（勿使用 down -v）
git pull --ff-only
bash docker-install.sh drop.example.com 8445
```

Linux 程序安装在 `/opt/sofia-drop`。Docker Compose 的 `down -v` 会删除数据卷，更新时请保留该卷。

</details>

<details>
<summary>默认值与隐私配置</summary>

Sofia Drop 供单用户使用。消息、文件和 API Key 在服务器上以明文保存，折叠仅影响页面显示。

单个文件默认最多 300 MiB，所有文件合计 1024 MiB。上传时要先留出 1536 MiB 磁盘空间，空间不足时拒绝上传。新文件写完才清理超额的旧文件。这几个数都可以在设置里改。

搜索能找到普通消息、可见文件名、摘要和来源。折叠的原文和附件正文搜不到。

默认在自己的服务器上用 Newmean PII Small 识别个人信息，不用填 Key。本地模型主要识别姓名、手机号等个人信息，可能漏掉仅凭上下文才能判断的敏感内容。两种模式都会先用规则拦截部分密钥和验证码。

选云端后，服务商会收到待判断的文字或文件名，不会收到附件正文和历史对话。不要把敏感内容发给免费服务。切换模式只影响新消息和手动重试的消息。

决策模型负责判断是否折叠、是否适合摘要。摘要模型可以单独关掉。填好服务商、带版本号的 HTTPS 地址和 API Key，获取模型列表，再选择模型、测试并保存。测试会实际调用接口。

OpenAI 用 `/v1/models`、`/v1/decisions` 和 `/v1/responses`。Google 用 `/v1beta/models`、`/v1beta/decisions` 和 `generateContent`。不支持仅提供 Chat Completions 的网关。

</details>

## 测试情况

Linux 安装已在隔离环境验证，Docker Compose 尚未实际启动验证。OpenAI 决策和摘要接口均已实测，Google 模型列表和服务商切换使用模拟数据测试。

在已安装 Node.js 24 或更高版本的环境中，可在源码目录执行 `node test.mjs` 进行离线自检。

## 后续可能增加的功能

1. 按保留时间清理文件，允许设置文件的有效期；
2. 发送前手动指定某条消息始终折叠，不提交给外部 API；
3. 为折叠的消息填写自定义摘要，便于日后查找。

## 许可和第三方来源

自有源码用 `MITNC-1.0`（`LicenseRef-MITNC-1.0`，见 [LICENSE](LICENSE)），包含针对 Anthropic 及其关联方的排除条款，允许查看和使用源码，具体限制见许可原文。

第三方按原许可分发。`model/` 中的 `model_q4.onnx` 和 `tokenizer.web.json` 来自 Hugging Face 的 `newmean-ai/pii-small` v1.1.0，`vendor/pii/` 为 GitHub `newmean-ai/pii` 的 `@newmean-ai/pii` 1.7.3（Powered by newmean.ai），均为 Apache-2.0，见各自 `LICENSE` 和 `NOTICE`。下载的 Node.js 24.21.0 与 `node:24-bookworm-slim` 镜像适用各自原许可。
