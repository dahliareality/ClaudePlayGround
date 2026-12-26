// For Node. The browser loads the same files with plain <script> tags, so that
// index.html works when you simply double-click it.
require('./almanac.js');
require('./weather.js');
require('./world.js');
require('./log.js');
require('./bottle.js');
module.exports = globalThis.Holm;
