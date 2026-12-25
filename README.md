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

首次安装时，用户名和密码各输入两遍。用户名默认为 `sofia`，连续按两次回车即可沿用。密码长度为 12 至 128 个字符。更新时保留原有账户。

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

在浏览器中打开安装脚本显示的网址（如 `https://drop.example.com:8445/`）。使用自签名证书时，请核对浏览器中的 SHA-256 指纹与终端显示的指纹是否一致，确认后再信任证书。

使用安装时设置的用户名和密码登录。

在「设置 → 账户」中可以修改用户名和密码。修改时需验证当前密码，新用户名或新密码均需输入两遍。

默认使用本地模型，无需配置 API Key。

### 忘记用户名或密码

登录服务器，在源码目录下运行重置脚本。

| 安装方式 | 命令 |
| --- | --- |
| Linux（systemd） | `sudo bash reset.sh` |
| Docker Compose（容器运行中） | `bash reset.sh docker` |

脚本会显示当前用户名。只想查看用户名，按回车退出即可。选择 `1` 重置密码，选择 `2` 同时重置用户名和密码。无需原密码。

重置后服务会重启，原有消息、文件和设置都会保留。

<details>
<summary>备份与更新</summary>

在原安装目录中执行与部署方式对应的命令。下例将数据和配置分别备份到当前用户主目录下新建的 `sofia-backup.*` 目录。请将 `drop.example.com 8445` 换成安装时使用的地址和端口。

#### Linux（systemd）

```bash
(
  set -e
  backup=$(mktemp -d "$HOME/sofia-backup.XXXXXXXX")
  echo "$backup"
  sudo systemctl stop sofia-drop
  sudo tar -C /var/lib/sofia-drop -czf "$backup/data.tar.gz" .
  sudo tar -C /etc/sofia-drop -czf "$backup/config.tar.gz" .
  git pull --ff-only
  sudo bash install.sh drop.example.com 8445
)
```

#### Docker Compose

```bash
(
  set -e
  backup=$(mktemp -d "$HOME/sofia-backup.XXXXXXXX")
  echo "$backup"
  docker compose stop drop
  docker compose run --rm --no-deps -T --entrypoint tar drop -C /data -czf - . > "$backup/data.tar.gz"
  tar -czf "$backup/config.tar.gz" .runtime
  git pull --ff-only
  bash docker-install.sh drop.example.com 8445
)
```

备份失败时，脚本会中止更新。可用 `sudo systemctl start sofia-drop` 或 `docker compose start drop` 重新启动原服务。

</details>

<details>
<summary>文件存储与隐私设置</summary>

#### 文件存储

在「设置 → 文件存储」中可调整以下三项参数。

| 参数 | 默认值 | 用途 |
| --- | ---: | --- |
| 单文件上限 | 300 MiB | 限制单个上传文件的大小 |
| 文件总容量 | 1024 MiB | 超出后，从最早上传的文件开始清理，保留纯文字消息 |
| 磁盘预留 | 1536 MiB | 若写入新文件后剩余空间低于此值，则拒绝上传 |

系统先检查磁盘空间，待新文件保存成功后再清理旧文件。

#### 隐私判断

默认在服务器上运行 Newmean PII Small，无需 API Key。模型主要识别姓名、电话等个人信息，可能无法识别仅凭上下文才能判断的敏感内容。

如需自动生成摘要，在「设置 → 隐私判断」中选择「云端」。决策模型判断消息是否需要折叠、是否适合生成摘要。摘要模型可单独关闭。

为每个启用的模型选择服务商，填写 API 地址和密钥，点击「获取模型」。选定模型后，点击「测试连接」，确认可用后保存。切换模式不会重新处理历史消息。

云端服务会收到待判断的文字或文件名，不会收到附件正文或历史消息。两种模式都会先在本地检查常见的密钥和验证码。

#### 折叠与搜索

搜索范围包括普通消息、可见文件名、摘要和发送来源。折叠的原文和附件正文不参与搜索。

折叠仅影响页面显示。登录后仍可展开原文。消息、文件和 API Key 均以明文保存在服务器上，备份也包含这些内容。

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
