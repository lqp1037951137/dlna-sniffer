const express = require('express');
const { startSSDP } = require('./src/ssdp');
const { getDescriptionXML, getAVTransportSCPD, getRenderingControlSCPD, getConnectionManagerSCPD } = require('./src/description');
const { handleAVTransportControl, handleRenderingControlControl, handleConnectionManagerControl, setDownloadEnabled } = require('./src/control');
const { getLocalIP, HTTP_PORT, FRIENDLY_NAME } = require('./src/utils');

// 解析启动参数
const args = process.argv.slice(2);
const enableDownload = args.includes('--download') || args.includes('-d');
setDownloadEnabled(enableDownload);

const app = express();
app.use(express.text({ type: '*/*', limit: '1mb' }));

// 设备描述
app.get('/description.xml', (req, res) => {
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(getDescriptionXML());
});

// SCPD 文件
app.get('/avtransport/scpd.xml', (req, res) => {
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(getAVTransportSCPD());
});

app.get('/renderingcontrol/scpd.xml', (req, res) => {
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(getRenderingControlSCPD());
});

app.get('/connectionmanager/scpd.xml', (req, res) => {
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(getConnectionManagerSCPD());
});

// AVTransport 控制
app.post('/avtransport/control', (req, res) => {
  const xml = handleAVTransportControl(req.body);
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(xml);
});

// RenderingControl 控制
app.post('/renderingcontrol/control', (req, res) => {
  const xml = handleRenderingControlControl(req.body);
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(xml);
});

// ConnectionManager 控制
app.post('/connectionmanager/control', (req, res) => {
  const xml = handleConnectionManagerControl(req.body);
  res.set('Content-Type', 'text/xml; charset=utf-8');
  res.send(xml);
});

// 事件订阅（空实现，防止 App 报错）
app.use((req, res, next) => {
  if (req.method === 'SUBSCRIBE') {
    res.set({
      'SID': 'uuid:dummy-event-sub',
      'TIMEOUT': 'Second-300',
    });
    return res.sendStatus(200);
  }
  if (req.method === 'UNSUBSCRIBE') {
    return res.sendStatus(200);
  }
  next();
});

// 启动 HTTP 服务
app.listen(HTTP_PORT, '0.0.0.0', () => {
  const ip = getLocalIP();
  console.log('');
  console.log('╔══════════════════════════════════════════╗');
  console.log(`║  DLNA 伪装渲染器已启动                   ║`);
  console.log(`║  设备名称: ${FRIENDLY_NAME.padEnd(29)}║`);
  console.log(`║  本机地址: http://${ip}:${HTTP_PORT}`.padEnd(45) + '║');
  console.log(`║  下载模式: ${enableDownload ? '已开启' : '未开启（加 --download 启用）'}`.padEnd(43) + '║');
  console.log('╚══════════════════════════════════════════╝');
  console.log('');
  console.log('等待投屏连接...\n');
});

// 启动 SSDP 广播
startSSDP();
