const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const cliProgress = require('cli-progress');

const DOWNLOAD_DIR = path.join(__dirname, '..', 'downloads');

// 根据 URL 判断平台，返回对应的请求头
function getHeaders(url) {
  if (url.includes('bilivideo') || url.includes('bilibili')) {
    return {
      'User-Agent': 'Lavf/58.29.100',
      'Referer': 'https://www.bilibili.com/',
      'Range': 'bytes=0-',
      'Connection': 'keep-alive',
    };
  }
  if (url.includes('iqiyi') || url.includes('qiyi')) {
    return {
      'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 9; Sony Bravia Build/UR3)',
      'Range': 'bytes=0-',
      'Connection': 'keep-alive',
    };
  }
  // 通用兜底
  return {
    'User-Agent': 'ExoPlayer/2.18.1 (Linux; Android 12)',
    'Range': 'bytes=0-',
    'Connection': 'keep-alive',
  };
}

// 从元数据或 URL 推断文件名
function getFileName(title, url) {
  if (title) {
    // 移除非法文件名字符
    const safe = title.replace(/[\\/:*?"<>|]/g, '_').trim();
    return safe + guessExtension(url);
  }
  return `video_${Date.now()}${guessExtension(url)}`;
}

function guessExtension(url) {
  try {
    const pathname = new URL(url).pathname;
    const ext = path.extname(pathname);
    if (['.mp4', '.flv', '.mkv', '.ts', '.m4s'].includes(ext)) return ext;
  } catch {}
  return '.mp4';
}

function download(url, title) {
  if (!fs.existsSync(DOWNLOAD_DIR)) {
    fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  }

  const fileName = getFileName(title, url);
  const filePath = path.join(DOWNLOAD_DIR, fileName);

  // 如果文件已存在，跳过
  if (fs.existsSync(filePath)) {
    console.log(`[下载] 文件已存在，跳过: ${fileName}`);
    return;
  }

  const headers = getHeaders(url);
  const client = url.startsWith('https') ? https : http;

  console.log(`[下载] 开始下载: ${fileName}`);
  console.log(`[下载] 保存到: ${filePath}`);

  const req = client.get(url, { headers }, (res) => {
    // 处理重定向
    if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
      const location = res.headers.location;
      console.log(`[下载] 重定向到: ${location}`);
      download(location, title);
      return;
    }

    if (res.statusCode >= 400) {
      console.log(`[下载] 下载失败，HTTP ${res.statusCode}`);
      return;
    }

    const totalSize = parseInt(res.headers['content-length'], 10) || 0;
    let downloaded = 0;

    const bar = new cliProgress.SingleBar({
      format: '[下载] {filename} |{bar}| {percentage}% | {downloaded}/{total} | 速度: {speed}',
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
      hideCursor: true,
    });

    if (totalSize > 0) {
      bar.start(totalSize, 0, {
        filename: fileName,
        downloaded: '0MB',
        total: (totalSize / 1024 / 1024).toFixed(1) + 'MB',
        speed: '0MB/s',
      });
    }

    let lastTime = Date.now();
    let lastDownloaded = 0;

    const speedTimer = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - lastTime) / 1000;
      const speed = (downloaded - lastDownloaded) / elapsed;
      lastTime = now;
      lastDownloaded = downloaded;

      if (totalSize > 0) {
        bar.update(downloaded, {
          filename: fileName,
          downloaded: (downloaded / 1024 / 1024).toFixed(1) + 'MB',
          total: (totalSize / 1024 / 1024).toFixed(1) + 'MB',
          speed: (speed / 1024 / 1024).toFixed(1) + 'MB/s',
        });
      } else {
        process.stdout.write(`\r[下载] ${fileName}: ${(downloaded / 1024 / 1024).toFixed(1)}MB | 速度: ${(speed / 1024 / 1024).toFixed(1)}MB/s`);
      }
    }, 1000);

    const file = fs.createWriteStream(filePath);
    res.pipe(file);

    res.on('data', (chunk) => {
      downloaded += chunk.length;
    });

    file.on('finish', () => {
      clearInterval(speedTimer);
      file.close();
      if (totalSize > 0) {
        bar.update(totalSize);
        bar.stop();
      } else {
        process.stdout.write('\n');
      }
      console.log(`[下载] 完成: ${fileName} (${(downloaded / 1024 / 1024).toFixed(1)}MB)`);
    });
  });

  req.on('error', (err) => {
    console.log(`[下载] 下载出错: ${err.message}`);
  });

  req.setTimeout(30000, () => {
    req.destroy();
    console.log(`[下载] 连接超时: ${fileName}`);
  });
}

module.exports = { download };
