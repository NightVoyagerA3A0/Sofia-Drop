# Sofia Drop

Sofia Drop 是一个自托管的简易文字与文件暂存工具，通过浏览器使用，包含以下特性：

1. 识别发送端的设备类型和浏览器，标注内容来源；
2. 按容量滚动清理文件，优先删除最早上传的文件，保留文字记录；
3. 可选用本地微型模型识别并折叠敏感内容，由 [Newmean PII Small](https://huggingface.co/newmean-ai/pii-small/tree/v1.1.0) 提供支持；
4. 可选用外部 API 识别并折叠敏感内容，在需要时生成摘要。

## 安装

```bash
git clone https://github.com/NightVoyagerA3A0/Sofia-Drop.git
cd Sofia-Drop
```

把 `drop.example.com` 换成你的域名或 IPv4，端口默认 8445（可用 1024 到 65535）。脚本不改防火墙。

在用 systemd 247 及以上版本和 glibc 的 Linux 上，运行下面这条命令。脚本优先用已有的 Node.js 24 或更高版本。没有的话，在 x86_64 和 arm64 上会下载并校验 Node.js 24.21.0。

```bash
sudo bash install.sh drop.example.com 8445
```

Docker 需 Bash、OpenSSL 1.1.1 以上和支持 `up --wait` 的 Compose v2。

```bash
bash docker-install.sh drop.example.com 8445
```

安装时记下终端打印的随机密码和证书指纹。打开 `https://你的地址:8445/`，用户名是 `sofia`。默认用自签名证书，先核对 SHA-256 指纹，确认一致再信任并登录。证书有效期一年，不会自动续期。

我在隔离环境里试过 Linux 安装，也实际调用过 OpenAI 的决策和摘要接口。Docker 还没跑过，Google 只用模拟返回值测了模型列表和切换逻辑。

<details>
<summary>路径、运维、备份和自检</summary>

| | Linux | Docker Compose |
|---|---|---|
| 数据 | `/var/lib/sofia-drop` | `storage` 卷 |
| 证书和密码 | `/etc/sofia-drop` | `.runtime/` |
| 看日志 | `journalctl -u sofia-drop` | `docker compose logs -f` |
| 停服务 | `sudo systemctl stop sofia-drop` | `docker compose down` |

Linux 程序装在 `/opt/sofia-drop`，安装需要 OpenSSL 1.1.1 或更高版本、curl、tar 和 xz。用自己的证书时，在首次安装前把证书链和私钥放进上表的证书目录，文件名分别为 `cert.pem` 和 `key.pem`。

升级前先停服务，备份数据、证书和密码。Docker 停服不要加 `-v`，它会删除数据卷。拉取新代码后，用原来的地址和端口重新运行安装命令。

在源码目录运行 `node test.mjs` 可以离线自检，使用的是临时数据库。

</details>

<details>
<summary>默认值与隐私配置</summary>

Sofia Drop 供单用户使用。消息、文件和 API Key 在服务器上以明文保存，折叠仅影响页面显示。

单个文件默认最多 300 MiB，所有文件合计 1024 MiB。上传时要先留出 1536 MiB 磁盘空间，不够就拒绝写入。新文件写完才清理超额的旧文件。这几个数都可以在设置里改。

搜索能找到普通消息、可见文件名、摘要和来源。折叠的原文和附件正文搜不到。

默认在自己的服务器上用 Newmean PII Small 识别个人信息，不用填 Key。它能认出一些姓名和手机号，但一句话是不是商业秘密，它未必看得出来。两种模式都会先用规则拦截部分密钥和验证码。

选云端后，服务商会收到待判断的文字或文件名，不会收到附件正文和历史对话。不要把敏感内容发给免费服务。切换模式只影响新消息和手动重试的消息。

决策模型负责判断是否折叠、是否适合摘要。摘要模型可以单独关掉。填好服务商、带版本号的 HTTPS 地址和 API Key，获取模型列表，再选择模型、测试并保存。测试会实际调用接口。

OpenAI 用 `/v1/models`、`/v1/decisions` 和 `/v1/responses`。Google 用 `/v1beta/models`、`/v1beta/decisions` 和 `generateContent`。只有 Chat Completions 的网关用不了。

</details>

## 许可和第三方来源

自有源码用 `MITNC-1.0`（`LicenseRef-MITNC-1.0`，见 [LICENSE](LICENSE)），包含针对 Anthropic 及其关联方的排除条款，允许查看和使用源码，具体限制见许可原文。

第三方按原许可分发。`model/` 中的 `model_q4.onnx` 和 `tokenizer.web.json` 来自 Hugging Face 的 `newmean-ai/pii-small` v1.1.0，`vendor/pii/` 为 GitHub `newmean-ai/pii` 的 `@newmean-ai/pii` 1.7.3（Powered by newmean.ai），均为 Apache-2.0，见各自 `LICENSE` 和 `NOTICE`。下载的 Node.js 24.21.0 与 `node:24-bookworm-slim` 镜像适用各自原许可。
