// Browser build of chartsheet. chartsheet writes node Buffers, so the page
// gets the buffer package and a global Buffer before any chart is added.
const { Buffer } = require('buffer');
globalThis.Buffer = Buffer;
module.exports = require('chartsheet');
