const { XMLParser } = require('fast-xml-parser');
const { download } = require('./downloader');

const parser = new XMLParser({ ignoreAttributes: false, removeNSPrefix: true });

// 当前播放状态
let transportState = 'STOPPED';
let currentURI = '';
let currentMetaData = '';

// 是否启用下载
let downloadEnabled = false;

function setDownloadEnabled(enabled) {
  downloadEnabled = enabled;
}

// 避免心跳日志刷屏，只提示一次
const loggedActions = new Set();

function extractAction(body) {
  const parsed = parser.parse(body);
  const envelope = parsed.Envelope || parsed['s:Envelope'] || parsed['SOAP-ENV:Envelope'];
  if (!envelope) return null;
  const soapBody = envelope.Body || envelope['s:Body'] || envelope['SOAP-ENV:Body'];
  if (!soapBody) return null;

  for (const key of Object.keys(soapBody)) {
    const actionName = key.replace(/^u:/, '');
    return { action: actionName, data: soapBody[key] };
  }
  return null;
}

function handleAVTransportControl(reqBody) {
  const result = extractAction(reqBody);
  if (!result) return soapResponse('Unknown', {});

  const { action, data } = result;
  const quietActions = ['GetTransportInfo', 'GetPositionInfo'];
  if (quietActions.includes(action)) {
    if (!loggedActions.has(action)) {
      console.log(`[Control] 收到动作: ${action}（后续不再重复提示）`);
      loggedActions.add(action);
    }
  } else {
    console.log(`[Control] 收到动作: ${action}`);
  }

  switch (action) {
    case 'SetAVTransportURI': {
      currentURI = data.CurrentURI || '';
      currentMetaData = data.CurrentURIMetaData || '';

      // ★ 核心功能：控制台打印捕获的 URL ★
      console.log('\n========================================');
      console.log('[捕获] 视频 URL:');
      console.log(currentURI);
      console.log('========================================');

      let videoTitle = '';
      if (currentMetaData) {
        try {
          const meta = parser.parse(currentMetaData);
          const item = meta['DIDL-Lite']?.item;
          videoTitle = item?.['dc:title'] || item?.title || '';
          if (videoTitle) {
            console.log(`[捕获] 视频标题: ${videoTitle}`);
          }
        } catch (e) { /* 元数据解析失败不影响主流程 */ }
      }
      console.log('');

      // 如果启用了下载，自动开始下载
      if (downloadEnabled && currentURI) {
        download(currentURI, videoTitle);
      }

      return soapResponse('SetAVTransportURI', {});
    }

    case 'SetNextAVTransportURI': {
      const nextURI = data.NextURI || '';
      if (nextURI) {
        console.log('\n========================================');
        console.log('[捕获] 下一个视频 URL:');
        console.log(nextURI);
        console.log('========================================\n');
      }
      return soapResponse('SetNextAVTransportURI', {});
    }

    case 'Play':
      transportState = 'PLAYING';
      console.log('[Control] 开始播放（伪装）');
      return soapResponse('Play', {});

    case 'Pause':
      transportState = 'PAUSED_PLAYBACK';
      return soapResponse('Pause', {});

    case 'Stop':
      transportState = 'STOPPED';
      return soapResponse('Stop', {});

    case 'GetTransportInfo':
      return soapResponse('GetTransportInfo', {
        CurrentTransportState: transportState,
        CurrentTransportStatus: 'OK',
        CurrentSpeed: '1',
      });

    case 'GetPositionInfo':
      return soapResponse('GetPositionInfo', {
        Track: '1',
        TrackDuration: '00:00:00',
        TrackMetaData: currentMetaData || '',
        TrackURI: currentURI || '',
        RelTime: '00:00:00',
        AbsTime: '00:00:00',
        RelCount: '0',
        AbsCount: '0',
      });

    case 'Seek':
      return soapResponse('Seek', {});

    default:
      return soapResponse(action, {});
  }
}

function handleRenderingControlControl(reqBody) {
  const result = extractAction(reqBody);
  if (!result) return soapResponse('Unknown', {});

  const { action } = result;

  switch (action) {
    case 'GetVolume':
      return soapResponse('GetVolume', { CurrentVolume: '50' });
    case 'SetVolume':
      return soapResponse('SetVolume', {});
    case 'GetMute':
      return soapResponse('GetMute', { CurrentMute: '0' });
    case 'SetMute':
      return soapResponse('SetMute', {});
    default:
      return soapResponse(action, {});
  }
}

function handleConnectionManagerControl(reqBody) {
  const result = extractAction(reqBody);
  if (!result) return soapResponse('Unknown', {});

  const { action } = result;

  switch (action) {
    case 'GetProtocolInfo':
      return soapResponse('GetProtocolInfo', {
        Source: '',
        Sink: 'http-get:*:video/mp4:*,http-get:*:video/x-flv:*,http-get:*:video/mpeg:*,http-get:*:audio/mp3:*,http-get:*:audio/mpeg:*,http-get:*:video/x-msvideo:*,http-get:*:video/x-matroska:*',
      });
    case 'GetCurrentConnectionIDs':
      return soapResponse('GetCurrentConnectionIDs', { ConnectionIDs: '0' });
    case 'GetCurrentConnectionInfo':
      return soapResponse('GetCurrentConnectionInfo', {
        RcsID: '0', AVTransportID: '0', ProtocolInfo: '',
        PeerConnectionManager: '', PeerConnectionID: '-1',
        Direction: 'Input', Status: 'OK',
      });
    default:
      return soapResponse(action, {});
  }
}

function soapResponse(action, values) {
  const entries = Object.entries(values)
    .map(([k, v]) => `<${k}>${escapeXml(String(v))}</${k}>`)
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
  <s:Body>
    <u:${action}Response xmlns:u="urn:schemas-upnp-org:service:AVTransport:1">
      ${entries}
    </u:${action}Response>
  </s:Body>
</s:Envelope>`;
}

function escapeXml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

module.exports = { handleAVTransportControl, handleRenderingControlControl, handleConnectionManagerControl, setDownloadEnabled };
