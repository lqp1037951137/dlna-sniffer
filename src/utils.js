const os = require('os');

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

const DEVICE_UUID = 'uuid:e2e26039-a0cf-4559-8b57-ff6dce9e1a2e';
const FRIENDLY_NAME = 'Living Room TV';
const HTTP_PORT = 8080;

module.exports = { getLocalIP, DEVICE_UUID, FRIENDLY_NAME, HTTP_PORT };
