const { Server: SsdpServer } = require('node-ssdp');
const { getLocalIP, DEVICE_UUID, HTTP_PORT } = require('./utils');

function startSSDP() {
  const ip = getLocalIP();
  const location = `http://${ip}:${HTTP_PORT}/description.xml`;

  const server = new SsdpServer({
    location,
    udn: DEVICE_UUID,
    sourcePort: 1900,
    adInterval: 10000,
    suppressRootDeviceAdvertisements: false,
    headers: {
      'SERVER': 'Linux/3.10.0 UPnP/1.0 DLNADOC/1.50',
    },
  });

  server.addUSN('upnp:rootdevice');
  server.addUSN('urn:schemas-upnp-org:device:MediaRenderer:1');
  server.addUSN('urn:schemas-upnp-org:service:AVTransport:1');
  server.addUSN('urn:schemas-upnp-org:service:RenderingControl:1');
  server.addUSN('urn:schemas-upnp-org:service:ConnectionManager:1');

  server.start();
  console.log(`[SSDP] 设备广播已启动，Location: ${location}`);

  return server;
}

module.exports = { startSSDP };
