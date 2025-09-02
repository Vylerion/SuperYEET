var Ammo = (function(Ammo) {
  Ammo = Ammo || {};
var ENVIRONMENT_IS_WEB = typeof window === 'object';
var ENVIRONMENT_IS_WORKER = typeof importScripts === 'function';
var ENVIRONMENT_IS_NODE = typeof process === 'object' && typeof process.versions === 'object' && typeof process.versions.node === 'string';
if (ENVIRONMENT_IS_NODE) {
  if (typeof Ammo === 'undefined') {
    Ammo = {};
  }
  var nodeWorkerThreads = require('worker_threads');
  var parentPort = nodeWorkerThreads.parentPort;
  var a;
  if (parentPort) {
    a = parentPort;
  } else {
    a = new (nodeWorkerThreads.Worker)(__filename);
  }
} else if (ENVIRONMENT_IS_WEB || ENVIRONMENT_IS_WORKER) {
  a = self;
}
var b;
var c = new Promise(function(d, e) {
  b = {resolve:d, reject:e};
});
a.onmessage = function(d) {
  if (!d.data.buffer) {
    var f = new Error(d.data.error);
    f.stack = d.data.stack;
    b.reject(f);
    return;
  }
  var g = d.data.buffer;
  var h = (Ammo.wasmBinary || g);
  var k = d.data.wasmMemory;
  var l = {wasmBinary:h, wasmMemory:k, onRuntimeInitialized:function() {
    b.resolve(Ammo);
  }};
  Ammo(l);
};
if (ENVIRONMENT_IS_NODE && !parentPort) {
  var m = require('fs').readFileSync(require('path').join(__dirname, 'ammo.wasm.wasm'));
  a.postMessage({buffer:m}, [m.buffer]);
}
return function(d) {
  if (d) {
    if (d.wasmBinary) {
      var e = d.wasmBinary;
      if (ENVIRONMENT_IS_NODE && !parentPort) {
        a.postMessage({buffer:e}, [e.buffer]);
      } else {
        var g;
        if (ENVIRONMENT_IS_WORKER) {
          g = e;
        }
        a.postMessage({buffer:g}, [e.buffer]);
      }
    }
  }
  return c;
};
})(Ammo);
if (typeof exports === 'object' && typeof module === 'object') {
  module.exports = Ammo;
} else if (typeof define === 'function' && define.amd) {
  define([], function() {
    return Ammo;
  });
} else if (typeof exports === 'object') {
  exports['Ammo'] = Ammo;
}
