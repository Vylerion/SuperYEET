
//This file is part of the ammo.js port
//See https://github.com/kripken/ammo.js
//
//The MIT License (MIT)
//
//Copyright (c) 2010-2014 The ammo.js Authors
//
//Permission is hereby granted, free of charge, to any person obtaining a copy
//of this software and associated documentation files (the "Software"), to deal
//in the Software without restriction, including without limitation the rights
//to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
//copies of the Software, and to permit persons to whom the Software is
//furnished to do so, subject to the following conditions:
//
//The above copyright notice and this permission notice shall be included in
//all copies or substantial portions of the Software.
//
//THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
//IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
//FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
//AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
//LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
//OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
//THE SOFTWARE.

var Ammo = function(global) {
  "use strict";
  global = global || {};
  var Module = global;

  var Runtime = {
    stackSave: function() {
      return STACKTOP;
    },
    stackRestore: function(stackTop) {
      STACKTOP = stackTop;
    },
    stackAlloc: function(size) {
      size = size|0;
      var ret = STACKTOP;
      STACKTOP = STACKTOP + size|0;
      STACKTOP = STACKTOP + 15 & -16;
      return ret;
    },
  };
  var HEAP8 = new Int8Array(0);
  var HEAP16 = new Int16Array(0);
  var HEAP32 = new Int32Array(0);
  var HEAPU8 = new Uint8Array(0);
  var HEAPU16 = new Uint16Array(0);
  var HEAPU32 = new Uint32Array(0);
  var HEAPF32 = new Float32Array(0);
  var HEAPF64 = new Float64Array(0);

  var STACK_SIZE = 5242880, STACK_ALIGN = 16;
  var STACK_BASE = 0, STACKTOP = 0, STACK_MAX = 0;

  var GLOBAL_BASE = 1024;
  var STATIC_BASE = GLOBAL_BASE, STATICTOP = STATIC_BASE + 23328;

  STATICTOP += 16;
  var DYNAMICTOP_PTR = STATICTOP;
  STATICTOP += 8;

  STATICTOP = STATICTOP + 15 & -16;
  var STACK_BASE = STATICTOP;
  var STACKTOP = STACK_BASE;
  var STACK_MAX = STACK_BASE + STACK_SIZE;

  var DYNAMIC_BASE = STATICTOP;

  var TOTAL_MEMORY = 16777216;
  var __ATPRERUN__ = [];
  var __ATINIT__ = [];
  var __ATMAIN__ = [];
  var __ATEXIT__ = [];
  var __ATPOSTRUN__ = [];

  var _emscripten_stack_init, _emscripten_stack_get_free, _emscripten_stack_get_end, _emscripten_stack_get_base;

  var _fflush;
  var ___build_environment;

  var _emscripten_get_heap_size, _emscripten_resize_heap;

  function ___setErrNo(value) {
    if (Module["___errno_location"]) HEAP32[((Module["___errno_location"]())>>2)] = value;
    return value;
  }

  var _sbrk;

  var _emscripten_get_sbrk_ptr;
  var _emscripten_memcpy_big;

  var wasmBinary;
  if (Module['wasmBinary']) wasmBinary = Module['wasmBinary'];
  var noExitRuntime;
  if (Module['noExitRuntime']) noExitRuntime = Module['noExitRuntime'];

  if (typeof WebAssembly !== 'object') {
    Module.printErr('no wasm support found');
  }

  var wasmMemory;
  var wasmTable;
  var asmLibraryArg = {
    "__cxa_allocate_exception": ___cxa_allocate_exception,
    "__cxa_throw": ___cxa_throw,
    "__lock": ___lock,
    "__unlock": ___unlock,
    "_emscripten_memcpy_big": _emscripten_memcpy_big,
    "emscripten_realloc_buffer": _emscripten_realloc_buffer,
    "emscripten_resize_heap": _emscripten_resize_heap,
    "environ_get": _environ_get,
    "environ_sizes_get": _environ_sizes_get,
    "fd_close": _fd_close,
    "fd_read": _fd_read,
    "fd_seek": _fd_seek,
    "fd_write": _fd_write,
    "setTempRet0": setTempRet0,
  };

  var info = {
    'env': asmLibraryArg,
    'wasi_snapshot_preview1': asmLibraryArg,
  };

  function lookupImport(name, sig) {
    if (name.startsWith('g$')) name = name.substr(2);
    if (!(name in info.env)) {
      err('missing function import ' + name);
      throw new Error('missing function import ' aname);
    }
    return info.env[name];
  }

  function ___cxa_allocate_exception(size) {
    return _malloc(size);
  }

  function ___cxa_throw(ptr, type, destructor) {
    HEAP32[((exception_last)>>2)] = ptr;
    HEAP32[(((exception_last)+(4))>>2)] = type;
    HEAP32[(((exception_last)+(8))>>2)] = destructor;
    throw ptr;
  }
  function ___lock() {}
  function ___unlock() {}

  function _emscripten_realloc_buffer(size) {
    var PAGE_MULTIPLE = 65536;
    size = alignUp(size, PAGE_MULTIPLE);
    var old_size = HEAPU8.length;
    if (size <= old_size) {
      return;
    }
    try {
      var old_buffer = wasmMemory.buffer;
      var new_pages = (size - old_buffer.byteLength + 65535) >>> 16;
      wasmMemory.grow(new_pages);
      updateGlobalBufferAndViews(wasmMemory.buffer);
    } catch(e) {
      return false;
    }
    return true;
  }

  function _environ_get(__environ, environ_buf) {
    var bufSize = 0;
    getEnvStrings().forEach(function (s, i) {
      var ptr = environ_buf + bufSize;
      HEAPU32[((__environ + i * 4)>>2)] = ptr;
      writeAsciiToMemory(s, ptr);
      bufSize += s.length + 1;
    })
    return 0;
  }

  function _environ_sizes_get(penviron_count, penviron_buf_size) {
    var strings = getEnvStrings();
    HEAPU32[((penviron_count)>>2)] = strings.length;
    var bufSize = 0;
    strings.forEach(function (s) {
      bufSize += s.length + 1;
    })
    HEAPU32[((penviron_buf_size)>>2)] = bufSize;
    return 0;
  }
  function _fd_close() { return 0 }
  function _fd_read() { return ___setErrNo(28) }
  function _fd_seek() { return ___setErrNo(28) }
  function _fd_write() { return ___setErrNo(28) }
  function setTempRet0() {}

  __ATINIT__.push({
    func: function() {
      _emscripten_stack_init = Module["_emscripten_stack_init"];
      _emscripten_stack_get_free = Module["_emscripten_stack_get_free"];
      _emscripten_stack_get_end = Module["_emscripten_stack_get_end"];
    }
  });

  var SYSCALLS = {
    varargs: 0,
    get: function(varargs) {
      SYSCALLS.varargs += 4;
      var ret = HEAP32[(((SYSCALLS.varargs)-(4))>>2)];
      return ret;
    },
    getStr: function(ptr) {
      return UTF8ToString(ptr);
    },
  };

  function _exit(status) {
    exit(status);
  }

  function ___syscall54(which, varargs) {
    SYSCALLS.varargs = varargs;
    try {
      return 0;
    } catch (e) {
      if (typeof e === 'number' || e === 'longjmp') throw e;
      return ___setErrNo(1);
    }
  }

  function ___syscall140(which, varargs) {
    SYSCALLS.varargs = varargs;
    try {
      var stream = SYSCALLS.get(),
          offset_high = SYSCALLS.get(),
          offset_low = SYSCallS.get(),
          result = SYSCALLS.get(),
          whence = SYSCALLS.get();
      var seek = translateSeek(whence);
      var streamObj = FS.getStream(stream);
      if (!streamObj) return ___setErrNo(8);
      var res = FS.llseek(streamObj, offset_low, seek);
      HEAP32[((result)>>2)] = res;
      if (res < 0) return -res;
      return 0;
    } catch (e) {
      if (typeof e === 'number' || e === 'longjmp') throw e;
      return ___setErrNo(1);
    }
  }

  function ___syscall6(which, varargs) {
    SYSCALLS.varargs = varargs;
    try {
      var stream = SYSCALLS.get();
      FS.close(FS.getStream(stream));
      return 0;
    } catch (e) {
      if (typeof e === 'number' || e === 'longjmp') throw e;
      return ___setErrNo(1);
    }
  }

  function ___syscall146(which, varargs) {
    SYSCALLS.varargs = varargs;
    try {
      var stream = SYSCALLS.get(),
          iov = SYSCALLS.get(),
          iovcnt = SYSCALLS.get(),
          pwritten = SYSCALLS.get();
      var streamObj = FS.getStream(stream);
      if (!streamObj) return ___setErrNo(8);
      var iovs = [];
      for (var i = 0; i < iovcnt; i++) {
        var ptr = HEAP32[(((iov)+(i*8))>>2)];
        var len = HEAP32[(((iov)+(i*8+4))>>2)];
        iovs.push({
          'ptr': ptr,
          'len': len
        })
      }
      var written = FS.writev(streamObj, iovs);
      HEAP32[((pwritten)>>2)] = written;
      return 0;
    } catch (e) {
      if (typeof e === 'number' || e === 'longjmp') throw e;
      return ___setErrNo(1);
    }
  }

  function alignUp(x, multiple) {
    if (x % multiple > 0) {
      x += multiple - (x % multiple);
    }
    return x;
  }

  var wasmCode = Module['wasmCode'] || new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]);

  var buffer;
  buffer = HEAPU8.buffer;
  HEAP8 = new Int8Array(buffer);
  HEAP16 = new Int16Array(buffer);
  HEAP32 = new Int32Array(buffer);
  HEAPU8 = new Uint8Array(buffer);
  HEAPU16 = new Uint16Array(buffer);
  HEAPU32 = new Uint32Array(buffer);
  HEAPF32 = new Float32Array(buffer);
  HEAPF64 = new Float64Array(buffer);

  var __GLOBAL_BASE = 1024;
  var __heap_base = 25360,
      __heap_end = 5268240,
      __memory_base = 1024,
      __table_base = 0;
  var _malloc, _free, runPostSets, _main, _stack_alloc, _dynCall_vi, _dynCall_v, _dynCall_ii, _dynCall_i, _dynCall_fif, _dynCall_fifi, _dynCall_iiiii, _dynCall_iiii, _dynCall_iii, _dynCall_ffff, _dynCall_ff, _dynCall_iiff, _dynCall_iiiiii, _dynCall_viff, _dynCall_vii, _dynCall_viii, _dynCall_viif, _dynCall_viifi, _dynCall_viiff, _dynCall_viifff, _dynCall_viiif, _dynCall_viifffff, _dynCall_viiiff, _dynCall_viiifff, _dynCall_viiiffff, _dynCall_viiiffi, _dynCall_viiifffff, _dynCall_viiiif, _dynCall_viiiffffi, _dynCall_viiifffffi, _dynCall_viiii, _dynCall_viiiii, _dynCall_viiiiii, _dynCall_viiiiiii, _dynCall_viiiiiiii, _dynCall_viiiiiiiifi, _dynCall_iiiiiii, _dynCall_iiiiiifi, _dynCall_iiiiiiif, _dynCall_iiiiiiiff, _dynCall_iiiiiiifi, _dynCall_iiiiiiiiff, _dynCall_iiiiiiiifii, _dynCall_iiiiiif, _dynCall_iiiiif, _dynCall_iiif, _dynCall_iif, _dynCall_if, _dynCall_iiiiiiii, _dynCall_fi, _dynCall_f, _dynCall_iifff, _dynCall_iiffff, _dynCall_iiffffi, _dynCall_iifffffi, _dynCall_iifffii, _dynCall_iifi, _dynCall_iiffi, _dynCall_iifii, _dynCall_iifiif, _dynCall_iifiii, _dynCall_iifiiii, _dynCall_ifff, _dynCall_iff, _dynCall_iffff, _dynCall_iffffi, _dynCall_ifffffi, _dynCall_iffffii, _dynCall_iffi, _dynCall_ifi, _dynCall_ifii, _dynCall_ifiii, _dynCall_ifiiii, _dynCall_dii, _dynCall_d, _dynCall_viiiiif, _dynCall_viiiiiff, _dynCall_viiiiiif, _dynCall_viiiiiiff, _dynCall_viiiiiiif, _dynCall_viiiiiifi, _dynCall_viiiiiifii, _dynCall_viiiiiiiff, _dynCall_viiiiifff, _dynCall_viiiiiffff, _dynCall_viiiiiffi, _dynCall_viiiiiiffi, _dynCall_viiiiifii, _dynCall_viiiiiffii, _dynCall_viiiiiifi, _dynCall_viiiiifi, _dynCall_viiiiiifii, _dynCall_viiiiiiffii, _dynCall_viiiiifiii, _dynCall_viiiiifiiii, _dynCall_viiiiifiiiii;
  var exception_last = 0;

  var ABORT = false;
  var EXITSTATUS = 0;

  function assert(condition, text) {
    if (!condition) {
      abort('Assertion failed: ' + text);
    }
  }

  function setValue(ptr, value, type, noSafe) {
    type = type || 'i8';
    if (type.charAt(type.length - 1) === '*') type = 'i32';
    switch (type) {
      case 'i1': HEAP8[((ptr)>>0)] = value; break;
      case 'i8': HEAP8[((ptr)>>0)] = value; break;
      case 'i16': HEAP16[((ptr)>>1)] = value; break;
      case 'i32': HEAP32[((ptr)>>2)] = value; break;
      case 'i64': (tempI64 = [value>>>0, (tempDouble=value, (+(Math_abs(tempDouble))) >= 1.0 ? (tempDouble > 0.0 ? ((Math_min((+(Math_floor(tempDouble/4294967296.0))), 4294967295.0))|0)>>>0 : (~~((+(Math_ceil((tempDouble - +(((~~(tempDouble)))>>>0))/4294967296.0)))))>>>0) : 0)], HEAP32[((ptr)>>2)] = tempI64[0], HEAP32[(((ptr)+(4))>>2)] = tempI64[1]); break;
      case 'float': HEAPF32[((ptr)>>2)] = value; break;
      case 'double': HEAPF64[((ptr)>>3)] = value; break;
      default: abort('invalid type for setValue: ' + type);
    }
  }

  var ALLOC_NORMAL = 0;
  var ALLOC_STACK = 1;

  function Pointer_stringify(ptr, length) {
    if (length === 0 || !ptr) return '';
    var hasUtf = 0;
    var t;
    var i = 0;
    while (1) {
      t = HEAPU8[(((ptr)+(i))>>0)];
      if (t == 0 && !length) break;
      if (!length || i == length) break;
      i++;
    }
    if (!length) length = i;
    var ret = '';
    if (length > 0) {
      var str = UTF8ToString(ptr);
      return str;
    }
    return ret;
  }

  var UTF8Decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf8') : undefined;
  function UTF8ArrayToString(u8Array, idx, maxBytesToRead) {
    var endIdx = idx + maxBytesToRead;
    var endPtr = idx;
    while (u8Array[endPtr] && !(endPtr >= endIdx)) endPtr++;

    if (endPtr - idx > 16 && u8Array.subarray && UTF8Decoder) {
      return UTF8Decoder.decode(u8Array.subarray(idx, endPtr));
    } else {
      var str = '';
      while (idx < endPtr) {
        var u0 = u8Array[idx++];
        if (!(u0 & 0x80)) { str += String.fromCharCode(u0); continue; }
        var u1 = u8Array[idx++] & 63;
        if ((u0 & 0xE0) == 0xC0) { str += String.fromCharCode(((u0 & 31) << 6) | u1); continue; }
        var u2 = u8Array[idx++] & 63;
        if ((u0 & 0xF0) == 0xE0) {
          u0 = ((u0 & 15) << 12) | (u1 << 6) | u2;
        } else {
          if ((u0 & 0xF8) != 0xF0) {
            warnOnce('Invalid UTF-8 leading byte 0x' + u0.toString(16) + ' encountered when deserializing a UTF-8 string on the asm.js/wasm heap to a JS string. Trying to decode the string as Windows-1252.');
            return AsciiToString(u8Array);
          }
          u0 = ((u0 & 7) << 18) | (u1 << 12) | (u2 << 6) | (u8Array[idx++] & 63);
        }

        if (u0 < 0x10000) {
          str += String.fromCharCode(u0);
        } else {
          var ch = u0 - 0x10000;
          str += String.fromCharCode(0xD800 | (ch >> 10), 0xDC00 | (ch & 0x3FF));
        }
      }
    }
    return str;
  }

  function UTF8ToString(ptr, maxBytesToRead) {
    return ptr ? UTF8ArrayToString(HEAPU8, ptr, maxBytesToRead) : '';
  }

  function stringToUTF8Array(str, outU8Array, outIdx, maxBytesToWrite) {
    var startIdx = outIdx;
    var endIdx = outIdx + maxBytesToWrite;
    for (var i = 0; i < str.length; ++i) {
      var u = str.charCodeAt(i);
      if (u >= 0xD800 && u <= 0xDFFF) {
        var u_ = str.charCodeAt(++i);
        u = 0x10000 + ((u & 0x3FF) << 10) | (u_ & 0x3FF);
      }
      if (u <= 0x7F) {
        if (outIdx >= endIdx) break;
        outU8Array[outIdx++] = u;
      } else if (u <= 0x7FF) {
        if (outIdx + 1 >= endIdx) break;
        outU8Array[outIdx++] = 0xC0 | (u >> 6);
        outU8Array[outIdx++] = 0x80 | (u & 63);
      } else if (u <= 0xFFFF) {
        if (outIdx + 2 >= endIdx) break;
        outU8Array[outIdx++] = 0xE0 | (u >> 12);
        outU8Array[outIdx++] = 0x80 | ((u >> 6) & 63);
        outU8Array[outIdx++] = 0x80 | (u & 63);
      } else {
        if (outIdx + 3 >= endIdx) break;
        outU8Array[outIdx++] = 0xF0 | (u >> 18);
        outU8Array[outIdx++] = 0x80 | ((u >> 12) & 63);
        outU8Array[outIdx++] = 0x80 | ((u >> 6) & 63);
        outU8Array[outIdx++] = 0x80 | (u & 63);
      }
    }
    outU8Array[outIdx] = 0;
    return outIdx - startIdx;
  }

  function stringToUTF8(str, outPtr, maxBytesToWrite) {
    return stringToUTF8Array(str, HEAPU8, outPtr, maxBytesToWrite);
  }

  function lengthBytesUTF8(str) {
    var len = 0;
    for (var i = 0; i < str.length; ++i) {
      var c = str.charCodeAt(i);
      if (c <= 0x7F) {
        len++;
      } else if (c <= 0x7FF) {
        len += 2;
      } else if (c >= 0xD800 && c <= 0xDFFF) {
        len += 4; ++i;
      } else {
        len += 3;
      }
    }
    return len;
  }

  function writeAsciiToMemory(str, buffer, dontAddNull) {
    for (var i = 0; i < str.length; ++i) {
      HEAPU8[(((buffer)+(i))>>0)] = str.charCodeAt(i);
    }
    if (!dontAddNull) HEAPU8[(((buffer)+(str.length))>>0)] = 0;
  }

  function updateGlobalBufferAndViews(buf) {
    buffer = buf;
    Module['HEAP8'] = HEAP8 = new Int8Array(buf);
    Module['HEAP16'] = HEAP16 = new Int16Array(buf);
    Module['HEAP32'] = HEAP32 = new Int32Array(buf);
    Module['HEAPU8'] = HEAPU8 = new Uint8Array(buf);
    Module['HEAPU16'] = HEAPU16 = new Uint16Array(buf);
    Module['HEAPU32'] = HEAPU32 = new Uint32Array(buf);
    Module['HEAPF32'] = HEAPF32 = new Float32Array(buf);
    Module['HEAPF64'] = HEAPF64 = new Float64Array(buf);
  }

  var wasmMemory;

  var TOTAL_STACK = 5242880;
  var WASM_PAGE_SIZE = 65536;
  var ASMJS_PAGE_SIZE = 16777216;
  var MIN_TOTAL_MEMORY = 16777216;
  function getMemory(initial) {
    if (initial < MIN_TOTAL_MEMORY) {
      err('Warning: Not enough memory for stack. Needed ' + MIN_TOTAL_MEMORY + ' bytes, but only got ' + initial + ' bytes. Please increase the initial memory.');
      return null;
    }
    return wasmMemory;
  }

  var wasmTable;

  var DYNAMICTOP_PTR = 33344;
  STATICTOP = 33360;

  var abortDecorators = [];
  function abort(what) {
    if (what !== undefined) {
      Module.print(what);
      Module.printErr(what);
      what = JSON.stringify(what);
    } else {
      what = '';
    }
    ABORT = true;
    EXITSTATUS = 1;
    var extra = '\nIf this abort() is unexpected, build with -s ASSERTIONS=1 which can give more information.';
    var output = 'abort(' + what + ') at ' + new Error().stack + extra;
    if (abortDecorators) {
      abortDecorators.forEach(function(decorator) {
        output = decorator(output, what);
      });
    }
    throw output;
  }

  if (Module['preRun']) {
    if (typeof Module['preRun'] == 'function') Module['preRun'] = [Module['preRun']];
    while (Module['preRun'].length) {
      addOnPreRun(Module['preRun'].shift());
    }
  }

  function addOnPreRun(cb) {
    __ATPRERUN__.unshift(cb);
  }

  var runDependencies = 0;
  var runDependencyWatcher = null;
  var dependenciesFulfilled = null;

  function addDependency(id) {
    runDependencies++;
    if (Module['monitorRunDependencies']) {
      Module['monitorRunDependencies'](runDependencies);
    }
  }

  function removeDependency(id) {
    runDependencies--;
    if (Module['monitorRunDependencies']) {
      Module['monitorRunDependencies'](runDependencies);
    }
    if (runDependencies == 0) {
      if (runDependencyWatcher !== null) {
        clearInterval(runDependencyWatcher);
        runDependencyWatcher = null;
      }
      if (dependenciesFulfilled) {
        var callback = dependenciesFulfilled;
        dependenciesFulfilled = null;
        callback();
      }
    }
  }

  Module["preloadedImages"] = {};
  Module["preloadedAudios"] = {};

  function preRun() {
    if (Module['preRun']) {
      if (typeof Module['preRun'] == 'function') Module['preRun'] = [Module['preRun']];
      while (Module['preRun'].length) {
        addOnPreRun(Module['preRun'].shift());
      }
    }
    callRuntimeCallbacks(__ATPRERUN__);
  }

  function initRuntime() {
    callRuntimeCallbacks(__ATINIT__);
  }

  function postRun() {
    if (Module['postRun']) {
      if (typeof Module['postRun'] == 'function') Module['postRun'] = [Module['postRun']];
      while (Module['postRun'].length) {
        addOnPostRun(Module['postRun'].shift());
      }
    }
    callRuntimeCallbacks(__ATPOSTRUN__);
  }

  function addOnPostRun(cb) {
    __ATPOSTRUN__.unshift(cb);
  }

  var ENV = {};
  function getExecutableName() {
    return Module['thisProgram'] || './this.program';
  }

  function getEnvStrings() {
    if (!getEnvStrings.strings) {
      var lang = (typeof navigator === 'object' && navigator.languages && navigator.languages[0]) || 'C';
      var an = lang.split('-')[0];
      var anUpper = an.toUpperCase();
      var find = ['LANG', 'LC_ALL', 'LC_CTYPE', 'LC_MESSAGES'].filter(function (e) {
        return !ENV.hasOwnProperty(e);
      });
      find.forEach(function(e) {
        ENV[e] = lang;
      });
      getEnvStrings.strings = [];
      for (var i in ENV) {
        if (ENV.hasOwnProperty(i)) {
          getEnvStrings.strings.push(i + '=' + ENV[i]);
        }
      }
    }
    return getEnvStrings.strings;
  }

  var exit = function(status, implicit) {
    EXITSTATUS = status;
    if (!noExitRuntime) {
      if (implicit && Module['noExitRuntime']) {
        return;
      }
      var toThrow = new Error('process exited with ' + status);
      toThrow.status = status;
      throw toThrow;
    }
  };

  if (Module['onExit']) {
    addOnExit(Module['onExit']);
  }

  function addOnExit(cb) {
    __ATEXIT__.unshift(cb);
  }

  var FS = {
    root: null,
    mounts: [],
    devices: {},
    streams: [],
    nextInode: 1,
    nameTable: null,
    currentPath: '/',
    initialized: false,
    ignorePermissions: true,
    trackingDelegate: {},
    tracking: {
      openFlags: {
        READ: 1,
        WRITE: 2,
      },
    },
    ErrnoError: null,
    genericErrors: {},
    filesystems: null,
    syncFSRequests: 0,
    lookupPath: function(path, opts) {
      path = PATH.resolve(FS.currentPath, path);
      opts = opts || {};
      var defaults = {
        follow_mount: true,
        recurse_count: 0
      };
      for (var key in defaults) {
        if (opts[key] === undefined) {
          opts[key] = defaults[key];
        }
      }
      if (opts.recurse_count > 8) {
        throw new FS.ErrnoError(32);
      }
      var parts = PATH.normalizeArray(path.split('/').filter(p => !!p), false);
      var current = FS.root;
      var current_path = '/';
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        if (part === '.') {
          continue;
        }
        var lookup = FS.lookupNode(current, part);
        if (!lookup) {
          throw new FS.ErrnoError(2);
        }
        var traversed = PATH.join2(current_path, part);
        if (FS.isMountpoint(lookup) && (!opts.follow_mount || i == parts.length - 1)) {
          return { path: traversed, node: lookup };
        }
        if (!FS.isDir(lookup.mode)) {
          if (i < parts.length - 1) {
            throw new FS.ErrnoError(20);
          }
        }
        current = lookup;
        current_path = traversed;
      }
      return { path: current_path, node: current };
    },
    getPath: function(node) {
      var path;
      while (true) {
        if (FS.isRoot(node)) {
          var mount = node.mount.mountpoint;
          if (!path) return mount;
          return mount === '/' ? path : PATH.join2(mount, path);
        }
        path = path ? PATH.join2(node.name, path) : node.name;
        node = node.parent;
      }
    },
    hashName: function(parentid, name) {
      var ret = 0;
      for (var i = 0; i < name.length; i++) {
        ret = (ret << 5) - ret + name.charCodeAt(i) | 0;
      }
      return (parentid + ret) >>> 0;
    },
    hashAdd: function(node) {
      var hash = FS.hashName(node.parent.id, node.name);
      var bucket = hash % FS.nameTable.length;
      node.next = FS.nameTable[bucket];
      FS.nameTable[bucket] = node;
    },
    hashRemove: function(node) {
      var hash = FS.hashName(node.parent.id, node.name);
      var bucket = hash % FS.nameTable.length;
      if (FS.nameTable[bucket] === node) {
        FS.nameTable[bucket] = node.next;
      } else {
        var current = FS.nameTable[bucket];
        while (current) {
          if (current.next === node) {
            current.next = node.next;
            break;
          }
          current = current.next;
        }
      }
    },
    createNode: function(parent, name, mode, rdev) {
      var node = {
        parent: parent,
        mount: parent ? parent.mount : null,
        id: FS.nextInode++,
        name: name,
        mode: mode,
        node_ops: {},
        stream_ops: {},
        rdev: rdev,
      };
      if (parent) {
        FS.hashAdd(node);
      }
      return node;
    },
    destroyNode: function(node) {
      FS.hashRemove(node);
    },
    isDir: function(mode) { return (mode & 61440) === 16384 },
    isChrdev: function(mode) { return (mode & 61440) === 8192 },
    isBlkdev: function(mode) { return (mode & 61440) === 24576 },
    isSocket: function(mode) { return (mode & 49152) === 49152 },
    isFile: function(mode) { return (mode & 61440) === 32768 },
    isLink: function(mode) { return (mode & 61440) === 40960 },
    isMountpoint: function(node) { return node.mount && node.mount.mountpoint === FS.getPath(node) },
    isRoot: function(node) { return node.parent === node },
    mayRead: function(node) {
      var perms = FS.ignorePermissions ? 511 : node.mode;
      return (perms & 292) !== 0;
    },
    mayWrite: function(node) {
      var perms = FS.ignorePermissions ? 511 : node.mode;
      return (perms & 146) !== 0;
    },
    mayExec: function(node) {
      var perms = FS.ignorePermissions ? 511 : node.mode;
      return (perms & 73) !== 0;
    },
    node_ops: {
      getattr: function(node) {
        return {
          dev: FS.isChrdev(node.mode) || FS.isBlkdev(node.mode) ? node.id : 1,
          ino: node.id,
          mode: node.mode,
          nlink: 1,
          uid: 0,
          gid: 0,
          rdev: node.rdev,
          size: node.contents ? node.contents.length : 0,
          atime: new Date,
          mtime: new Date,
          ctime: new Date,
          blksize: 4096,
          blocks: Math.ceil((node.contents ? node.contents.length : 0) / 4096),
        };
      },
      setattr: function(node, attr) {
        if (attr.mode !== undefined) {
          node.mode = attr.mode;
        }
        if (attr.timestamp !== undefined) {
          node.timestamp = attr.timestamp;
        }
        if (attr.size !== undefined) {
          node.node_ops.truncate(node, attr.size);
        }
      },
      lookup: function(parent, name) {
        throw FS.genericErrors[44];
      },
      mknod: function(parent, name, mode, dev) {
        throw FS.genericErrors[28];
      },
      rename: function(old_node, new_dir, new_name) {
        if (FS.isDir(old_node.mode) && new_dir.mount !== old_node.mount) {
          throw new FS.ErrnoError(18);
        }
        FS.hashRemove(old_node);
        old_node.name = new_name;
        old_node.parent = new_dir;
        FS.hashAdd(old_node);
      },
      unlink: function(parent, name) {
        throw FS.genericErrors[28];
      },
      rmdir: function(parent, name) {
        throw FS.genericErrors[28];
      },
      readdir: function(node) {
        throw FS.genericErrors[28];
      },
      symlink: function(parent, newname, oldpath) {
        throw FS.genericErrors[28];
      },
      readlink: function(node) {
        throw FS.genericErrors[28];
      },
      truncate: function(node, len) {
        if (!node.contents) {
          node.contents = new Uint8Array(len);
          return;
        }
        if (node.contents.length == len) return;
        if (node.contents.length > len) {
          node.contents = node.contents.subarray(0, len);
        } else {
          var new_contents = new Uint8Array(len);
          new_contents.set(node.contents);
          node.contents = new_contents;
        }
      },
    },
    stream_ops: {
      open: function(stream) {
        var path = FS.getPath(stream.node);
        if (FS.trackingDelegate['onOpenFile']) {
          FS.trackingDelegate['onOpenFile'](path, stream.flags);
        }
      },
      close: function(stream) {
        if (FS.trackingDelegate['onCloseFile']) {
          FS.trackingDelegate['onCloseFile'](FS.getPath(stream.node));
        }
      },
      fsync: function(stream) {
        return 0;
      },
      read: function(stream, buffer, offset, length, position) {
        if (length === 0) return 0;
        var contents = stream.node.contents;
        if (position >= contents.length) return 0;
        var real_length = Math.min(contents.length - position, length);
        buffer.set(contents.subarray(position, position + real_length), offset);
        return real_length;
      },
      write: function(stream, buffer, offset, length, position, canOwn) {
        if (!length) return 0;
        var node = stream.node;
        node.timestamp = Date.now();
        if (buffer.subarray && (!node.contents || node.contents.buffer !== buffer.buffer)) {
          if (canOwn) {
            node.contents = buffer.subarray(offset, offset + length);
            return length;
          } else {
            node.contents = new Uint8Array(buffer.subarray(offset, offset + length));
            return length;
          }
        }
        var new_contents = new Uint8Array(length);
        new_contents.set(buffer.subarray(offset, offset + length));
        node.contents = new_contents;
        return length;
      },
      llseek: function(stream, offset, whence) {
        var position = offset;
        if (whence === 1) {
          position += stream.position;
        } else if (whence === 2) {
          if (FS.isFile(stream.node.mode)) {
            position += stream.node.contents.length;
          }
        }
        if (position < 0) {
          throw new FS.ErrnoError(22);
        }
        return position;
      },
      mmap: function(stream, length, position, prot, flags) {
        assert(prot === 1, 'Only PROT_READ is supported.');
        var ptr = _malloc(length);
        FS.stream_ops.read(stream, HEAPU8, ptr, length, position);
        return { ptr: ptr, allocated: true };
      },
      msync: function(stream, buffer, offset, length, mmapFlags) {
        return 0;
      },
      munmap: function(stream, buffer, offset, length, prot, flags) {
        return 0;
      }
    },
    createStream: function(node, flags, canRead, canWrite) {
      if (!canRead && !canWrite) {
        throw new FS.ErrnoError(22);
      }
      var stream = {
        node: node,
        path: FS.getPath(node),
        flags: flags,
        position: 0,
        stream_ops: node.stream_ops,
        ungotten: [],
        error: false,
      };
      FS.streams.push(stream);
      if (stream.stream_ops.open) {
        stream.stream_ops.open(stream);
      }
      return stream;
    },
    closeStream: function(fd) {
      var stream = FS.streams[fd];
      if (!stream) {
        throw new FS.ErrnoError(8);
      }
      if (stream.stream_ops.close) {
        stream.stream_ops.close(stream);
      }
      FS.streams[fd] = null;
    },
    getStream: function(fd) {
      return FS.streams[fd];
    },
    open: function(path, flags, mode) {
      if (path === "") {
        throw new FS.ErrnoError(2);
      }
      flags = typeof flags === 'string' ? FS.modeStringToFlags(flags) : flags;
      mode = typeof mode === 'undefined' ? 438 : mode;
      if (flags & 64) {
        mode = mode | 32768;
      } else {
        mode = 0;
      }
      var lookup = FS.lookupPath(path, {
        follow_mount: !(flags & 2048)
      });
      var node = lookup.node;
      var new_node_created = false;
      if (flags & 64) {
        if (node) {
          if (flags & 128) {
            throw new FS.ErrnoError(17);
          }
        } else {
          node = FS.mknod(path, mode, 0);
          new_node_created = true;
        }
      }
      if (!node) {
        throw new FS.ErrnoError(2);
      }
      if (FS.isDir(node.mode)) {
        if (flags & 2097151) {
          throw new FS.ErrnoError(21);
        }
      }
      if (!(flags & 2097152) && FS.isLink(node.mode)) {
        throw new FS.ErrnoError(40);
      }
      if (flags & 512) {
        FS.truncate(node, 0);
      }
      flags &= ~512;
      var canRead = (flags & 2097155) !== 2;
      var canWrite = (flags & 2097155) !== 0;
      if (new_node_created) {
        canWrite = true;
      }
      if (!new_node_created && !FS.mayRead(node)) {
        canRead = false;
      }
      if (!new_node_created && !FS.mayWrite(node)) {
        canWrite = false;
      }
      var stream = FS.createStream(node, flags, canRead, canWrite);
      stream.position = flags & 1024 ? node.contents.length : 0;
      return stream;
    },
    close: function(stream) {
      FS.closeStream(stream.fd);
    },
    llseek: function(stream, offset, whence) {
      stream.position = stream.stream_ops.llseek(stream, offset, whence);
      return stream.position;
    },
    read: function(stream, buffer, offset, length, position) {
      if (position === undefined) {
        position = stream.position;
      }
      var res = stream.stream_ops.read(stream, buffer, offset, length, position);
      stream.position += res;
      return res;
    },
    write: function(stream, buffer, offset, length, position, canOwn) {
      if (position === undefined) {
        position = stream.position;
      }
      var res = stream.stream_ops.write(stream, buffer, offset, length, position, canOwn);
      stream.position += res;
      return res;
    },
    writev: function(stream, iovs) {
      var total = 0;
      for (var i = 0; i < iovs.length; i++) {
        var iov = iovs[i];
        var view = HEAPU8.subarray(iov.ptr, iov.ptr + iov.len);
        total += FS.write(stream, view, 0, iov.len);
      }
      return total;
    },
    mknod: function(path, mode, dev) {
      var lookup = FS.lookupPath(path, {
        parent: true
      });
      var parent = lookup.node;
      var name = PATH.basename(path);
      if (!name || name === '.' || name === '..') {
        throw new FS.ErrnoError(2);
      }
      if (!FS.isDir(parent.mode)) {
        throw new FS.ErrnoError(20);
      }
      if (!FS.mayWrite(parent)) {
        throw new FS.ErrnoError(13);
      }
      var node = FS.createNode(parent, name, mode, dev);
      if (parent.node_ops.mknod) {
        parent.node_ops.mknod(parent, name, mode, dev);
      }
      return node;
    },
    mkdir: function(path, mode) {
      mode = mode | 16384 | 511;
      return FS.mknod(path, mode, 0);
    },
    mkdirTree: function(path, mode) {
      var dirs = path.split('/');
      var d = '';
      for (var i = 0; i < dirs.length; ++i) {
        if (!dirs[i]) continue;
        d += '/' + dirs[i];
        try {
          FS.mkdir(d, mode);
        } catch(e) {
          if (e.errno != 17) throw e;
        }
      }
    },
    rmdir: function(path) {
      var lookup = FS.lookupPath(path, {
        parent: true
      });
      var parent = lookup.node;
      var name = PATH.basename(path);
      var node = FS.lookupNode(parent, name);
      if (!node) {
        throw new FS.ErrnoError(2);
      }
      if (!FS.isDir(node.mode)) {
        throw new FS.ErrnoError(20);
      }
      if (Object.keys(node.contents).length) {
        throw new FS.ErrnoError(39);
      }
      if (!FS.mayWrite(parent)) {
        throw new FS.ErrnoError(13);
      }
      if (node.mount) {
        throw new FS.ErrnoError(16);
      }
      if (parent.node_ops.rmdir) {
        parent.node_ops.rmdir(parent, name);
      }
      FS.destroyNode(node);
    },
    rename: function(old_path, new_path) {
      var old_lookup = FS.lookupPath(old_path, {
        parent: true
      });
      var new_lookup = FS.lookupPath(new_path, {
        parent: true
      });
      var old_dir = old_lookup.node;
      var new_dir = new_lookup.node;
      var old_name = PATH.basename(old_path);
      var new_name = PATH.basename(new_path);
      var old_node = FS.lookupNode(old_dir, old_name);
      if (!old_node) {
        throw new FS.ErrnoError(2);
      }
      if (!FS.mayWrite(old_dir)) {
        throw new FS.ErrnoError(13);
      }
      if (FS.lookupNode(new_dir, new_name)) {
        throw new FS.ErrnoError(17);
      }
      if (old_node.mount) {
        throw new FS.ErrnoError(16);
      }
      if (new_dir.mount !== old_dir.mount) {
        throw new FS.ErrnoError(18);
      }
      if (old_dir.node_ops.rename) {
        old_dir.node_ops.rename(old_node, new_dir, new_name);
      } else {
        FS.node_ops.rename(old_node, new_dir, new_name);
      }
    },
    unlink: function(path) {
      var lookup = FS.lookupPath(path, {
        parent: true
      });
      var parent = lookup.node;
      var name = PATH.basename(path);
      var node = FS.lookupNode(parent, name);
      if (!node) {
        throw new FS.ErrnoError(2);
      }
      if (FS.isDir(node.mode)) {
        throw new FS.ErrnoError(21);
      }
      if (!FS.mayWrite(parent)) {
        throw new FS.ErrnoError(13);
      }
      if (parent.node_ops.unlink) {
        parent.node_ops.unlink(parent, name);
      }
      FS.destroyNode(node);
    },
    readlink: function(path) {
      var lookup = FS.lookupPath(path);
      var node = lookup.node;
      if (!node) {
        throw new FS.ErrnoError(2);
      }
      if (!FS.isLink(node.mode)) {
        throw new FS.ErrnoError(22);
      }
      return node.contents;
    },
    stat: function(path, dontFollow) {
      var lookup = FS.lookupPath(path, {
        follow: !dontFollow
      });
      var node = lookup.node;
      if (!node) {
        throw new FS.ErrnoError(2);
      }
      return node.node_ops.getattr(node);
    },
    lstat: function(path) {
      return FS.stat(path, true);
    },
    truncate: function(path, len) {
      var lookup = FS.lookupPath(path, {
        parent: false
      });
      var node = lookup.node;
      if (!node) {
        throw new FS.ErrnoError(2);
      }
      if (FS.isDir(node.mode)) {
        throw new FS.ErrnoError(21);
      }
      if (!FS.mayWrite(node)) {
        throw new FS.ErrnoError(13);
      }
      node.node_ops.truncate(node, len);
    },
    mount: function(type, opts, mountpoint) {
      var root = mountpoint === '/';
      var MFS = FS.filesystems[type];
      if (!MFS) {
        return ___setErrNo(2);
      }
      var node = FS.lookupPath(mountpoint, {
        follow_mount: false
      }).node;
      if (FS.isMountpoint(node)) {
        throw new FS.ErrnoError(16);
      }
      if (!FS.isDir(node.mode)) {
        throw new FS.ErrnoError(20);
      }
      var mount = {
        type: type,
        opts: opts,
        mountpoint: mountpoint,
        mounts: [],
      };
      var fs = new MFS(mount);
      mount.fs = fs;
      node.mount = mount;
      mount.root = fs.root;
      if (root) {
        FS.root = mount.root;
      }
    },
    init: function(input, output, error) {
      assert(!FS.init.initialized, 'FS.init was already called. If you want to initialize later with custom parameters, remove any earlier calls (such as in the generated HTML)');
      FS.init.initialized = true;
      FS.ErrnoError = function(errno) {
        this.errno = errno;
        for (var key in FS.genericErrors) {
          if (FS.genericErrors[key] === errno) {
            this.code = key;
            break;
          }
        }
        this.message = 'FS error';
        this.stack = new Error().stack;
      };
      FS.ErrnoError.prototype = new Error();
      FS.ErrnoError.prototype.constructor = FS.ErrnoError;
      [44].forEach(function(code) {
        FS.genericErrors[code] = FS.genericErrors[code] || code;
      });
      FS.filesystems = {
        "MEMFS": MEMFS
      };
      FS.createDefaultDirectories();
      FS.createDefaultDevices();
      FS.createSpecialDirectories();
      FS.filesystems['IDBFS'] = IDBFS;
      FS.filesystems['NODEFS'] = NODEFS;
      FS.filesystems['WORKERFS'] = WORKERFS;
    },
    createDefaultDirectories: function() {
      FS.mkdir('/tmp');
      FS.mkdir('/home');
      FS.mkdir('/home/web_user');
    },
    createDefaultDevices: function() {
      FS.mkdir('/dev');
      FS.mknod('/dev/null', 8192 | 511, 0);
      FS.mknod('/dev/tty', 8192 | 511, 0);
      FS.mknod('/dev/tty1', 8192 | 511, 0);
      var dev_random = String.fromCharCode(Math.random() * 256);
      for (var i = 1; i < 1024; i++) {
        dev_random += String.fromCharCode(Math.random() * 256);
      }
      FS.createDataFile('/dev/random', null, dev_random, true, true, false);
      FS.createDataFile('/dev/urandom', null, dev_random, true, true, false);
    },
    createSpecialDirectories: function() {
      FS.mkdir('/proc');
      FS.mkdir('/proc/self');
      FS.mkdir('/proc/self/fd');
      FS.mount({
        node_ops: {
          lookup: function(parent, name) {
            if (name === 'tty') {
              var tty = FS.getStream(1);
              if (!tty) return null;
              return tty.node;
            }
            var fd = parseInt(name, 10);
            if (isNaN(fd)) return null;
            var stream = FS.getStream(fd);
            if (!stream) return null;
            return stream.node;
          },
          setattr: function(node, attr) {},
          getattr: function(node) {
            var stream = FS.getStream(node.id);
            var path = stream ? FS.getPath(stream.node) : '';
            return {
              dev: 1,
              ino: node.id,
              mode: 40960 | 511,
              nlink: 1,
              uid: 0,
              gid: 0,
              rdev: 0,
              size: path.length,
              atime: new Date,
              mtime: new Date,
              ctime: new Date,
              blksize: 4096,
              blocks: 1,
            };
          },
          readlink: function(node) {
            var stream = FS.getStream(node.id);
            return stream ? FS.getPath(stream.node) : '';
          },
        }
      }, {}, '/proc/self/fd');
    },
    createDataFile: function(parent, name, data, canRead, canWrite, canOwn) {
      var mode = 32768 | (canRead ? 292 : 0) | (canWrite ? 146 : 0);
      var node = FS.createNode(parent, name, mode, 0);
      node.contents = data;
      node.timestamp = Date.now();
      if (canOwn) {
        node.contents = data;
      } else {
        node.contents = new Uint8Array(data);
      }
      return node;
    },
    modeStringToFlags: function(str) {
      var flags = 0;
      if (str.indexOf('r') !== -1) {
        flags |= 0;
      }
      if (str.indexOf('w') !== -1) {
        flags |= 1;
      }
      if (str.indexOf('a') !== -1) {
        flags |= 1024;
      }
      if (str.indexOf('+') !== -1) {
        flags |= 2;
      }
      if (str.indexOf('b') !== -1) {
        flags |= 2097152;
      }
      if (str.indexOf('x') !== -1) {
        flags |= 128;
      }
      if (str.indexOf('s') !== -1) {
        flags |= 4096;
      }
      if (str.indexOf('e') !== -1) {
        flags |= 524288;
      }
      if (str.indexOf('c') !== -1) {
        flags |= 1048576;
      }
      if (str.indexOf('l') !== -1) {
        flags |= 2048;
      }
      return flags;
    },
    allocate: function(stream, offset, length) {
      var node = stream.node;
      var contents = node.contents;
      var current_size = contents ? contents.length : 0;
      if (offset < current_size) {
        return;
      }
      var new_size = offset + length;
      if (new_size <= current_size) {
        return;
      }
      node.node_ops.truncate(node, new_size);
    },
    createPreloadedFile: function(parent, name, url, canRead, canWrite, onload, onerror, dontCreateFile) {
      function processData(data) {
        function finish(data) {
          if (!dontCreateFile) {
            FS.createDataFile(parent, name, data, canRead, canWrite, true);
          }
          if (onload) onload();
          removeDependency('fp ' + url);
        }
        var raw = new Uint8Array(data);
        if (url.endsWith('.gz')) {
          var d = new Zlib.Gunzip(raw).decompress();
          finish(d);
        } else {
          finish(raw);
        }
      }
      addDependency('fp ' + url);
      if (typeof url == 'string') {
        binaryenXhr(url, function(data) {
          processData(data);
        }, onerror);
      } else {
        processData(url);
      }
    },
  };
  var PATH = {
    splitPath: function(filename) {
      var splitPathRe = /^(\/?|)([\s\S]*?)((?:\.{1,2}|[^\/]+?|)(\.[^.\/]*|))(?:[\/]*)$/;
      return splitPathRe.exec(filename).slice(1);
    },
    normalizeArray: function(parts, allowAboveRoot) {
      var up = 0;
      for (var i = parts.length - 1; i >= 0; i--) {
        var last = parts[i];
        if (last === '.') {
          parts.splice(i, 1);
        } else if (last === '..') {
          parts.splice(i, 1);
          up++;
        } else if (up) {
          parts.splice(i, 1);
          up--;
        }
      }
      if (allowAboveRoot) {
        for (; up; up--) {
          parts.unshift('..');
        }
      }
      return parts;
    },
    normalize: function(path) {
      var isAbsolute = path.charAt(0) === '/',
          trailingSlash = path.substr(-1) === '/';
      path = PATH.normalizeArray(path.split('/').filter(p => !!p), !isAbsolute).join('/');
      if (!path && isAbsolute) {
        path = '/';
      }
      if (path && trailingSlash) {
        path += '/';
      }
      return (isAbsolute ? '/' : '') + path;
    },
    dirname: function(path) {
      var result = PATH.splitPath(path),
          root = result[0],
          dir = result[1];
      if (!root && !dir) {
        return '.';
      }
      if (dir) {
        dir = dir.substr(0, dir.length - 1);
      }
      return root + dir;
    },
    basename: function(path) {
      if (path === '/') return '/';
      var lastSlash = path.lastIndexOf('/');
      if (lastSlash === -1) return path;
      return path.substr(lastSlash + 1);
    },
    extname: function(path) {
      return PATH.splitPath(path)[3];
    },
    join: function() {
      var paths = Array.prototype.slice.call(arguments, 0);
      return PATH.normalize(paths.join('/'));
    },
    join2: function(l, r) {
      return PATH.normalize(l + '/' + r);
    },
  };

  var MEMFS = {
    ops_table: null,
    mount: function(mount) {
      return MEMFS.createNode(null, '/', 16384 | 511, 0);
    },
    createNode: function(parent, name, mode, dev) {
      var node = FS.createNode(parent, name, mode, dev);
      node.node_ops = MEMFS.node_ops;
      node.stream_ops = MEMFS.stream_ops;
      if (FS.isDir(node.mode)) {
        node.contents = {};
      }
      if (FS.isLink(node.mode)) {
        node.contents = [];
      }
      if (!FS.isDir(node.mode) && !FS.isLink(node.mode)) {
        node.contents = null;
      }
      return node;
    },
    node_ops: {
      getattr: FS.node_ops.getattr,
      setattr: FS.node_ops.setattr,
      lookup: function(parent, name) {
        var hash = FS.hashName(parent.id, name);
        var buket = hash % FS.nameTable.length;
        var current = FS.nameTable[buket];
        while (current) {
          var child = current;
          if (child.parent === parent && child.name === name) {
            return child;
          }
          current = child.next;
        }
        return null;
      },
      mknod: function(parent, name, mode, dev) {
        return MEMFS.createNode(parent, name, mode, dev);
      },
      rename: FS.node_ops.rename,
      unlink: function(parent, name) {
        var node = FS.lookupNode(parent, name);
        FS.destroyNode(node);
      },
      rmdir: function(parent, name) {
        var node = FS.lookupNode(parent, name);
        FS.destroyNode(node);
      },
      readdir: function(node) {
        var entries = ['.', '..'];
        for (var key in node.contents) {
          if (!node.contents.hasOwnProperty(key)) {
            continue;
          }
          entries.push(key);
        }
        return entries;
      },
      symlink: function(parent, newname, oldpath) {
        var node = MEMFS.createNode(parent, newname, 40960 | 511, 0);
        node.contents = oldpath;
        return node;
      },
      readlink: function(node) {
        if (!FS.isLink(node.mode)) {
          throw new FS.ErrnoError(22);
        }
        return node.contents;
      },
      truncate: FS.node_ops.truncate,
    },
    stream_ops: {
      read: FS.stream_ops.read,
      write: FS.stream_ops.write,
      llseek: FS.stream_ops.llseek,
      close: function(stream) {},
      mmap: FS.stream_ops.mmap,
      msync: FS.stream_ops.msync,
    }
  };
  var IDBFS = {};
  var NODEFS = {};
  var WORKERFS = {};

  var __ATEXIT__ = [];
  function callRuntimeCallbacks(callbacks) {
    while(callbacks.length > 0) {
      var callback = callbacks.shift();
      if (typeof callback == 'function') {
        callback();
        continue;
      }
      var func = callback.func;
      if (typeof func === 'number') {
        if (callback.arg === undefined) {
          Module['dynCall_v'](func);
        } else {
          Module['dynCall_vi'](func, callback.arg);
        }
      } else {
        func(callback.arg === undefined ? null : callback.arg);
      }
    }
  }

  function StringToAscii(str, out) {
    for (var i = 0; i < str.length; ++i) {
      out[i] = str.charCodeAt(i) & 0xFF;
    }
  }

  var read_;
  if (typeof process === 'object' && typeof process.versions === 'object' && typeof process.versions.node === 'string') {
    var fs = require('fs');
    var path = require('path');
    read_ = function(filename, binary) {
      filename = path['normalize'](filename);
      var ret = fs['readFileSync'](filename);
      if (!ret && filename != path['resolve'](filename)) {
        filename = path['join'](__dirname, '..', 'src', filename);
        ret = fs['readFileSync'](filename);
      }
      if (ret && !binary) ret = ret.toString();
      return ret;
    };
  } else if (typeof read !== 'undefined') {
    read_ = function(f) { return read(f) }
  }

  function readBinary(filename) {
    var ret = read_(filename, true);
    if (!ret.buffer) {
      ret = new Uint8Array(ret);
    }
    assert(ret.length > 0, 'binary file not found at ' + filename);
    return ret;
  }

  function getBinary(file) {
    try {
      if (file) {
        if (typeof file === 'string') {
          return readBinary(file);
        } else {
          return new Uint8Array(file);
        }
      }
    } catch (e) {
      err('Could not load wasm binary: ' + e);
    }
    return null;
  }

  function getBinaryPromise() {
    return new Promise(function(resolve, reject) {
      var wasm = getBinary(Module['wasmBinaryFile']);
      if (wasm) {
        return resolve(wasm);
      }
      if (typeof fetch !== 'function') {
        return reject(new Error('No fetch support. Please provide wasmBinaryFile with a valid path.'));
      }
      return fetch(Module['wasmBinaryFile']).then(function(response) {
        return response.arrayBuffer();
      }).then(function(buffer) {
        resolve(new Uint8Array(buffer));
      }).catch(reject);
    });
  }

  function createWasm() {
    var info = {
      'env': asmLibraryArg,
      'wasi_snapshot_preview1': asmLibraryArg
    };

    function receiveInstance(instance, module) {
      var exports = instance.exports;
      Module['asm'] = exports;
      _malloc = Module['_malloc'] = exports['malloc'];
      _free = Module['_free'] = exports['free'];
      _main = Module['_main'] = exports['main'];
      _emscripten_stack_init = Module['_emscripten_stack_init'] = exports['emscripten_stack_init'];
      _emscripten_stack_get_free = Module['_emscripten_stack_get_free'] = exports['emscripten_stack_get_free'];
      _emscripten_stack_get_base = Module['_emscripten_stack_get_base'] = exports['emscripten_stack_get_base'];
      _emscripten_stack_get_end = Module['_emscripten_stack_get_end'] = exports['emscripten_stack_get_end'];
      _emscripten_get_heap_size = Module['_emscripten_get_heap_size'] = exports['emscripten_get_heap_size'];
      _emscripten_resize_heap = Module['_emscripten_resize_heap'] = exports['emscripten_resize_heap'];
      _emscripten_get_sbrk_ptr = Module['_emscripten_get_sbrk_ptr'] = exports['emscripten_get_sbrk_ptr'];
      _emscripten_memcpy_big = Module['_emscripten_memcpy_big'] = exports['emscripten_memcpy_big'];
      _fflush = Module['_fflush'] = exports['fflush'];
      ___build_environment = Module['___build_environment'] = exports['__build_environment'];
      runPostSets = Module['runPostSets'] = exports['runPostSets'];
      stack_alloc = Module['_stack_alloc'] = exports['stack_alloc'];
      _dynCall_vi = Module['dynCall_vi'] = exports['dynCall_vi'];
      _dynCall_v = Module['dynCall_v'] = exports['dynCall_v'];
      _dynCall_ii = Module['dynCall_ii'] = exports['dynCall_ii'];
      _dynCall_i = Module['dynCall_i'] = exports['dynCall_i'];
      _dynCall_fif = Module['dynCall_fif'] = exports['dynCall_fif'];
      _dynCall_fifi = Module['dynCall_fifi'] = exports['dynCall_fifi'];
      _dynCall_iiiii = Module['dynCall_iiiii'] = exports['dynCall_iiiii'];
      _dynCall_iiii = Module['dynCall_iiii'] = exports['dynCall_iiii'];
      _dynCall_iii = Module['dynCall_iii'] = exports['dynCall_iii'];
      _dynCall_ffff = Module['dynCall_ffff'] = exports['dynCall_ffff'];
      _dynCall_ff = Module['dynCall_ff'] = exports['dynCall_ff'];
      _dynCall_iiff = Module['dynCall_iiff'] = exports['dynCall_iiff'];
      _dynCall_iiiiii = Module['dynCall_iiiiii'] = exports['dynCall_iiiiii'];
      _dynCall_viff = Module['dynCall_viff'] = exports['dynCall_viff'];
      _dynCall_vii = Module['dynCall_vii'] = exports['dynCall_vii'];
      _dynCall_viii = Module['dynCall_viii'] = exports['dynCall_viii'];
      _dynCall_viif = Module['dynCall_viif'] = exports['dynCall_viif'];
      _dynCall_viifi = Module['dynCall_viifi'] = exports['dynCall_viifi'];
      _dynCall_viiff = Module['dynCall_viiff'] = exports['dynCall_viiff'];
      _dynCall_viifff = Module['dynCall_viifff'] = exports['dynCall_viifff'];
      _dynCall_viiif = Module['dynCall_viiif'] = exports['dynCall_viiif'];
      _dynCall_viifffff = Module['dynCall_viifffff'] = exports['dynCall_viifffff'];
      _dynCall_viiiff = Module['dynCall_viiiff'] = exports['dynCall_viiiff'];
      _dynCall_viiifff = Module['dynCall_viiifff'] = exports['dynCall_viiifff'];
      _dynCall_viiiffff = Module['dynCall_viiiffff'] = exports['dynCall_viiiffff'];
      _dynCall_viiiffi = Module['dynCall_viiiffi'] = exports['dynCall_viiiffi'];
      _dynCall_viiifffff = Module['dynCall_viiifffff'] = exports['dynCall_viiifffff'];
      _dynCall_viiiif = Module['dynCall_viiiif'] = exports['dynCall_viiiif'];
      _dynCall_viiiffffi = Module['dynCall_viiiffffi'] = exports['dynCall_viiiffffi'];
      _dynCall_viiifffffi = Module['dynCall_viiifffffi'] = exports['dynCall_viiifffffi'];
      _dynCall_viiii = Module['dynCall_viiii'] = exports['dynCall_viiii'];
      _dynCall_viiiii = Module['dynCall_viiiii'] = exports['dynCall_viiiii'];
      _dynCall_viiiiii = Module['dynCall_viiiiii'] = exports['dynCall_viiiiii'];
      _dynCall_viiiiiii = Module['dynCall_viiiiiii'] = exports['dynCall_viiiiiii'];
      _dynCall_viiiiiiii = Module['dynCall_viiiiiiii'] = exports['dynCall_viiiiiiii'];
      _dynCall_viiiiiiiifi = Module['dynCall_viiiiiiiifi'] = exports['dynCall_viiiiiiiifi'];
      _dynCall_iiiiiii = Module['dynCall_iiiiiii'] = exports['dynCall_iiiiiii'];
      _dynCall_iiiiiifi = Module['dynCall_iiiiiifi'] = exports['dynCall_iiiiiifi'];
      _dynCall_iiiiiiif = Module['dynCall_iiiiiiif'] = exports['dynCall_iiiiiiif'];
      _dynCall_iiiiiiiff = Module['dynCall_iiiiiiiff'] = exports['dynCall_iiiiiiiff'];
      _dynCall_iiiiiiifi = Module['dynCall_iiiiiiifi'] = exports['dynCall_iiiiiiifi'];
      _dynCall_iiiiiiiiff = Module['dynCall_iiiiiiiiff'] = exports['dynCall_iiiiiiiiff'];
      _dynCall_iiiiiiiifii = Module['dynCall_iiiiiiiifii'] = exports['dynCall_iiiiiiiifii'];
      _dynCall_iiiiiif = Module['dynCall_iiiiiif'] = exports['dynCall_iiiiiif'];
      _dynCall_iiiiif = Module['dynCall_iiiiif'] = exports['dynCall_iiiiif'];
      _dynCall_iiif = Module['dynCall_iiif'] = exports['dynCall_iiif'];
      _dynCall_iif = Module['dynCall_iif'] = exports['dynCall_iif'];
      _dynCall_if = Module['dynCall_if'] = exports['dynCall_if'];
      _dynCall_iiiiiiii = Module['dynCall_iiiiiiii'] = exports['dynCall_iiiiiiii'];
      _dynCall_fi = Module['dynCall_fi'] = exports['dynCall_fi'];
      _dynCall_f = Module['dynCall_f'] = exports['dynCall_f'];
      _dynCall_iifff = Module['dynCall_iifff'] = exports['dynCall_iifff'];
      _dynCall_iiffff = Module['dynCall_iiffff'] = exports['dynCall_iiffff'];
      _dynCall_iiffffi = Module['dynCall_iiffffi'] = exports['dynCall_iiffffi'];
      _dynCall_iifffffi = Module['dynCall_iifffffi'] = exports['dynCall_iifffffi'];
      _dynCall_iifffii = Module['dynCall_iifffii'] = exports['dynCall_iifffii'];
      _dynCall_iifi = Module['dynCall_iifi'] = exports['dynCall_iifi'];
      _dynCall_iiffi = Module['dynCall_iiffi'] = exports['dynCall_iiffi'];
      _dynCall_iifii = Module['dynCall_iifii'] = exports['dynCall_iifii'];
      _dynCall_iifiif = Module['dynCall_iifiif'] = exports['dynCall_iifiif'];
      _dynCall_iifiii = Module['dynCall_iifiii'] = exports['dynCall_iifiii'];
      _dynCall_iifiiii = Module['dynCall_iifiiii'] = exports['dynCall_iifiiii'];
      _dynCall_ifff = Module['dynCall_ifff'] = exports['dynCall_ifff'];
      _dynCall_iff = Module['dynCall_iff'] = exports['dynCall_iff'];
      _dynCall_iffff = Module['dynCall_iffff'] = exports['dynCall_iffff'];
      _dynCall_iffffi = Module['dynCall_iffffi'] = exports['dynCall_iffffi'];
      _dynCall_ifffffi = Module['dynCall_ifffffi'] = exports['dynCall_ifffffi'];
      _dynCall_iffffii = Module['dynCall_iffffii'] = exports['dynCall_iffffii'];
      _dynCall_iffi = Module['dynCall_iffi'] = exports['dynCall_iffi'];
      _dynCall_ifi = Module['dynCall_ifi'] = exports['dynCall_ifi'];
      _dynCall_ifii = Module['dynCall_ifii'] = exports['dynCall_ifii'];
      _dynCall_ifiii = Module['dynCall_ifiii'] = exports['dynCall_ifiii'];
      _dynCall_ifiiii = Module['dynCall_ifiiii'] = exports['dynCall_ifiiii'];
      _dynCall_dii = Module['dynCall_dii'] = exports['dynCall_dii'];
      _dynCall_d = Module['dynCall_d'] = exports['dynCall_d'];
      _dynCall_viiiiif = Module['dynCall_viiiiif'] = exports['dynCall_viiiiif'];
      _dynCall_viiiiiff = Module['dynCall_viiiiiff'] = exports['dynCall_viiiiiff'];
      _dynCall_viiiiiif = Module['dynCall_viiiiiif'] = exports['dynCall_viiiiiif'];
      _dynCall_viiiiiiff = Module['dynCall_viiiiiiff'] = exports['dynCall_viiiiiiff'];
      _dynCall_viiiiiiif = Module['dynCall_viiiiiiif'] = exports['dynCall_viiiiiiif'];
      _dynCall_viiiiiifi = Module['dynCall_viiiiiifi'] = exports['dynCall_viiiiiifi'];
      _dynCall_viiiiiifii = Module['dynCall_viiiiiifii'] = exports['dynCall_viiiiiifii'];
      _dynCall_viiiiiiiff = Module['dynCall_viiiiiiiff'] = exports['dynCall_viiiiiiiff'];
      _dynCall_viiiiifff = Module['dynCall_viiiiifff'] = exports['dynCall_viiiiifff'];
      _dynCall_viiiiiffff = Module['dynCall_viiiiiffff'] = exports['dynCall_viiiiiffff'];
      _dynCall_viiiiiffi = Module['dynCall_viiiiiffi'] = exports['dynCall_viiiiiffi'];
      _dynCall_viiiiiiffi = Module['dynCall_viiiiiiffi'] = exports['dynCall_viiiiiiffi'];
      _dynCall_viiiiifii = Module['dynCall_viiiiifii'] = exports['dynCall_viiiiifii'];
      _dynCall_viiiiiffii = Module['dynCall_viiiiiffii'] = exports['dynCall_viiiiiffii'];
      _dynCall_viiiiiifi = Module['dynCall_viiiiiifi'] = exports['dynCall_viiiiiifi'];
      _dynCall_viiiiifi = Module['dynCall_viiiiifi'] = exports['dynCall_viiiiifi'];
      _dynCall_viiiiiifii = Module['dynCall_viiiiiifii'] = exports['dynCall_viiiiiifii'];
      _dynCall_viiiiiiffii = Module['dynCall_viiiiiiffii'] = exports['dynCall_viiiiiiffii'];
      _dynCall_viiiiifiii = Module['dynCall_viiiiifiii'] = exports['dynCall_viiiiifiii'];
      _dynCall_viiiiifiiii = Module['dynCall_viiiiifiiii'] = exports['dynCall_viiiiifiiii'];
      _dynCall_viiiiifiiiii = Module['dynCall_viiiiifiiiii'] = exports['dynCall_viiiiifiiiii'];
      wasmMemory = Module['asm']['memory'];
      updateGlobalBufferAndViews(wasmMemory.buffer);
      wasmTable = Module['asm']['__indirect_function_table'];
      assert(wasmTable, 'table not found in exports');
      addOnInit(Module['asm']['runPostSets']);
      removeDependency('wasm-instantiate');
    }
    addDependency('wasm-instantiate');
    if (Module['instantiateWasm']) {
      try {
        return Module['instantiateWasm'](info, receiveInstance);
      } catch (e) {
        err('Module.instantiateWasm callback failed with error: ' + e);
        return false;
      }
    }

    function instantiateArrayBuffer(receiver) {
      getBinaryPromise().then(function(binary) {
        return WebAssembly.instantiate(binary, info);
      }).then(receiver).catch(function(reason) {
        err('failed to asynchronously prepare wasm: ' + reason);
        abort(reason);
      });
    }

    instantiateArrayBuffer(receiveInstance);
    return {};
  }
  Module['asm'] = function(global, env, providedBuffer) {
    env = env || {};
    global = global || {};
    var exports = createWasm().exports;
    return exports;
  };
  Module['calledRun'] = false;
  if (Module['onRuntimeInitialized']) {
    addOnPostRun(Module['onRuntimeInitialized']);
  }
  function callMain(args) {
    assert(runDependencies == 0, 'cannot call main when async dependencies remain! (listen on Module.onRuntimeInitialized)');
    assert(__ATMAIN__.length == 0, 'cannot call main when there are still main functions to be run from previous runs, something is wrong');

    var ret = 0;
    try {
      if (Module['_main']) {
        var argc = args.length;
        var argv = stackAlloc((argc + 1) * 4);
        HEAP32[((argv)>>2)] = allocate(intArrayFromString(getExecutableName()), 'i8', ALLOC_NORMAL);
        for (var i = 0; i < argc; i++) {
          HEAP32[(((argv) + ((i+1)*4))>>2)] = allocate(intArrayFromString(args[i]), 'i8', ALLOC_NORMAL);
        }
        HEAP32[(((argv)+((argc+1)*4))>>2)] = 0;
        ret = Module['_main'](argc, argv, 0);
      }
      if (!Module['noExitRuntime']) {
        exit(ret, true);
      }
    } catch(e) {
      if (e instanceof Error && e.status !== undefined) {
        // process exited
        return;
      }
      var what = e;
      if (e && typeof e === 'object' && e.stack) {
        what = [e, e.stack];
      }
      err('exception thrown: ' + what);
      Module.quit(1, e);
    }
  }

  Module['run'] = function(args) {
    args = args || Module['arguments'];
    if (runDependencies > 0) {
      return;
    }
    preRun();
    if (runDependencies > 0) {
      return;
    }
    function doRun() {
      if (Module['calledRun']) return;
      Module['calledRun'] = true;
      if (ABORT) return;
      initRuntime();
      preMain();
      if (Module['onCustomMessage']) {
        Module['onCustomMessage'] = function(event) {
          var message = event.data;
          if (message['target'] === 'custom') {
            Module['onCustomMessage'](message);
          }
        };
      }
      if (runDependencies > 0) return;
      if (Module['onRuntimeInitialized']) Module['onRuntimeInitialized']();
      postRun();
    }
    if (Module['setStatus']) {
      Module['setStatus']('Running...');
      setTimeout(function() {
        setTimeout(function() {
          Module['setStatus']('');
        }, 1);
        doRun();
      }, 1);
    } else {
      doRun();
    }
  };

  Module['exit'] = exit;
  var warned = {};
  function warnOnce(text) {
    if (!warned[text]) {
      Module.printErr(text);
      warned[text] = 1;
    }
  }

  var Math_abs = Math.abs;
  var Math_cos = Math.cos;
  var Math_sin = Math.sin;
  var Math_tan = Math.tan;
  var Math_acos = Math.acos;
  var Math_asin = Math.asin;
  var Math_atan = Math.atan;
  var Math_atan2 = Math.atan2;
  var Math_sqrt = Math.sqrt;
  var Math_ceil = Math.ceil;
  var Math_floor = Math.floor;
  var Math_pow = Math.pow;
  var Math_imul = Math.imul;
  var Math_fround = Math.fround;
  var Math_round = Math.round;
  var Math_min = Math.min;
  var Math_clz32 = Math.clz32;
  var Math_max = Math.max;

  var runDependencies = 0;
  var runDependencyWatcher = null;
  var dependenciesFulfilled = null;

  var a, b;
  if (Module['preRun']) {
    if (typeof Module['preRun'] === 'function') Module['preRun'] = [Module['preRun']];
    while (Module['preRun'].length) {
      addOnPreRun(Module['preRun'].shift());
    }
  }
  initRuntime();

  var asm = createWasm();

  var _std_string_to_js_string_bridge = Module['_std_string_to_js_string_bridge'];
  var _emscripten_bind_btVector3_btVector3_2 = Module['_emscripten_bind_btVector3_btVector3_2'];
  var _emscripten_bind_btVector3_btVector3_3 = Module['_emscripten_bind_btVector3_btVector3_3'];
  var __emscripten_bind_btTransform_getBasis_0 = Module['__emscripten_bind_btTransform_getBasis_0'];
  var __emscripten_bind_btTransform_setBasis_1 = Module['__emscripten_bind_btTransform_setBasis_1'];

  var HEAPF32 = Module['HEAPF32'];
  var HEAP32 = Module['HEAP32'];

  function WrapperObject() {}
  WrapperObject.prototype = Object.create(WrapperObject.prototype);
  WrapperObject.prototype.constructor = WrapperObject;
  WrapperObject.prototype.__class__ = WrapperObject;
  WrapperObject.__cache__ = {};
  Module['WrapperObject'] = WrapperObject;
  WrapperObject.prototype.get_M_mat = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btMatrix3x3_get_M_mat_0(self);
    return rv;
  };
  WrapperObject.prototype.set_M_mat = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btMatrix3x3_set_M_mat_1(self, arg0_);
  };
  WrapperObject.prototype['get_M_mat'] = WrapperObject.prototype.get_M_mat;
  WrapperObject.prototype['set_M_mat'] = WrapperObject.prototype.set_M_mat;
  WrapperObject.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btMatrix3x3___destroy___0(self);
  };
  Module['btMatrix3x3'] = WrapperObject;

  function btQuadWord() { throw "cannot construct a btQuadWord, no constructor in IDL" }
  btQuadWord.prototype = Object.create(WrapperObject.prototype);
  btQuadWord.prototype.constructor = btQuadWord;
  btQuadWord.prototype.__class__ = btQuadWord;
  btQuadWord.__cache__ = {};
  Module['btQuadWord'] = btQuadWord;

  btQuadWord.prototype.x = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuadWord_x_0(self);
  };
  btQuadWord.prototype['x'] = btQuadWord.prototype.x;

  btQuadWord.prototype.y = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuadWord_y_0(self);
  };
  btQuadWord.prototype['y'] = btQuadWord.prototype.y;

  btQuadWord.prototype.z = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuadWord_z_0(self);
  };
  btQuadWord.prototype['z'] = btQuadWord.prototype.z;

  btQuadWord.prototype.w = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuadWord_w_0(self);
  };
  btQuadWord.prototype['w'] = btQuadWord.prototype.w;

  btQuadWord.prototype.setX = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btQuadWord_setX_1(self, arg0_);
  };
  btQuadWord.prototype['setX'] = btQuadWord.prototype.setX;

  btQuadWord.prototype.setY = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btQuadWord_setY_1(self, arg0_);
  };
  btQuadWord.prototype['setY'] = btQuadWord.prototype.setY;

  btQuadWord.prototype.setZ = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btQuadWord_setZ_1(self, arg0_);
  };
  btQuadWord.prototype['setZ'] = btQuadWord.prototype.setZ;

  btQuadWord.prototype.setW = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btQuadWord_setW_1(self, arg0_);
  };
  btQuadWord.prototype['setW'] = btQuadWord.prototype.setW;

  btQuadWord.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btQuadWord___destroy___0(self);
  };

  function btVector3(x, y, z) {
    if (x === undefined) {
      this.ptr = _emscripten_bind_btVector3_btVector3_0();
      WrapperObject.call(this);
      return;
    }
    if (y === undefined) {
      return;
    }
    if (z === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btVector3_btVector3_3(x, y, z);
    WrapperObject.call(this);
  }
  btVector3.prototype = Object.create(WrapperObject.prototype);
  btVector3.prototype.constructor = btVector3;
  btVector3.prototype.__class__ = btVector3;
  btVector3.__cache__ = {};
  Module['btVector3'] = btVector3;

  btVector3.prototype.length = function() {
    var self = this.ptr;
    return _emscripten_bind_btVector3_length_0(self);
  };
  btVector3.prototype['length'] = btVector3.prototype.length;

  btVector3.prototype.x = function() {
    var self = this.ptr;
    return _emscripten_bind_btVector3_x_0(self);
  };
  btVector3.prototype['x'] = btVector3.prototype.x;

  btVector3.prototype.y = function() {
    var self = this.ptr;
    return _emscripten_bind_btVector3_y_0(self);
  };
  btVector3.prototype['y'] = btVector3.prototype.y;

  btVector3.prototype.z = function() {
    var self = this.ptr;
    return _emscripten_bind_btVector3_z_0(self);
  };
  btVector3.prototype['z'] = btVector3.prototype.z;

  btVector3.prototype.setX = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btVector3_setX_1(self, arg0_);
  };
  btVector3.prototype['setX'] = btVector3.prototype.setX;

  btVector3.prototype.setY = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btVector3_setY_1(self, arg0_);
  };
  btVector3.prototype['setY'] = btVector3.prototype.setY;

  btVector3.prototype.setZ = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btVector3_setZ_1(self, arg0_);
  };
  btVector3.prototype['setZ'] = btVector3.prototype.setZ;

  btVector3.prototype.setValue = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btVector3_setValue_3(self, arg0_, arg1_, arg2_);
  };
  btVector3.prototype['setValue'] = btVector3.prototype.setValue;

  btVector3.prototype.normalize = function() {
    var self = this.ptr;
    _emscripten_bind_btVector3_normalize_0(self);
  };
  btVector3.prototype['normalize'] = btVector3.prototype.normalize;

  btVector3.prototype.rotate = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    var rv = _emscripten_bind_btVector3_rotate_2(self, arg0_, arg1_);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btVector3.prototype['rotate'] = btVector3.prototype.rotate;

  btVector3.prototype.dot = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    return _emscripten_bind_btVector3_dot_1(self, arg0_);
  };
  btVector3.prototype['dot'] = btVector3.prototype.dot;

  btVector3.prototype.op_mul = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btVector3_op_mul_1(self, arg0_);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btVector3.prototype['op_mul'] = btVector3.prototype.op_mul;

  btVector3.prototype.op_add = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btVector3_op_add_1(self, arg0_);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btVector3.prototype['op_add'] = btVector3.prototype.op_add;

  btVector3.prototype.op_sub = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btVector3_op_sub_1(self, arg0_);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btVector3.prototype['op_sub'] = btVector3.prototype.op_sub;

  btVector3.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btVector3___destroy___0(self);
  };

  function btVector4(x, y, z, w) {
    if (x === undefined) {
      this.ptr = _emscripten_bind_btVector4_btVector4_0();
      WrapperObject.call(this);
      return;
    }
    if (y === undefined) {
      return;
    }
    if (z === undefined) {
      return;
    }
    if (w === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btVector4_btVector4_4(x, y, z, w);
    WrapperObject.call(this);
  }
  btVector4.prototype = Object.create(btVector3.prototype);
  btVector4.prototype.constructor = btVector4;
  btVector4.prototype.__class__ = btVector4;
  btVector4.__cache__ = {};
  Module['btVector4'] = btVector4;

  btVector4.prototype.w = function() {
    var self = this.ptr;
    return _emscripten_bind_btVector4_w_0(self);
  };
  btVector4.prototype['w'] = btVector4.prototype.w;

  btVector4.prototype.setValue = function(arg0, arg1, arg2, arg3) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    var arg3_ = arg3;
    _emscripten_bind_btVector4_setValue_4(self, arg0_, arg1_, arg2_, arg3_);
  };
  btVector4.prototype['setValue'] = btVector4.prototype.setValue;

  btVector4.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btVector4___destroy___0(self);
  };

  function btQuaternion(x, y, z, w) {
    if (x === undefined) {
      this.ptr = _emscripten_bind_btQuaternion_btQuaternion_0();
      WrapperObject.call(this);
      return;
    }
    if (y === undefined) {
      return;
    }
    if (z === undefined) {
      return;
    }
    if (w === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btQuaternion_btQuaternion_4(x, y, z, w);
    WrapperObject.call(this);
  }
  btQuaternion.prototype = Object.create(btQuadWord.prototype);
  btQuaternion.prototype.constructor = btQuaternion;
  btQuaternion.prototype.__class__ = btQuaternion;
  btQuaternion.__cache__ = {};
  Module['btQuaternion'] = btQuaternion;

  btQuaternion.prototype.setValue = function(arg0, arg1, arg2, arg3) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    var arg3_ = arg3;
    _emscripten_bind_btQuaternion_setValue_4(self, arg0_, arg1_, arg2_, arg3_);
  };
  btQuaternion.prototype['setValue'] = btQuaternion.prototype.setValue;

  btQuaternion.prototype.setEulerZYX = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btQuaternion_setEulerZYX_3(self, arg0_, arg1_, arg2_);
  };
  btQuaternion.prototype['setEulerZYX'] = btQuaternion.prototype.setEulerZYX;

  btQuaternion.prototype.setRotation = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btQuaternion_setRotation_2(self, arg0_, arg1_);
  };
  btQuaternion.prototype['setRotation'] = btQuaternion.prototype.setRotation;

  btQuaternion.prototype.normalize = function() {
    var self = this.ptr;
    _emscripten_bind_btQuaternion_normalize_0(self);
  };
  btQuaternion.prototype['normalize'] = btQuaternion.prototype.normalize;

  btQuaternion.prototype.length2 = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuaternion_length2_0(self);
  };
  btQuaternion.prototype['length2'] = btQuaternion.prototype.length2;

  btQuaternion.prototype.length = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuaternion_length_0(self);
  };
  btQuaternion.prototype['length'] = btQuaternion.prototype.length;

  btQuaternion.prototype.dot = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    return _emscripten_bind_btQuaternion_dot_1(self, arg0_);
  };
  btQuaternion.prototype['dot'] = btQuaternion.prototype.dot;

  btQuaternion.prototype.normalized = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btQuaternion_normalized_0(self);
    return WrapperObject.getCache(btQuaternion)[rv];
  };
  btQuaternion.prototype['normalized'] = btQuaternion.prototype.normalized;

  btQuaternion.prototype.getAxis = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btQuaternion_getAxis_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btQuaternion.prototype['getAxis'] = btQuaternion.prototype.getAxis;

  btQuaternion.prototype.inverse = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btQuaternion_inverse_0(self);
    return WrapperObject.getCache(btQuaternion)[rv];
  };
  btQuaternion.prototype['inverse'] = btQuaternion.prototype.inverse;

  btQuaternion.prototype.getAngle = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuaternion_getAngle_0(self);
  };
  btQuaternion.prototype['getAngle'] = btQuaternion.prototype.getAngle;

  btQuaternion.prototype.getAngleShortestPath = function() {
    var self = this.ptr;
    return _emscripten_bind_btQuaternion_getAngleShortestPath_0(self);
  };
  btQuaternion.prototype['getAngleShortestPath'] = btQuaternion.prototype.getAngleShortestPath;

  btQuaternion.prototype.op_mul = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btQuaternion_op_mul_1(self, arg0_);
    return WrapperObject.getCache(btQuaternion)[rv];
  };
  btQuaternion.prototype['op_mul'] = btQuaternion.prototype.op_mul;

  btQuaternion.prototype.op_add = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btQuaternion_op_add_1(self, arg0_);
    return WrapperObject.getCache(btQuaternion)[rv];
  };
  btQuaternion.prototype['op_add'] = btQuaternion.prototype.op_add;

  btQuaternion.prototype.op_sub = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btQuaternion_op_sub_1(self, arg0_);
    return WrapperObject.getCache(btQuaternion)[rv];
  };
  btQuaternion.prototype['op_sub'] = btQuaternion.prototype.op_sub;

  btQuaternion.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btQuaternion___destroy___0(self);
  };

  function btMatrix3x3() {
    this.ptr = _emscripten_bind_btMatrix3x3_btMatrix3x3_0();
    WrapperObject.call(this);
  }
  btMatrix3x3.prototype = Object.create(WrapperObject.prototype);
  btMatrix3x3.prototype.constructor = btMatrix3x3;
  btMatrix3x3.prototype.__class__ = btMatrix3x3;
  btMatrix3x3.__cache__ = {};
  Module['btMatrix3x3'] = btMatrix3x3;

  btMatrix3x3.prototype.setEulerZYX = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btMatrix3x3_setEulerZYX_3(self, arg0_, arg1_, arg2_);
  };
  btMatrix3x3.prototype['setEulerZYX'] = btMatrix3x3.prototype.setEulerZYX;

  btMatrix3x3.prototype.getRotation = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btMatrix3x3_getRotation_1(self, arg0_);
  };
  btMatrix3x3.prototype['getRotation'] = btMatrix3x3.prototype.getRotation;

  btMatrix3x3.prototype.getRow = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btMatrix3x3_getRow_1(self, arg0_);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btMatrix3x3.prototype['getRow'] = btMatrix3x3.prototype.getRow;

  btMatrix3x3.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btMatrix3x3___destroy___0(self);
  };

  function btTransform(q, p) {
    if (q === undefined) {
      this.ptr = _emscripten_bind_btTransform_btTransform_0();
      WrapperObject.call(this);
      return;
    }
    if (p === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btTransform_btTransform_2(q.ptr, p.ptr);
    WrapperObject.call(this);
  }
  btTransform.prototype = Object.create(WrapperObject.prototype);
  btTransform.prototype.constructor = btTransform;
  btTransform.prototype.__class__ = btTransform;
  btTransform.__cache__ = {};
  Module['btTransform'] = btTransform;

  btTransform.prototype.setIdentity = function() {
    var self = this.ptr;
    _emscripten_bind_btTransform_setIdentity_0(self);
  };
  btTransform.prototype['setIdentity'] = btTransform.prototype.setIdentity;

  btTransform.prototype.setOrigin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btTransform_setOrigin_1(self, arg0_);
  };
  btTransform.prototype['setOrigin'] = btTransform.prototype.setOrigin;

  btTransform.prototype.setRotation = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btTransform_setRotation_1(self, arg0_);
  };
  btTransform.prototype['setRotation'] = btTransform.prototype.setRotation;

  btTransform.prototype.getOrigin = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btTransform_getOrigin_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btTransform.prototype['getOrigin'] = btTransform.prototype.getOrigin;

  btTransform.prototype.getRotation = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btTransform_getRotation_0(self);
    return WrapperObject.getCache(btQuaternion)[rv];
  };
  btTransform.prototype['getRotation'] = btTransform.prototype.getRotation;

  btTransform.prototype.getBasis = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btTransform_getBasis_0(self);
    return WrapperObject.getCache(btMatrix3x3)[rv];
  };
  btTransform.prototype['getBasis'] = btTransform.prototype.getBasis;

  btTransform.prototype.setBasis = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btTransform_setBasis_1(self, arg0_);
  };
  btTransform.prototype['setBasis'] = btTransform.prototype.setBasis;

  btTransform.prototype.inverse = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btTransform_inverse_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btTransform.prototype['inverse'] = btTransform.prototype.inverse;

  btTransform.prototype.op_mul = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btTransform_op_mul_1(self, arg0_);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btTransform.prototype['op_mul'] = btTransform.prototype.op_mul;

  btTransform.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btTransform___destroy___0(self);
  };

  function btMotionState() { throw "cannot construct a btMotionState, no constructor in IDL" }
  btMotionState.prototype = Object.create(WrapperObject.prototype);
  btMotionState.prototype.constructor = btMotionState;
  btMotionState.prototype.__class__ = btMotionState;
  btMotionState.__cache__ = {};
  Module['btMotionState'] = btMotionState;

  btMotionState.prototype.getWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btMotionState_getWorldTransform_1(self, arg0_);
  };
  btMotionState.prototype['getWorldTransform'] = btMotionState.prototype.getWorldTransform;

  btMotionState.prototype.setWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btMotionState_setWorldTransform_1(self, arg0_);
  };
  btMotionState.prototype['setWorldTransform'] = btMotionState.prototype.setWorldTransform;

  btMotionState.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btMotionState___destroy___0(self);
  };

  function btDefaultMotionState(startTrans, centerOfMassOffset) {
    if (startTrans === undefined) {
      this.ptr = _emscripten_bind_btDefaultMotionState_btDefaultMotionState_0();
      WrapperObject.call(this);
      return;
    }
    if (centerOfMassOffset === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btDefaultMotionState_btDefaultMotionState_2(startTrans.ptr, centerOfMassOffset.ptr);
    WrapperObject.call(this);
  }
  btDefaultMotionState.prototype = Object.create(btMotionState.prototype);
  btDefaultMotionState.prototype.constructor = btDefaultMotionState;
  btDefaultMotionState.prototype.__class__ = btDefaultMotionState;
  btDefaultMotionState.__cache__ = {};
  Module['btDefaultMotionState'] = btDefaultMotionState;

  btDefaultMotionState.prototype.getWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btDefaultMotionState_getWorldTransform_1(self, arg0_);
  };
  btDefaultMotionState.prototype['getWorldTransform'] = btDefaultMotionState.prototype.getWorldTransform;

  btDefaultMotionState.prototype.setWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btDefaultMotionState_setWorldTransform_1(self, arg0_);
  };
  btDefaultMotionState.prototype['setWorldTransform'] = btDefaultMotionState.prototype.setWorldTransform;

  btDefaultMotionState.prototype.get_M_graphicsWorldTrans = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btDefaultMotionState_get_M_graphicsWorldTrans_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btDefaultMotionState.prototype.set_M_graphicsWorldTrans = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btDefaultMotionState_set_M_graphicsWorldTrans_1(self, arg0_);
  };
  btDefaultMotionState.prototype['get_M_graphicsWorldTrans'] = btDefaultMotionState.prototype.get_M_graphicsWorldTrans;
  btDefaultMotionState.prototype['set_M_graphicsWorldTrans'] = btDefaultMotionState.prototype.set_M_graphicsWorldTrans;
  btDefaultMotionState.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDefaultMotionState___destroy___0(self);
  };

  function btCollisionObject() { throw "cannot construct a btCollisionObject, no constructor in IDL" }
  btCollisionObject.prototype = Object.create(WrapperObject.prototype);
  btCollisionObject.prototype.constructor = btCollisionObject;
  btCollisionObject.prototype.__class__ = btCollisionObject;
  btCollisionObject.__cache__ = {};
  Module['btCollisionObject'] = btCollisionObject;

  btCollisionObject.prototype.setAnisotropicFriction = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btCollisionObject_setAnisotropicFriction_2(self, arg0_, arg1_);
  };
  btCollisionObject.prototype['setAnisotropicFriction'] = btCollisionObject.prototype.setAnisotropicFriction;

  btCollisionObject.prototype.getCollisionShape = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObject_getCollisionShape_0(self);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btCollisionObject.prototype['getCollisionShape'] = btCollisionObject.prototype.getCollisionShape;

  btCollisionObject.prototype.setContactProcessingThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setContactProcessingThreshold_1(self, arg0_);
  };
  btCollisionObject.prototype['setContactProcessingThreshold'] = btCollisionObject.prototype.setContactProcessingThreshold;

  btCollisionObject.prototype.setActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setActivationState_1(self, arg0_);
  };
  btCollisionObject.prototype['setActivationState'] = btCollisionObject.prototype.setActivationState;

  btCollisionObject.prototype.forceActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_forceActivationState_1(self, arg0_);
  };
  btCollisionObject.prototype['forceActivationState'] = btCollisionObject.prototype.forceActivationState;

  btCollisionObject.prototype.activate = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_activate_1(self, arg0_);
  };
  btCollisionObject.prototype['activate'] = btCollisionObject.prototype.activate;

  btCollisionObject.prototype.isActive = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btCollisionObject_isActive_0(self));
  };
  btCollisionObject.prototype['isActive'] = btCollisionObject.prototype.isActive;

  btCollisionObject.prototype.isKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btCollisionObject_isKinematicObject_0(self));
  };
  btCollisionObject.prototype['isKinematicObject'] = btCollisionObject.prototype.isKinematicObject;

  btCollisionObject.prototype.isStaticObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btCollisionObject_isStaticObject_0(self));
  };
  btCollisionObject.prototype['isStaticObject'] = btCollisionObject.prototype.isStaticObject;

  btCollisionObject.prototype.isStaticOrKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btCollisionObject_isStaticOrKinematicObject_0(self));
  };
  btCollisionObject.prototype['isStaticOrKinematicObject'] = btCollisionObject.prototype.isStaticOrKinematicObject;

  btCollisionObject.prototype.setRestitution = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setRestitution_1(self, arg0_);
  };
  btCollisionObject.prototype['setRestitution'] = btCollisionObject.prototype.setRestitution;

  btCollisionObject.prototype.setFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setFriction_1(self, arg0_);
  };
  btCollisionObject.prototype['setFriction'] = btCollisionObject.prototype.setFriction;

  btCollisionObject.prototype.setRollingFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setRollingFriction_1(self, arg0_);
  };
  btCollisionObject.prototype['setRollingFriction'] = btCollisionObject.prototype.setRollingFriction;

  btCollisionObject.prototype.getWorldTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObject_getWorldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btCollisionObject.prototype['getWorldTransform'] = btCollisionObject.prototype.getWorldTransform;

  btCollisionObject.prototype.getCollisionFlags = function() {
    var self = this.ptr;
    return _emscripten_bind_btCollisionObject_getCollisionFlags_0(self);
  };
  btCollisionObject.prototype['getCollisionFlags'] = btCollisionObject.prototype.getCollisionFlags;

  btCollisionObject.prototype.setCollisionFlags = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setCollisionFlags_1(self, arg0_);
  };
  btCollisionObject.prototype['setCollisionFlags'] = btCollisionObject.prototype.setCollisionFlags;

  btCollisionObject.prototype.setWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCollisionObject_setWorldTransform_1(self, arg0_);
  };
  btCollisionObject.prototype['setWorldTransform'] = btCollisionObject.prototype.setWorldTransform;

  btCollisionObject.prototype.setCollisionShape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCollisionObject_setCollisionShape_1(self, arg0_);
  };
  btCollisionObject.prototype['setCollisionShape'] = btCollisionObject.prototype.setCollisionShape;

  btCollisionObject.prototype.setCcdMotionThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setCcdMotionThreshold_1(self, arg0_);
  };
  btCollisionObject.prototype['setCcdMotionThreshold'] = btCollisionObject.prototype.setCcdMotionThreshold;

  btCollisionObject.prototype.setCcdSweptSphereRadius = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setCcdSweptSphereRadius_1(self, arg0_);
  };
  btCollisionObject.prototype['setCcdSweptSphereRadius'] = btCollisionObject.prototype.setCcdSweptSphereRadius;

  btCollisionObject.prototype.getUserIndex = function() {
    var self = this.ptr;
    return _emscripten_bind_btCollisionObject_getUserIndex_0(self);
  };
  btCollisionObject.prototype['getUserIndex'] = btCollisionObject.prototype.getUserIndex;

  btCollisionObject.prototype.setUserIndex = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionObject_setUserIndex_1(self, arg0_);
  };
  btCollisionObject.prototype['setUserIndex'] = btCollisionObject.prototype.setUserIndex;

  btCollisionObject.prototype.getUserPointer = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObject_getUserPointer_0(self);
    return WrapperObject.getCache(VoidPtr)[rv];
  };
  btCollisionObject.prototype['getUserPointer'] = btCollisionObject.prototype.getUserPointer;

  btCollisionObject.prototype.setUserPointer = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCollisionObject_setUserPointer_1(self, arg0_);
  };
  btCollisionObject.prototype['setUserPointer'] = btCollisionObject.prototype.setUserPointer;

  btCollisionObject.prototype.getBroadphaseHandle = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObject_getBroadphaseHandle_0(self);
    return WrapperObject.getCache(btBroadphaseProxy)[rv];
  };
  btCollisionObject.prototype['getBroadphaseHandle'] = btCollisionObject.prototype.getBroadphaseHandle;

  btCollisionObject.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCollisionObject___destroy___0(self);
  };

  function btCollisionObjectWrapper() { throw "cannot construct a btCollisionObjectWrapper, no constructor in IDL" }
  btCollisionObjectWrapper.prototype = Object.create(WrapperObject.prototype);
  btCollisionObjectWrapper.prototype.constructor = btCollisionObjectWrapper;
  btCollisionObjectWrapper.prototype.__class__ = btCollisionObjectWrapper;
  btCollisionObjectWrapper.__cache__ = {};
  Module['btCollisionObjectWrapper'] = btCollisionObjectWrapper;

  btCollisionObjectWrapper.prototype.getWorldTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObjectWrapper_getWorldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btCollisionObjectWrapper.prototype['getWorldTransform'] = btCollisionObjectWrapper.prototype.getWorldTransform;

  btCollisionObjectWrapper.prototype.getCollisionObject = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObjectWrapper_getCollisionObject_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  btCollisionObjectWrapper.prototype['getCollisionObject'] = btCollisionObjectWrapper.prototype.getCollisionObject;

  btCollisionObjectWrapper.prototype.getCollisionShape = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btCollisionObjectWrapper_getCollisionShape_0(self);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btCollisionObjectWrapper.prototype['getCollisionShape'] = btCollisionObjectWrapper.prototype.getCollisionShape;

  btCollisionObjectWrapper.prototype.get_M_collisionObject = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btCollisionObjectWrapper_get_M_collisionObject_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  btCollisionObjectWrapper.prototype.set_M_collisionObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btCollisionObjectWrapper_set_M_collisionObject_1(self, arg0_);
  };
  btCollisionObjectWrapper.prototype['get_M_collisionObject'] = btCollisionObjectWrapper.prototype.get_M_collisionObject;
  btCollisionObjectWrapper.prototype['set_M_collisionObject'] = btCollisionObjectWrapper.prototype.set_M_collisionObject;
  btCollisionObjectWrapper.prototype.get_M_shape = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btCollisionObjectWrapper_get_M_shape_0(self);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btCollisionObjectWrapper.prototype.set_M_shape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btCollisionObjectWrapper_set_M_shape_1(self, arg0_);
  };
  btCollisionObjectWrapper.prototype['get_M_shape'] = btCollisionObjectWrapper.prototype.get_M_shape;
  btCollisionObjectWrapper.prototype['set_M_shape'] = btCollisionObjectWrapper.prototype.set_M_shape;
  btCollisionObjectWrapper.prototype.get_M_partId = function() {
    var self = this.ptr;
    return __emscripten_bind_btCollisionObjectWrapper_get_M_partId_0(self);
  };
  btCollisionObjectWrapper.prototype.set_M_partId = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btCollisionObjectWrapper_set_M_partId_1(self, arg0_);
  };
  btCollisionObjectWrapper.prototype['get_M_partId'] = btCollisionObjectWrapper.prototype.get_M_partId;
  btCollisionObjectWrapper.prototype['set_M_partId'] = btCollisionObjectWrapper.prototype.set_M_partId;
  btCollisionObjectWrapper.prototype.get_M_index = function() {
    var self = this.ptr;
    return __emscripten_bind_btCollisionObjectWrapper_get_M_index_0(self);
  };
  btCollisionObjectWrapper.prototype.set_M_index = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btCollisionObjectWrapper_set_M_index_1(self, arg0_);
  };
  btCollisionObjectWrapper.prototype['get_M_index'] = btCollisionObjectWrapper.prototype.get_M_index;
  btCollisionObjectWrapper.prototype['set_M_index'] = btCollisionObjectWrapper.prototype.set_M_index;
  btCollisionObjectWrapper.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCollisionObjectWrapper___destroy___0(self);
  };

  function RayResultCallback() { throw "cannot construct a RayResultCallback, no constructor in IDL" }
  RayResultCallback.prototype = Object.create(WrapperObject.prototype);
  RayResultCallback.prototype.constructor = RayResultCallback;
  RayResultCallback.prototype.__class__ = RayResultCallback;
  RayResultCallback.__cache__ = {};
  Module['RayResultCallback'] = RayResultCallback;

  RayResultCallback.prototype.hasHit = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_RayResultCallback_hasHit_0(self));
  };
  RayResultCallback.prototype['hasHit'] = RayResultCallback.prototype.hasHit;

  RayResultCallback.prototype.get_M_collisionObject = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_RayResultCallback_get_M_collisionObject_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  RayResultCallback.prototype.set_M_collisionObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_RayResultCallback_set_M_collisionObject_1(self, arg0_);
  };
  RayResultCallback.prototype['get_M_collisionObject'] = RayResultCallback.prototype.get_M_collisionObject;
  RayResultCallback.prototype['set_M_collisionObject'] = RayResultCallback.prototype.set_M_collisionObject;
  RayResultCallback.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_RayResultCallback___destroy___0(self);
  };

  function ClosestRayResultCallback(from, to) {
    this.ptr = _emscripten_bind_ClosestRayResultCallback_ClosestRayResultCallback_2(from.ptr, to.ptr);
    WrapperObject.call(this);
  }
  ClosestRayResultCallback.prototype = Object.create(RayResultCallback.prototype);
  ClosestRayResultCallback.prototype.constructor = ClosestRayResultCallback;
  ClosestRayResultCallback.prototype.__class__ = ClosestRayResultCallback;
  ClosestRayResultCallback.__cache__ = {};
  Module['ClosestRayResultCallback'] = ClosestRayResultCallback;

  ClosestRayResultCallback.prototype.hasHit = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_ClosestRayResultCallback_hasHit_0(self));
  };
  ClosestRayResultCallback.prototype['hasHit'] = ClosestRayResultCallback.prototype.hasHit;

  ClosestRayResultCallback.prototype.get_M_rayFromWorld = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestRayResultCallback_get_M_rayFromWorld_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestRayResultCallback.prototype.set_M_rayFromWorld = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestRayResultCallback_set_M_rayFromWorld_1(self, arg0_);
  };
  ClosestRayResultCallback.prototype['get_M_rayFromWorld'] = ClosestRayResultCallback.prototype.get_M_rayFromWorld;
  ClosestRayResultCallback.prototype['set_M_rayFromWorld'] = ClosestRayResultCallback.prototype.set_M_rayFromWorld;
  ClosestRayResultCallback.prototype.get_M_rayToWorld = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestRayResultCallback_get_M_rayToWorld_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestRayResultCallback.prototype.set_M_rayToWorld = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestRayResultCallback_set_M_rayToWorld_1(self, arg0_);
  };
  ClosestRayResultCallback.prototype['get_M_rayToWorld'] = ClosestRayResultCallback.prototype.get_M_rayToWorld;
  ClosestRayResultCallback.prototype['set_M_rayToWorld'] = ClosestRayResultCallback.prototype.set_M_rayToWorld;
  ClosestRayResultCallback.prototype.get_M_hitNormalWorld = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestRayResultCallback_get_M_hitNormalWorld_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestRayResultCallback.prototype.set_M_hitNormalWorld = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestRayResultCallback_set_M_hitNormalWorld_1(self, arg0_);
  };
  ClosestRayResultCallback.prototype['get_M_hitNormalWorld'] = ClosestRayResultCallback.prototype.get_M_hitNormalWorld;
  ClosestRayResultCallback.prototype['set_M_hitNormalWorld'] = ClosestRayResultCallback.prototype.set_M_hitNormalWorld;
  ClosestRayResultCallback.prototype.get_M_hitPointWorld = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestRayResultCallback_get_M_hitPointWorld_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestRayResultCallback.prototype.set_M_hitPointWorld = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestRayResultCallback_set_M_hitPointWorld_1(self, arg0_);
  };
  ClosestRayResultCallback.prototype['get_M_hitPointWorld'] = ClosestRayResultCallback.prototype.get_M_hitPointWorld;
  ClosestRayResultCallback.prototype['set_M_hitPointWorld'] = ClosestRayResultCallback.prototype.set_M_hitPointWorld;
  ClosestRayResultCallback.prototype.get_M_collisionObject = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestRayResultCallback_get_M_collisionObject_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  ClosestRayResultCallback.prototype.set_M_collisionObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestRayResultCallback_set_M_collisionObject_1(self, arg0_);
  };
  ClosestRayResultCallback.prototype['get_M_collisionObject'] = ClosestRayResultCallback.prototype.get_M_collisionObject;
  ClosestRayResultCallback.prototype['set_M_collisionObject'] = ClosestRayResultCallback.prototype.set_M_collisionObject;
  ClosestRayResultCallback.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_ClosestRayResultCallback___destroy___0(self);
  };

  function btCollisionShape() { throw "cannot construct a btCollisionShape, no constructor in IDL" }
  btCollisionShape.prototype = Object.create(WrapperObject.prototype);
  btCollisionShape.prototype.constructor = btCollisionShape;
  btCollisionShape.prototype.__class__ = btCollisionShape;
  btCollisionShape.__cache__ = {};
  Module['btCollisionShape'] = btCollisionShape;

  btCollisionShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCollisionShape_setLocalScaling_1(self, arg0_);
  };
  btCollisionShape.prototype['setLocalScaling'] = btCollisionShape.prototype.setLocalScaling;

  btCollisionShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCollisionShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCollisionShape.prototype['calculateLocalInertia'] = btCollisionShape.prototype.calculateLocalInertia;

  btCollisionShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCollisionShape_getShapeType_0(self);
  };
  btCollisionShape.prototype['getShapeType'] = btCollisionShape.prototype.getShapeType;

  btCollisionShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCollisionShape_setMargin_1(self, arg0_);
  };
  btCollisionShape.prototype['setMargin'] = btCollisionShape.prototype.setMargin;

  btCollisionShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCollisionShape_getMargin_0(self);
  };
  btCollisionShape.prototype['getMargin'] = btCollisionShape.prototype.getMargin;

  btCollisionShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCollisionShape___destroy___0(self);
  };

  function btConvexShape() { throw "cannot construct a btConvexShape, no constructor in IDL" }
  btConvexShape.prototype = Object.create(btCollisionShape.prototype);
  btConvexShape.prototype.constructor = btConvexShape;
  btConvexShape.prototype.__class__ = btConvexShape;
  btConvexShape.__cache__ = {};
  Module['btConvexShape'] = btConvexShape;

  btConvexShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConvexShape_setLocalScaling_1(self, arg0_);
  };
  btConvexShape.prototype['setLocalScaling'] = btConvexShape.prototype.setLocalScaling;

  btConvexShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btConvexShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btConvexShape.prototype['calculateLocalInertia'] = btConvexShape.prototype.calculateLocalInertia;

  btConvexShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btConvexShape_getShapeType_0(self);
  };
  btConvexShape.prototype['getShapeType'] = btConvexShape.prototype.getShapeType;

  btConvexShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConvexShape_setMargin_1(self, arg0_);
  };
  btConvexShape.prototype['setMargin'] = btConvexShape.prototype.setMargin;

  btConvexShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btConvexShape_getMargin_0(self);
  };
  btConvexShape.prototype['getMargin'] = btConvexShape.prototype.getMargin;

  btConvexShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConvexShape___destroy___0(self);
  };

  function btConvexTriangleMeshShape(meshInterface, calcAabb) {
    this.ptr = _emscripten_bind_btConvexTriangleMeshShape_btConvexTriangleMeshShape_2(meshInterface.ptr, !!(calcAabb));
    WrapperObject.call(this);
  }
  btConvexTriangleMeshShape.prototype = Object.create(btConvexShape.prototype);
  btConvexTriangleMeshShape.prototype.constructor = btConvexTriangleMeshShape;
  btConvexTriangleMeshShape.prototype.__class__ = btConvexTriangleMeshShape;
  btConvexTriangleMeshShape.__cache__ = {};
  Module['btConvexTriangleMeshShape'] = btConvexTriangleMeshShape;

  btConvexTriangleMeshShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConvexTriangleMeshShape_setLocalScaling_1(self, arg0_);
  };
  btConvexTriangleMeshShape.prototype['setLocalScaling'] = btConvexTriangleMeshShape.prototype.setLocalScaling;

  btConvexTriangleMeshShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btConvexTriangleMeshShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btConvexTriangleMeshShape.prototype['calculateLocalInertia'] = btConvexTriangleMeshShape.prototype.calculateLocalInertia;

  btConvexTriangleMeshShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btConvexTriangleMeshShape_getShapeType_0(self);
  };
  btConvexTriangleMeshShape.prototype['getShapeType'] = btConvexTriangleMeshShape.prototype.getShapeType;

  btConvexTriangleMeshShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConvexTriangleMeshShape_setMargin_1(self, arg0_);
  };
  btConvexTriangleMeshShape.prototype['setMargin'] = btConvexTriangleMeshShape.prototype.setMargin;

  btConvexTriangleMeshShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btConvexTriangleMeshShape_getMargin_0(self);
  };
  btConvexTriangleMeshShape.prototype['getMargin'] = btConvexTriangleMeshShape.prototype.getMargin;

  btConvexTriangleMeshShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConvexTriangleMeshShape___destroy___0(self);
  };

  function btBoxShape(boxHalfExtents) {
    this.ptr = _emscripten_bind_btBoxShape_btBoxShape_1(boxHalfExtents.ptr);
    WrapperObject.call(this);
  }
  btBoxShape.prototype = Object.create(btConvexShape.prototype);
  btBoxShape.prototype.constructor = btBoxShape;
  btBoxShape.prototype.__class__ = btBoxShape;
  btBoxShape.__cache__ = {};
  Module['btBoxShape'] = btBoxShape;

  btBoxShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btBoxShape_setLocalScaling_1(self, arg0_);
  };
  btBoxShape.prototype['setLocalScaling'] = btBoxShape.prototype.setLocalScaling;

  btBoxShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btBoxShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btBoxShape.prototype['calculateLocalInertia'] = btBoxShape.prototype.calculateLocalInertia;

  btBoxShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btBoxShape_getShapeType_0(self);
  };
  btBoxShape.prototype['getShapeType'] = btBoxShape.prototype.getShapeType;

  btBoxShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btBoxShape_setMargin_1(self, arg0_);
  };
  btBoxShape.prototype['setMargin'] = btBoxShape.prototype.setMargin;

  btBoxShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btBoxShape_getMargin_0(self);
  };
  btBoxShape.prototype['getMargin'] = btBoxShape.prototype.getMargin;

  btBoxShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btBoxShape___destroy___0(self);
  };

  function btCapsuleShape(radius, height) {
    this.ptr = _emscripten_bind_btCapsuleShape_btCapsuleShape_2(radius, height);
    WrapperObject.call(this);
  }
  btCapsuleShape.prototype = Object.create(btConvexShape.prototype);
  btCapsuleShape.prototype.constructor = btCapsuleShape;
  btCapsuleShape.prototype.__class__ = btCapsuleShape;
  btCapsuleShape.__cache__ = {};
  Module['btCapsuleShape'] = btCapsuleShape;

  btCapsuleShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCapsuleShape_setLocalScaling_1(self, arg0_);
  };
  btCapsuleShape.prototype['setLocalScaling'] = btCapsuleShape.prototype.setLocalScaling;

  btCapsuleShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCapsuleShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCapsuleShape.prototype['calculateLocalInertia'] = btCapsuleShape.prototype.calculateLocalInertia;

  btCapsuleShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCapsuleShape_getShapeType_0(self);
  };
  btCapsuleShape.prototype['getShapeType'] = btCapsuleShape.prototype.getShapeType;

  btCapsuleShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCapsuleShape_setMargin_1(self, arg0_);
  };
  btCapsuleShape.prototype['setMargin'] = btCapsuleShape.prototype.setMargin;

  btCapsuleShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCapsuleShape_getMargin_0(self);
  };
  btCapsuleShape.prototype['getMargin'] = btCapsuleShape.prototype.getMargin;

  btCapsuleShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCapsuleShape___destroy___0(self);
  };

  function btCapsuleShapeX(radius, height) {
    this.ptr = _emscripten_bind_btCapsuleShapeX_btCapsuleShapeX_2(radius, height);
    WrapperObject.call(this);
  }
  btCapsuleShapeX.prototype = Object.create(btCapsuleShape.prototype);
  btCapsuleShapeX.prototype.constructor = btCapsuleShapeX;
  btCapsuleShapeX.prototype.__class__ = btCapsuleShapeX;
  btCapsuleShapeX.__cache__ = {};
  Module['btCapsuleShapeX'] = btCapsuleShapeX;

  btCapsuleShapeX.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCapsuleShapeX_setLocalScaling_1(self, arg0_);
  };
  btCapsuleShapeX.prototype['setLocalScaling'] = btCapsuleShapeX.prototype.setLocalScaling;

  btCapsuleShapeX.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCapsuleShapeX_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCapsuleShapeX.prototype['calculateLocalInertia'] = btCapsuleShapeX.prototype.calculateLocalInertia;

  btCapsuleShapeX.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCapsuleShapeX_getShapeType_0(self);
  };
  btCapsuleShapeX.prototype['getShapeType'] = btCapsuleShapeX.prototype.getShapeType;

  btCapsuleShapeX.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCapsuleShapeX_setMargin_1(self, arg0_);
  };
  btCapsuleShapeX.prototype['setMargin'] = btCapsuleShapeX.prototype.setMargin;

  btCapsuleShapeX.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCapsuleShapeX_getMargin_0(self);
  };
  btCapsuleShapeX.prototype['getMargin'] = btCapsuleShapeX.prototype.getMargin;

  btCapsuleShapeX.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCapsuleShapeX___destroy___0(self);
  };

  function btCapsuleShapeZ(radius, height) {
    this.ptr = _emscripten_bind_btCapsuleShapeZ_btCapsuleShapeZ_2(radius, height);
    WrapperObject.call(this);
  }
  btCapsuleShapeZ.prototype = Object.create(btCapsuleShape.prototype);
  btCapsuleShapeZ.prototype.constructor = btCapsuleShapeZ;
  btCapsuleShapeZ.prototype.__class__ = btCapsuleShapeZ;
  btCapsuleShapeZ.__cache__ = {};
  Module['btCapsuleShapeZ'] = btCapsuleShapeZ;

  btCapsuleShapeZ.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCapsuleShapeZ_setLocalScaling_1(self, arg0_);
  };
  btCapsuleShapeZ.prototype['setLocalScaling'] = btCapsuleShapeZ.prototype.setLocalScaling;

  btCapsuleShapeZ.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCapsuleShapeZ_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCapsuleShapeZ.prototype['calculateLocalInertia'] = btCapsuleShapeZ.prototype.calculateLocalInertia;

  btCapsuleShapeZ.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCapsuleShapeZ_getShapeType_0(self);
  };
  btCapsuleShapeZ.prototype['getShapeType'] = btCapsuleShapeZ.prototype.getShapeType;

  btCapsuleShapeZ.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCapsuleShapeZ_setMargin_1(self, arg0_);
  };
  btCapsuleShapeZ.prototype['setMargin'] = btCapsuleShapeZ.prototype.setMargin;

  btCapsuleShapeZ.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCapsuleShapeZ_getMargin_0(self);
  };
  btCapsuleShapeZ.prototype['getMargin'] = btCapsuleShapeZ.prototype.getMargin;

  btCapsuleShapeZ.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCapsuleShapeZ___destroy___0(self);
  };

  function btCylinderShape(halfExtents) {
    this.ptr = _emscripten_bind_btCylinderShape_btCylinderShape_1(halfExtents.ptr);
    WrapperObject.call(this);
  }
  btCylinderShape.prototype = Object.create(btConvexShape.prototype);
  btCylinderShape.prototype.constructor = btCylinderShape;
  btCylinderShape.prototype.__class__ = btCylinderShape;
  btCylinderShape.__cache__ = {};
  Module['btCylinderShape'] = btCylinderShape;

  btCylinderShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCylinderShape_setLocalScaling_1(self, arg0_);
  };
  btCylinderShape.prototype['setLocalScaling'] = btCylinderShape.prototype.setLocalScaling;

  btCylinderShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCylinderShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCylinderShape.prototype['calculateLocalInertia'] = btCylinderShape.prototype.calculateLocalInertia;

  btCylinderShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCylinderShape_getShapeType_0(self);
  };
  btCylinderShape.prototype['getShapeType'] = btCylinderShape.prototype.getShapeType;

  btCylinderShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCylinderShape_setMargin_1(self, arg0_);
  };
  btCylinderShape.prototype['setMargin'] = btCylinderShape.prototype.setMargin;

  btCylinderShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCylinderShape_getMargin_0(self);
  };
  btCylinderShape.prototype['getMargin'] = btCylinderShape.prototype.getMargin;

  btCylinderShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCylinderShape___destroy___0(self);
  };

  function btCylinderShapeX(halfExtents) {
    this.ptr = _emscripten_bind_btCylinderShapeX_btCylinderShapeX_1(halfExtents.ptr);
    WrapperObject.call(this);
  }
  btCylinderShapeX.prototype = Object.create(btCylinderShape.prototype);
  btCylinderShapeX.prototype.constructor = btCylinderShapeX;
  btCylinderShapeX.prototype.__class__ = btCylinderShapeX;
  btCylinderShapeX.__cache__ = {};
  Module['btCylinderShapeX'] = btCylinderShapeX;

  btCylinderShapeX.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCylinderShapeX_setLocalScaling_1(self, arg0_);
  };
  btCylinderShapeX.prototype['setLocalScaling'] = btCylinderShapeX.prototype.setLocalScaling;

  btCylinderShapeX.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCylinderShapeX_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCylinderShapeX.prototype['calculateLocalInertia'] = btCylinderShapeX.prototype.calculateLocalInertia;

  btCylinderShapeX.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCylinderShapeX_getShapeType_0(self);
  };
  btCylinderShapeX.prototype['getShapeType'] = btCylinderShapeX.prototype.getShapeType;

  btCylinderShapeX.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCylinderShapeX_setMargin_1(self, arg0_);
  };
  btCylinderShapeX.prototype['setMargin'] = btCylinderShapeX.prototype.setMargin;

  btCylinderShapeX.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCylinderShapeX_getMargin_0(self);
  };
  btCylinderShapeX.prototype['getMargin'] = btCylinderShapeX.prototype.getMargin;

  btCylinderShapeX.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCylinderShapeX___destroy___0(self);
  };

  function btCylinderShapeZ(halfExtents) {
    this.ptr = _emscripten_bind_btCylinderShapeZ_btCylinderShapeZ_1(halfExtents.ptr);
    WrapperObject.call(this);
  }
  btCylinderShapeZ.prototype = Object.create(btCylinderShape.prototype);
  btCylinderShapeZ.prototype.constructor = btCylinderShapeZ;
  btCylinderShapeZ.prototype.__class__ = btCylinderShapeZ;
  btCylinderShapeZ.__cache__ = {};
  Module['btCylinderShapeZ'] = btCylinderShapeZ;

  btCylinderShapeZ.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCylinderShapeZ_setLocalScaling_1(self, arg0_);
  };
  btCylinderShapeZ.prototype['setLocalScaling'] = btCylinderShapeZ.prototype.setLocalScaling;

  btCylinderShapeZ.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCylinderShapeZ_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCylinderShapeZ.prototype['calculateLocalInertia'] = btCylinderShapeZ.prototype.calculateLocalInertia;

  btCylinderShapeZ.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCylinderShapeZ_getShapeType_0(self);
  };
  btCylinderShapeZ.prototype['getShapeType'] = btCylinderShapeZ.prototype.getShapeType;

  btCylinderShapeZ.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCylinderShapeZ_setMargin_1(self, arg0_);
  };
  btCylinderShapeZ.prototype['setMargin'] = btCylinderShapeZ.prototype.setMargin;

  btCylinderShapeZ.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCylinderShapeZ_getMargin_0(self);
  };
  btCylinderShapeZ.prototype['getMargin'] = btCylinderShapeZ.prototype.getMargin;

  btCylinderShapeZ.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCylinderShapeZ___destroy___0(self);
  };

  function btSphereShape(radius) {
    this.ptr = _emscripten_bind_btSphereShape_btSphereShape_1(radius);
    WrapperObject.call(this);
  }
  btSphereShape.prototype = Object.create(btConvexShape.prototype);
  btSphereShape.prototype.constructor = btSphereShape;
  btSphereShape.prototype.__class__ = btSphereShape;
  btSphereShape.__cache__ = {};
  Module['btSphereShape'] = btSphereShape;

  btSphereShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btSphereShape_setLocalScaling_1(self, arg0_);
  };
  btSphereShape.prototype['setLocalScaling'] = btSphereShape.prototype.setLocalScaling;

  btSphereShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btSphereShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btSphereShape.prototype['calculateLocalInertia'] = btSphereShape.prototype.calculateLocalInertia;

  btSphereShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btSphereShape_getShapeType_0(self);
  };
  btSphereShape.prototype['getShapeType'] = btSphereShape.prototype.getShapeType;

  btSphereShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btSphereShape_setMargin_1(self, arg0_);
  };
  btSphereShape.prototype['setMargin'] = btSphereShape.prototype.setMargin;

  btSphereShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btSphereShape_getMargin_0(self);
  };
  btSphereShape.prototype['getMargin'] = btSphereShape.prototype.getMargin;

  btSphereShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btSphereShape___destroy___0(self);
  };

  function btConeShape(radius, height) {
    this.ptr = _emscripten_bind_btConeShape_btConeShape_2(radius, height);
    WrapperObject.call(this);
  }
  btConeShape.prototype = Object.create(btConvexShape.prototype);
  btConeShape.prototype.constructor = btConeShape;
  btConeShape.prototype.__class__ = btConeShape;
  btConeShape.__cache__ = {};
  Module['btConeShape'] = btConeShape;

  btConeShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConeShape_setLocalScaling_1(self, arg0_);
  };
  btConeShape.prototype['setLocalScaling'] = btConeShape.prototype.setLocalScaling;

  btConeShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btConeShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btConeShape.prototype['calculateLocalInertia'] = btConeShape.prototype.calculateLocalInertia;

  btConeShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btConeShape_getShapeType_0(self);
  };
  btConeShape.prototype['getShapeType'] = btConeShape.prototype.getShapeType;

  btConeShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConeShape_setMargin_1(self, arg0_);
  };
  btConeShape.prototype['setMargin'] = btConeShape.prototype.setMargin;

  btConeShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btConeShape_getMargin_0(self);
  };
  btConeShape.prototype['getMargin'] = btConeShape.prototype.getMargin;

  btConeShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConeShape___destroy___0(self);
  };

  function btConvexHullShape(points, numPoints, stride) {
    if (points === undefined) {
      this.ptr = _emscripten_bind_btConvexHullShape_btConvexHullShape_0();
      WrapperObject.call(this);
      return;
    }
    if (numPoints === undefined) {
      return;
    }
    if (stride === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btConvexHullShape_btConvexHullShape_3(points.ptr, numPoints, stride);
    WrapperObject.call(this);
  }
  btConvexHullShape.prototype = Object.create(btConvexShape.prototype);
  btConvexHullShape.prototype.constructor = btConvexHullShape;
  btConvexHullShape.prototype.__class__ = btConvexHullShape;
  btConvexHullShape.__cache__ = {};
  Module['btConvexHullShape'] = btConvexHullShape;

  btConvexHullShape.prototype.addPoint = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = !!(arg1);
    _emscripten_bind_btConvexHullShape_addPoint_2(self, arg0_, arg1_);
  };
  btConvexHullShape.prototype['addPoint'] = btConvexHullShape.prototype.addPoint;

  btConvexHullShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConvexHullShape_setLocalScaling_1(self, arg0_);
  };
  btConvexHullShape.prototype['setLocalScaling'] = btConvexHullShape.prototype.setLocalScaling;

  btConvexHullShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btConvexHullShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btConvexHullShape.prototype['calculateLocalInertia'] = btConvexHullShape.prototype.calculateLocalInertia;

  btConvexHullShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btConvexHullShape_getShapeType_0(self);
  };
  btConvexHullShape.prototype['getShapeType'] = btConvexHullShape.prototype.getShapeType;

  btConvexHullShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConvexHullShape_setMargin_1(self, arg0_);
  };
  btConvexHullShape.prototype['setMargin'] = btConvexHullShape.prototype.setMargin;

  btConvexHullShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btConvexHullShape_getMargin_0(self);
  };
  btConvexHullShape.prototype['getMargin'] = btConvexHullShape.prototype.getMargin;

  btConvexHullShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConvexHullShape___destroy___0(self);
  };

  function btShapeHull(shape) {
    this.ptr = _emscripten_bind_btShapeHull_btShapeHull_1(shape.ptr);
    WrapperObject.call(this);
  }
  btShapeHull.prototype = Object.create(WrapperObject.prototype);
  btShapeHull.prototype.constructor = btShapeHull;
  btShapeHull.prototype.__class__ = btShapeHull;
  btShapeHull.__cache__ = {};
  Module['btShapeHull'] = btShapeHull;

  btShapeHull.prototype.buildHull = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    return !!(_emscripten_bind_btShapeHull_buildHull_1(self, arg0_));
  };
  btShapeHull.prototype['buildHull'] = btShapeHull.prototype.buildHull;

  btShapeHull.prototype.numVertices = function() {
    var self = this.ptr;
    return _emscripten_bind_btShapeHull_numVertices_0(self);
  };
  btShapeHull.prototype['numVertices'] = btShapeHull.prototype.numVertices;

  btShapeHull.prototype.getVertexPointer = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btShapeHull_getVertexPointer_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btShapeHull.prototype['getVertexPointer'] = btShapeHull.prototype.getVertexPointer;

  btShapeHull.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btShapeHull___destroy___0(self);
  };

  function btCompoundShape(enableDynamicAabbTree) {
    if (enableDynamicAabbTree === undefined) {
      this.ptr = _emscripten_bind_btCompoundShape_btCompoundShape_0();
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btCompoundShape_btCompoundShape_1(!!(enableDynamicAabbTree));
    WrapperObject.call(this);
  }
  btCompoundShape.prototype = Object.create(btCollisionShape.prototype);
  btCompoundShape.prototype.constructor = btCompoundShape;
  btCompoundShape.prototype.__class__ = btCompoundShape;
  btCompoundShape.__cache__ = {};
  Module['btCompoundShape'] = btCompoundShape;

  btCompoundShape.prototype.addChildShape = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCompoundShape_addChildShape_2(self, arg0_, arg1_);
  };
  btCompoundShape.prototype['addChildShape'] = btCompoundShape.prototype.addChildShape;

  btCompoundShape.prototype.removeChildShape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCompoundShape_removeChildShape_1(self, arg0_);
  };
  btCompoundShape.prototype['removeChildShape'] = btCompoundShape.prototype.removeChildShape;

  btCompoundShape.prototype.removeChildShapeByIndex = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCompoundShape_removeChildShapeByIndex_1(self, arg0_);
  };
  btCompoundShape.prototype['removeChildShapeByIndex'] = btCompoundShape.prototype.removeChildShapeByIndex;

  btCompoundShape.prototype.getNumChildShapes = function() {
    var self = this.ptr;
    return _emscripten_bind_btCompoundShape_getNumChildShapes_0(self);
  };
  btCompoundShape.prototype['getNumChildShapes'] = btCompoundShape.prototype.getNumChildShapes;

  btCompoundShape.prototype.getChildShape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btCompoundShape_getChildShape_1(self, arg0_);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btCompoundShape.prototype['getChildShape'] = btCompoundShape.prototype.getChildShape;

  btCompoundShape.prototype.updateChildTransform = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    var arg2_ = !!(arg2);
    _emscripten_bind_btCompoundShape_updateChildTransform_3(self, arg0_, arg1_, arg2_);
  };
  btCompoundShape.prototype['updateChildTransform'] = btCompoundShape.prototype.updateChildTransform;

  btCompoundShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btCompoundShape_setMargin_1(self, arg0_);
  };
  btCompoundShape.prototype['setMargin'] = btCompoundShape.prototype.setMargin;

  btCompoundShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btCompoundShape_getMargin_0(self);
  };
  btCompoundShape.prototype['getMargin'] = btCompoundShape.prototype.getMargin;

  btCompoundShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btCompoundShape_setLocalScaling_1(self, arg0_);
  };
  btCompoundShape.prototype['setLocalScaling'] = btCompoundShape.prototype.setLocalScaling;

  btCompoundShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btCompoundShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btCompoundShape.prototype['calculateLocalInertia'] = btCompoundShape.prototype.calculateLocalInertia;

  btCompoundShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btCompoundShape_getShapeType_0(self);
  };
  btCompoundShape.prototype['getShapeType'] = btCompoundShape.prototype.getShapeType;

  btCompoundShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCompoundShape___destroy___0(self);
  };

  function btStridingMeshInterface() { throw "cannot construct a btStridingMeshInterface, no constructor in IDL" }
  btStridingMeshInterface.prototype = Object.create(WrapperObject.prototype);
  btStridingMeshInterface.prototype.constructor = btStridingMeshInterface;
  btStridingMeshInterface.prototype.__class__ = btStridingMeshInterface;
  btStridingMeshInterface.__cache__ = {};
  Module['btStridingMeshInterface'] = btStridingMeshInterface;

  btStridingMeshInterface.prototype.setScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btStridingMeshInterface_setScaling_1(self, arg0_);
  };
  btStridingMeshInterface.prototype['setScaling'] = btStridingMeshInterface.prototype.setScaling;

  btStridingMeshInterface.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btStridingMeshInterface___destroy___0(self);
  };

  function btTriangleMesh(use32bitIndices, use4componentVertices) {
    if (use32bitIndices === undefined) {
      this.ptr = _emscripten_bind_btTriangleMesh_btTriangleMesh_0();
      WrapperObject.call(this);
      return;
    }
    if (use4componentVertices === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btTriangleMesh_btTriangleMesh_2(!!(use32bitIndices), !!(use4componentVertices));
    WrapperObject.call(this);
  }
  btTriangleMesh.prototype = Object.create(btStridingMeshInterface.prototype);
  btTriangleMesh.prototype.constructor = btTriangleMesh;
  btTriangleMesh.prototype.__class__ = btTriangleMesh;
  btTriangleMesh.__cache__ = {};
  Module['btTriangleMesh'] = btTriangleMesh;

  btTriangleMesh.prototype.addTriangle = function(arg0, arg1, arg2, arg3) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    var arg2_ = arg2.ptr;
    var arg3_ = !!(arg3);
    _emscripten_bind_btTriangleMesh_addTriangle_4(self, arg0_, arg1_, arg2_, arg3_);
  };
  btTriangleMesh.prototype['addTriangle'] = btTriangleMesh.prototype.addTriangle;

  btTriangleMesh.prototype.setScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btTriangleMesh_setScaling_1(self, arg0_);
  };
  btTriangleMesh.prototype['setScaling'] = btTriangleMesh.prototype.setScaling;

  btTriangleMesh.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btTriangleMesh___destroy___0(self);
  };

  function btConcaveShape() { throw "cannot construct a btConcaveShape, no constructor in IDL" }
  btConcaveShape.prototype = Object.create(btCollisionShape.prototype);
  btConcaveShape.prototype.constructor = btConcaveShape;
  btConcaveShape.prototype.__class__ = btConcaveShape;
  btConcaveShape.__cache__ = {};
  Module['btConcaveShape'] = btConcaveShape;

  btConcaveShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConcaveShape_setLocalScaling_1(self, arg0_);
  };
  btConcaveShape.prototype['setLocalScaling'] = btConcaveShape.prototype.setLocalScaling;

  btConcaveShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btConcaveShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btConcaveShape.prototype['calculateLocalInertia'] = btConcaveShape.prototype.calculateLocalInertia;

  btConcaveShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btConcaveShape_getShapeType_0(self);
  };
  btConcaveShape.prototype['getShapeType'] = btConcaveShape.prototype.getShapeType;

  btConcaveShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConcaveShape_setMargin_1(self, arg0_);
  };
  btConcaveShape.prototype['setMargin'] = btConcaveShape.prototype.setMargin;

  btConcaveShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btConcaveShape_getMargin_0(self);
  };
  btConcaveShape.prototype['getMargin'] = btConcaveShape.prototype.getMargin;

  btConcaveShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConcaveShape___destroy___0(self);
  };

  function btStaticPlaneShape(planeNormal, planeConstant) {
    this.ptr = _emscripten_bind_btStaticPlaneShape_btStaticPlaneShape_2(planeNormal.ptr, planeConstant);
    WrapperObject.call(this);
  }
  btStaticPlaneShape.prototype = Object.create(btConcaveShape.prototype);
  btStaticPlaneShape.prototype.constructor = btStaticPlaneShape;
  btStaticPlaneShape.prototype.__class__ = btStaticPlaneShape;
  btStaticPlaneShape.__cache__ = {};
  Module['btStaticPlaneShape'] = btStaticPlaneShape;

  btStaticPlaneShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btStaticPlaneShape_setLocalScaling_1(self, arg0_);
  };
  btStaticPlaneShape.prototype['setLocalScaling'] = btStaticPlaneShape.prototype.setLocalScaling;

  btStaticPlaneShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btStaticPlaneShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btStaticPlaneShape.prototype['calculateLocalInertia'] = btStaticPlaneShape.prototype.calculateLocalInertia;

  btStaticPlaneShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btStaticPlaneShape_getShapeType_0(self);
  };
  btStaticPlaneShape.prototype['getShapeType'] = btStaticPlaneShape.prototype.getShapeType;

  btStaticPlaneShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btStaticPlaneShape_setMargin_1(self, arg0_);
  };
  btStaticPlaneShape.prototype['setMargin'] = btStaticPlaneShape.prototype.setMargin;

  btStaticPlaneShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btStaticPlaneShape_getMargin_0(self);
  };
  btStaticPlaneShape.prototype['getMargin'] = btStaticPlaneShape.prototype.getMargin;

  btStaticPlaneShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btStaticPlaneShape___destroy___0(self);
  };

  function btBvhTriangleMeshShape(meshInterface, useQuantizedAabbCompression, buildBvh) {
    if (buildBvh === undefined) {
      this.ptr = _emscripten_bind_btBvhTriangleMeshShape_btBvhTriangleMeshShape_2(meshInterface.ptr, !!(useQuantizedAabbCompression));
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btBvhTriangleMeshShape_btBvhTriangleMeshShape_3(meshInterface.ptr, !!(useQuantizedAabbCompression), !!(buildBvh));
    WrapperObject.call(this);
  }
  btBvhTriangleMeshShape.prototype = Object.create(btConcaveShape.prototype);
  btBvhTriangleMeshShape.prototype.constructor = btBvhTriangleMeshShape;
  btBvhTriangleMeshShape.prototype.__class__ = btBvhTriangleMeshShape;
  btBvhTriangleMeshShape.__cache__ = {};
  Module['btBvhTriangleMeshShape'] = btBvhTriangleMeshShape;

  btBvhTriangleMeshShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btBvhTriangleMeshShape_setLocalScaling_1(self, arg0_);
  };
  btBvhTriangleMeshShape.prototype['setLocalScaling'] = btBvhTriangleMeshShape.prototype.setLocalScaling;

  btBvhTriangleMeshShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btBvhTriangleMeshShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btBvhTriangleMeshShape.prototype['calculateLocalInertia'] = btBvhTriangleMeshShape.prototype.calculateLocalInertia;

  btBvhTriangleMeshShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btBvhTriangleMeshShape_getShapeType_0(self);
  };
  btBvhTriangleMeshShape.prototype['getShapeType'] = btBvhTriangleMeshShape.prototype.getShapeType;

  btBvhTriangleMeshShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btBvhTriangleMeshShape_setMargin_1(self, arg0_);
  };
  btBvhTriangleMeshShape.prototype['setMargin'] = btBvhTriangleMeshShape.prototype.setMargin;

  btBvhTriangleMeshShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btBvhTriangleMeshShape_getMargin_0(self);
  };
  btBvhTriangleMeshShape.prototype['getMargin'] = btBvhTriangleMeshShape.prototype.getMargin;

  btBvhTriangleMeshShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btBvhTriangleMeshShape___destroy___0(self);
  };

  function btHeightfieldTerrainShape(heightStickWidth, heightStickLength, heightfieldData, heightScale, minHeight, maxHeight, upAxis, hdt, flipQuadEdges) {
    this.ptr = _emscripten_bind_btHeightfieldTerrainShape_btHeightfieldTerrainShape_9(heightStickWidth, heightStickLength, heightfieldData.ptr, heightScale, minHeight, maxHeight, upAxis, hdt, !!(flipQuadEdges));
    WrapperObject.call(this);
  }
  btHeightfieldTerrainShape.prototype = Object.create(btConcaveShape.prototype);
  btHeightfieldTerrainShape.prototype.constructor = btHeightfieldTerrainShape;
  btHeightfieldTerrainShape.prototype.__class__ = btHeightfieldTerrainShape;
  btHeightfieldTerrainShape.__cache__ = {};
  Module['btHeightfieldTerrainShape'] = btHeightfieldTerrainShape;

  btHeightfieldTerrainShape.prototype.setMargin = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btHeightfieldTerrainShape_setMargin_1(self, arg0_);
  };
  btHeightfieldTerrainShape.prototype['setMargin'] = btHeightfieldTerrainShape.prototype.setMargin;

  btHeightfieldTerrainShape.prototype.setLocalScaling = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btHeightfieldTerrainShape_setLocalScaling_1(self, arg0_);
  };
  btHeightfieldTerrainShape.prototype['setLocalScaling'] = btHeightfieldTerrainShape.prototype.setLocalScaling;

  btHeightfieldTerrainShape.prototype.calculateLocalInertia = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btHeightfieldTerrainShape_calculateLocalInertia_2(self, arg0_, arg1_);
  };
  btHeightfieldTerrainShape.prototype['calculateLocalInertia'] = btHeightfieldTerrainShape.prototype.calculateLocalInertia;

  btHeightfieldTerrainShape.prototype.getShapeType = function() {
    var self = this.ptr;
    return _emscripten_bind_btHeightfieldTerrainShape_getShapeType_0(self);
  };
  btHeightfieldTerrainShape.prototype['getShapeType'] = btHeightfieldTerrainShape.prototype.getShapeType;

  btHeightfieldTerrainShape.prototype.getMargin = function() {
    var self = this.ptr;
    return _emscripten_bind_btHeightfieldTerrainShape_getMargin_0(self);
  };
  btHeightfieldTerrainShape.prototype['getMargin'] = btHeightfieldTerrainShape.prototype.getMargin;

  btHeightfieldTerrainShape.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btHeightfieldTerrainShape___destroy___0(self);
  };

  function btDefaultCollisionConstructionInfo() {
    this.ptr = _emscripten_bind_btDefaultCollisionConstructionInfo_btDefaultCollisionConstructionInfo_0();
    WrapperObject.call(this);
  }
  btDefaultCollisionConstructionInfo.prototype = Object.create(WrapperObject.prototype);
  btDefaultCollisionConstructionInfo.prototype.constructor = btDefaultCollisionConstructionInfo;
  btDefaultCollisionConstructionInfo.prototype.__class__ = btDefaultCollisionConstructionInfo;
  btDefaultCollisionConstructionInfo.__cache__ = {};
  Module['btDefaultCollisionConstructionInfo'] = btDefaultCollisionConstructionInfo;

  btDefaultCollisionConstructionInfo.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDefaultCollisionConstructionInfo___destroy___0(self);
  };

  function btPersistentManifold(body0, body1, islandId, contactAddedCallback) {
    this.ptr = _emscripten_bind_btPersistentManifold_btPersistentManifold_4(body0.ptr, body1.ptr, islandId, contactAddedCallback);
    WrapperObject.call(this);
  }
  btPersistentManifold.prototype = Object.create(WrapperObject.prototype);
  btPersistentManifold.prototype.constructor = btPersistentManifold;
  btPersistentManifold.prototype.__class__ = btPersistentManifold;
  btPersistentManifold.__cache__ = {};
  Module['btPersistentManifold'] = btPersistentManifold;

  btPersistentManifold.prototype.getBody0 = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPersistentManifold_getBody0_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  btPersistentManifold.prototype['getBody0'] = btPersistentManifold.prototype.getBody0;

  btPersistentManifold.prototype.getBody1 = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPersistentManifold_getBody1_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  btPersistentManifold.prototype['getBody1'] = btPersistentManifold.prototype.getBody1;

  btPersistentManifold.prototype.getNumContacts = function() {
    var self = this.ptr;
    return _emscripten_bind_btPersistentManifold_getNumContacts_0(self);
  };
  btPersistentManifold.prototype['getNumContacts'] = btPersistentManifold.prototype.getNumContacts;

  btPersistentManifold.prototype.getContactPoint = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btPersistentManifold_getContactPoint_1(self, arg0_);
    return WrapperObject.getCache(btManifoldPoint)[rv];
  };
  btPersistentManifold.prototype['getContactPoint'] = btPersistentManifold.prototype.getContactPoint;

  btPersistentManifold.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btPersistentManifold___destroy___0(self);
  };

  function btDispatcher() { throw "cannot construct a btDispatcher, no constructor in IDL" }
  btDispatcher.prototype = Object.create(WrapperObject.prototype);
  btDispatcher.prototype.constructor = btDispatcher;
  btDispatcher.prototype.__class__ = btDispatcher;
  btDispatcher.__cache__ = {};
  Module['btDispatcher'] = btDispatcher;

  btDispatcher.prototype.getNumManifolds = function() {
    var self = this.ptr;
    return _emscripten_bind_btDispatcher_getNumManifolds_0(self);
  };
  btDispatcher.prototype['getNumManifolds'] = btDispatcher.prototype.getNumManifolds;

  btDispatcher.prototype.getManifoldByIndexInternal = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btDispatcher_getManifoldByIndexInternal_1(self, arg0_);
    return WrapperObject.getCache(btPersistentManifold)[rv];
  };
  btDispatcher.prototype['getManifoldByIndexInternal'] = btDispatcher.prototype.getManifoldByIndexInternal;

  btDispatcher.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDispatcher___destroy___0(self);
  };

  function btCollisionConfiguration() { throw "cannot construct a btCollisionConfiguration, no constructor in IDL" }
  btCollisionConfiguration.prototype = Object.create(WrapperObject.prototype);
  btCollisionConfiguration.prototype.constructor = btCollisionConfiguration;
  btCollisionConfiguration.prototype.__class__ = btCollisionConfiguration;
  btCollisionConfiguration.__cache__ = {};
  Module['btCollisionConfiguration'] = btCollisionConfiguration;

  btCollisionConfiguration.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btCollisionConfiguration___destroy___0(self);
  };

  function btDefaultCollisionConfiguration(constructionInfo) {
    if (constructionInfo === undefined) {
      this.ptr = _emscripten_bind_btDefaultCollisionConfiguration_btDefaultCollisionConfiguration_0();
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btDefaultCollisionConfiguration_btDefaultCollisionConfiguration_1(constructionInfo.ptr);
    WrapperObject.call(this);
  }
  btDefaultCollisionConfiguration.prototype = Object.create(btCollisionConfiguration.prototype);
  btDefaultCollisionConfiguration.prototype.constructor = btDefaultCollisionConfiguration;
  btDefaultCollisionConfiguration.prototype.__class__ = btDefaultCollisionConfiguration;
  btDefaultCollisionConfiguration.__cache__ = {};
  Module['btDefaultCollisionConfiguration'] = btDefaultCollisionConfiguration;

  btDefaultCollisionConfiguration.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDefaultCollisionConfiguration___destroy___0(self);
  };

  function btDispatcherInfo() { throw "cannot construct a btDispatcherInfo, no constructor in IDL" }
  btDispatcherInfo.prototype = Object.create(WrapperObject.prototype);
  btDispatcherInfo.prototype.constructor = btDispatcherInfo;
  btDispatcherInfo.prototype.__class__ = btDispatcherInfo;
  btDispatcherInfo.__cache__ = {};
  Module['btDispatcherInfo'] = btDispatcherInfo;

  btDispatcherInfo.prototype.get_M_timeStep = function() {
    var self = this.ptr;
    return __emscripten_bind_btDispatcherInfo_get_M_timeStep_0(self);
  };
  btDispatcherInfo.prototype.set_M_timeStep = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btDispatcherInfo_set_M_timeStep_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_timeStep'] = btDispatcherInfo.prototype.get_M_timeStep;
  btDispatcherInfo.prototype['set_M_timeStep'] = btDispatcherInfo.prototype.set_M_timeStep;
  btDispatcherInfo.prototype.get_M_stepCount = function() {
    var self = this.ptr;
    return __emscripten_bind_btDispatcherInfo_get_M_stepCount_0(self);
  };
  btDispatcherInfo.prototype.set_M_stepCount = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btDispatcherInfo_set_M_stepCount_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_stepCount'] = btDispatcherInfo.prototype.get_M_stepCount;
  btDispatcherInfo.prototype['set_M_stepCount'] = btDispatcherInfo.prototype.set_M_stepCount;
  btDispatcherInfo.prototype.get_M_dispatchFunc = function() {
    var self = this.ptr;
    return __emscripten_bind_btDispatcherInfo_get_M_dispatchFunc_0(self);
  };
  btDispatcherInfo.prototype.set_M_dispatchFunc = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btDispatcherInfo_set_M_dispatchFunc_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_dispatchFunc'] = btDispatcherInfo.prototype.get_M_dispatchFunc;
  btDispatcherInfo.prototype['set_M_dispatchFunc'] = btDispatcherInfo.prototype.set_M_dispatchFunc;
  btDispatcherInfo.prototype.get_M_timeOfImpact = function() {
    var self = this.ptr;
    return __emscripten_bind_btDispatcherInfo_get_M_timeOfImpact_0(self);
  };
  btDispatcherInfo.prototype.set_M_timeOfImpact = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btDispatcherInfo_set_M_timeOfImpact_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_timeOfImpact'] = btDispatcherInfo.prototype.get_M_timeOfImpact;
  btDispatcherInfo.prototype['set_M_timeOfImpact'] = btDispatcherInfo.prototype.set_M_timeOfImpact;
  btDispatcherInfo.prototype.get_M_useContinuous = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btDispatcherInfo_get_M_useContinuous_0(self));
  };
  btDispatcherInfo.prototype.set_M_useContinuous = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btDispatcherInfo_set_M_useContinuous_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_useContinuous'] = btDispatcherInfo.prototype.get_M_useContinuous;
  btDispatcherInfo.prototype['set_M_useContinuous'] = btDispatcherInfo.prototype.set_M_useContinuous;
  btDispatcherInfo.prototype.get_M_debugDraw = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btDispatcherInfo_get_M_debugDraw_0(self);
    return WrapperObject.getCache(btIDebugDraw)[rv];
  };
  btDispatcherInfo.prototype.set_M_debugDraw = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btDispatcherInfo_set_M_debugDraw_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_debugDraw'] = btDispatcherInfo.prototype.get_M_debugDraw;
  btDispatcherInfo.prototype['set_M_debugDraw'] = btDispatcherInfo.prototype.set_M_debugDraw;
  btDispatcherInfo.prototype.get_M_enableSatConvex = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btDispatcherInfo_get_M_enableSatConvex_0(self));
  };
  btDispatcherInfo.prototype.set_M_enableSatConvex = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btDispatcherInfo_set_M_enableSatConvex_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_enableSatConvex'] = btDispatcherInfo.prototype.get_M_enableSatConvex;
  btDispatcherInfo.prototype['set_M_enableSatConvex'] = btDispatcherInfo.prototype.set_M_enableSatConvex;
  btDispatcherInfo.prototype.get_M_enableSPU = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btDispatcherInfo_get_M_enableSPU_0(self));
  };
  btDispatcherInfo.prototype.set_M_enableSPU = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btDispatcherInfo_set_M_enableSPU_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_enableSPU'] = btDispatcherInfo.prototype.get_M_enableSPU;
  btDispatcherInfo.prototype['set_M_enableSPU'] = btDispatcherInfo.prototype.set_M_enableSPU;
  btDispatcherInfo.prototype.get_M_useEpa = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btDispatcherInfo_get_M_useEpa_0(self));
  };
  btDispatcherInfo.prototype.set_M_useEpa = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btDispatcherInfo_set_M_useEpa_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_useEpa'] = btDispatcherInfo.prototype.get_M_useEpa;
  btDispatcherInfo.prototype['set_M_useEpa'] = btDispatcherInfo.prototype.set_M_useEpa;
  btDispatcherInfo.prototype.get_M_allowedCcdPenetration = function() {
    var self = this.ptr;
    return __emscripten_bind_btDispatcherInfo_get_M_allowedCcdPenetration_0(self);
  };
  btDispatcherInfo.prototype.set_M_allowedCcdPenetration = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btDispatcherInfo_set_M_allowedCcdPenetration_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_allowedCcdPenetration'] = btDispatcherInfo.prototype.get_M_allowedCcdPenetration;
  btDispatcherInfo.prototype['set_M_allowedCcdPenetration'] = btDispatcherInfo.prototype.set_M_allowedCcdPenetration;
  btDispatcherInfo.prototype.get_M_useConvexConservativeDistanceUtil = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btDispatcherInfo_get_M_useConvexConservativeDistanceUtil_0(self));
  };
  btDispatcherInfo.prototype.set_M_useConvexConservativeDistanceUtil = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btDispatcherInfo_set_M_useConvexConservativeDistanceUtil_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_useConvexConservativeDistanceUtil'] = btDispatcherInfo.prototype.get_M_useConvexConservativeDistanceUtil;
  btDispatcherInfo.prototype['set_M_useConvexConservativeDistanceUtil'] = btDispatcherInfo.prototype.set_M_useConvexConservativeDistanceUtil;
  btDispatcherInfo.prototype.get_M_convexConservativeDistanceThreshold = function() {
    var self = this.ptr;
    return __emscripten_bind_btDispatcherInfo_get_M_convexConservativeDistanceThreshold_0(self);
  };
  btDispatcherInfo.prototype.set_M_convexConservativeDistanceThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btDispatcherInfo_set_M_convexConservativeDistanceThreshold_1(self, arg0_);
  };
  btDispatcherInfo.prototype['get_M_convexConservativeDistanceThreshold'] = btDispatcherInfo.prototype.get_M_convexConservativeDistanceThreshold;
  btDispatcherInfo.prototype['set_M_convexConservativeDistanceThreshold'] = btDispatcherInfo.prototype.set_M_convexConservativeDistanceThreshold;
  btDispatcherInfo.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDispatcherInfo___destroy___0(self);
  };

  function btBroadphaseInterface() { throw "cannot construct a btBroadphaseInterface, no constructor in IDL" }
  btBroadphaseInterface.prototype = Object.create(WrapperObject.prototype);
  btBroadphaseInterface.prototype.constructor = btBroadphaseInterface;
  btBroadphaseInterface.prototype.__class__ = btBroadphaseInterface;
  btBroadphaseInterface.__cache__ = {};
  Module['btBroadphaseInterface'] = btBroadphaseInterface;

  btBroadphaseInterface.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btBroadphaseInterface___destroy___0(self);
  };

  function btDbvtBroadphase() {
    this.ptr = _emscripten_bind_btDbvtBroadphase_btDbvtBroadphase_0();
    WrapperObject.call(this);
  }
  btDbvtBroadphase.prototype = Object.create(btBroadphaseInterface.prototype);
  btDbvtBroadphase.prototype.constructor = btDbvtBroadphase;
  btDbvtBroadphase.prototype.__class__ = btDbvtBroadphase;
  btDbvtBroadphase.__cache__ = {};
  Module['btDbvtBroadphase'] = btDbvtBroadphase;

  btDbvtBroadphase.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDbvtBroadphase___destroy___0(self);
  };

  function btRigidBodyConstructionInfo(mass, motionState, collisionShape, localInertia) {
    if (localInertia === undefined) {
      this.ptr = _emscripten_bind_btRigidBodyConstructionInfo_btRigidBodyConstructionInfo_3(mass, motionState.ptr, collisionShape.ptr);
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btRigidBodyConstructionInfo_btRigidBodyConstructionInfo_4(mass, motionState.ptr, collisionShape.ptr, localInertia.ptr);
    WrapperObject.call(this);
  }
  btRigidBodyConstructionInfo.prototype = Object.create(WrapperObject.prototype);
  btRigidBodyConstructionInfo.prototype.constructor = btRigidBodyConstructionInfo;
  btRigidBodyConstructionInfo.prototype.__class__ = btRigidBodyConstructionInfo;
  btRigidBodyConstructionInfo.__cache__ = {};
  Module['btRigidBodyConstructionInfo'] = btRigidBodyConstructionInfo;

  btRigidBodyConstructionInfo.prototype.get_M_linearDamping = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_linearDamping_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_linearDamping = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_linearDamping_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_linearDamping'] = btRigidBodyConstructionInfo.prototype.get_M_linearDamping;
  btRigidBodyConstructionInfo.prototype['set_M_linearDamping'] = btRigidBodyConstructionInfo.prototype.set_M_linearDamping;
  btRigidBodyConstructionInfo.prototype.get_M_angularDamping = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_angularDamping_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_angularDamping = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_angularDamping_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_angularDamping'] = btRigidBodyConstructionInfo.prototype.get_M_angularDamping;
  btRigidBodyConstructionInfo.prototype['set_M_angularDamping'] = btRigidBodyConstructionInfo.prototype.set_M_angularDamping;
  btRigidBodyConstructionInfo.prototype.get_M_friction = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_friction_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_friction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_friction_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_friction'] = btRigidBodyConstructionInfo.prototype.get_M_friction;
  btRigidBodyConstructionInfo.prototype['set_M_friction'] = btRigidBodyConstructionInfo.prototype.set_M_friction;
  btRigidBodyConstructionInfo.prototype.get_M_rollingFriction = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_rollingFriction_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_rollingFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_rollingFriction_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_rollingFriction'] = btRigidBodyConstructionInfo.prototype.get_M_rollingFriction;
  btRigidBodyConstructionInfo.prototype['set_M_rollingFriction'] = btRigidBodyConstructionInfo.prototype.set_M_rollingFriction;
  btRigidBodyConstructionInfo.prototype.get_M_restitution = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_restitution_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_restitution = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_restitution_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_restitution'] = btRigidBodyConstructionInfo.prototype.get_M_restitution;
  btRigidBodyConstructionInfo.prototype['set_M_restitution'] = btRigidBodyConstructionInfo.prototype.set_M_restitution;
  btRigidBodyConstructionInfo.prototype.get_M_linearSleepingThreshold = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_linearSleepingThreshold_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_linearSleepingThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_linearSleepingThreshold_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_linearSleepingThreshold'] = btRigidBodyConstructionInfo.prototype.get_M_linearSleepingThreshold;
  btRigidBodyConstructionInfo.prototype['set_M_linearSleepingThreshold'] = btRigidBodyConstructionInfo.prototype.set_M_linearSleepingThreshold;
  btRigidBodyConstructionInfo.prototype.get_M_angularSleepingThreshold = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_angularSleepingThreshold_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_angularSleepingThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_angularSleepingThreshold_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_angularSleepingThreshold'] = btRigidBodyConstructionInfo.prototype.get_M_angularSleepingThreshold;
  btRigidBodyConstructionInfo.prototype['set_M_angularSleepingThreshold'] = btRigidBodyConstructionInfo.prototype.set_M_angularSleepingThreshold;
  btRigidBodyConstructionInfo.prototype.get_M_additionalDamping = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btRigidBodyConstructionInfo_get_M_additionalDamping_0(self));
  };
  btRigidBodyConstructionInfo.prototype.set_M_additionalDamping = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_additionalDamping_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_additionalDamping'] = btRigidBodyConstructionInfo.prototype.get_M_additionalDamping;
  btRigidBodyConstructionInfo.prototype['set_M_additionalDamping'] = btRigidBodyConstructionInfo.prototype.set_M_additionalDamping;
  btRigidBodyConstructionInfo.prototype.get_M_additionalDampingFactor = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_additionalDampingFactor_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_additionalDampingFactor = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_additionalDampingFactor_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_additionalDampingFactor'] = btRigidBodyConstructionInfo.prototype.get_M_additionalDampingFactor;
  btRigidBodyConstructionInfo.prototype['set_M_additionalDampingFactor'] = btRigidBodyConstructionInfo.prototype.set_M_additionalDampingFactor;
  btRigidBodyConstructionInfo.prototype.get_M_additionalLinearDampingThresholdSqr = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_additionalLinearDampingThresholdSqr_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_additionalLinearDampingThresholdSqr = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_additionalLinearDampingThresholdSqr_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_additionalLinearDampingThresholdSqr'] = btRigidBodyConstructionInfo.prototype.get_M_additionalLinearDampingThresholdSqr;
  btRigidBodyConstructionInfo.prototype['set_M_additionalLinearDampingThresholdSqr'] = btRigidBodyConstructionInfo.prototype.set_M_additionalLinearDampingThresholdSqr;
  btRigidBodyConstructionInfo.prototype.get_M_additionalAngularDampingThresholdSqr = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_additionalAngularDampingThresholdSqr_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_additionalAngularDampingThresholdSqr = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_additionalAngularDampingThresholdSqr_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_additionalAngularDampingThresholdSqr'] = btRigidBodyConstructionInfo.prototype.get_M_additionalAngularDampingThresholdSqr;
  btRigidBodyConstructionInfo.prototype['set_M_additionalAngularDampingThresholdSqr'] = btRigidBodyConstructionInfo.prototype.set_M_additionalAngularDampingThresholdSqr;
  btRigidBodyConstructionInfo.prototype.get_M_additionalAngularDampingFactor = function() {
    var self = this.ptr;
    return __emscripten_bind_btRigidBodyConstructionInfo_get_M_additionalAngularDampingFactor_0(self);
  };
  btRigidBodyConstructionInfo.prototype.set_M_additionalAngularDampingFactor = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btRigidBodyConstructionInfo_set_M_additionalAngularDampingFactor_1(self, arg0_);
  };
  btRigidBodyConstructionInfo.prototype['get_M_additionalAngularDampingFactor'] = btRigidBodyConstructionInfo.prototype.get_M_additionalAngularDampingFactor;
  btRigidBodyConstructionInfo.prototype['set_M_additionalAngularDampingFactor'] = btRigidBodyConstructionInfo.prototype.set_M_additionalAngularDampingFactor;
  btRigidBodyConstructionInfo.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btRigidBodyConstructionInfo___destroy___0(self);
  };

  function btRigidBody(constructionInfo) {
    this.ptr = _emscripten_bind_btRigidBody_btRigidBody_1(constructionInfo.ptr);
    WrapperObject.call(this);
  }
  btRigidBody.prototype = Object.create(btCollisionObject.prototype);
  btRigidBody.prototype.constructor = btRigidBody;
  btRigidBody.prototype.__class__ = btRigidBody;
  btRigidBody.__cache__ = {};
  Module['btRigidBody'] = btRigidBody;

  btRigidBody.prototype.getCenterOfMassTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getCenterOfMassTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btRigidBody.prototype['getCenterOfMassTransform'] = btRigidBody.prototype.getCenterOfMassTransform;

  btRigidBody.prototype.setCenterOfMassTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setCenterOfMassTransform_1(self, arg0_);
  };
  btRigidBody.prototype['setCenterOfMassTransform'] = btRigidBody.prototype.setCenterOfMassTransform;

  btRigidBody.prototype.setSleepingThresholds = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btRigidBody_setSleepingThresholds_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['setSleepingThresholds'] = btRigidBody.prototype.setSleepingThresholds;

  btRigidBody.prototype.getLinearDamping = function() {
    var self = this.ptr;
    return _emscripten_bind_btRigidBody_getLinearDamping_0(self);
  };
  btRigidBody.prototype['getLinearDamping'] = btRigidBody.prototype.getLinearDamping;

  btRigidBody.prototype.getAngularDamping = function() {
    var self = this.ptr;
    return _emscripten_bind_btRigidBody_getAngularDamping_0(self);
  };
  btRigidBody.prototype['getAngularDamping'] = btRigidBody.prototype.getAngularDamping;

  btRigidBody.prototype.setDamping = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btRigidBody_setDamping_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['setDamping'] = btRigidBody.prototype.setDamping;

  btRigidBody.prototype.setMassProps = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btRigidBody_setMassProps_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['setMassProps'] = btRigidBody.prototype.setMassProps;

  btRigidBody.prototype.getLinearFactor = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getLinearFactor_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btRigidBody.prototype['getLinearFactor'] = btRigidBody.prototype.getLinearFactor;

  btRigidBody.prototype.setLinearFactor = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setLinearFactor_1(self, arg0_);
  };
  btRigidBody.prototype['setLinearFactor'] = btRigidBody.prototype.setLinearFactor;

  btRigidBody.prototype.applyTorque = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_applyTorque_1(self, arg0_);
  };
  btRigidBody.prototype['applyTorque'] = btRigidBody.prototype.applyTorque;

  btRigidBody.prototype.applyForce = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btRigidBody_applyForce_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['applyForce'] = btRigidBody.prototype.applyForce;

  btRigidBody.prototype.applyCentralForce = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_applyCentralForce_1(self, arg0_);
  };
  btRigidBody.prototype['applyCentralForce'] = btRigidBody.prototype.applyCentralForce;

  btRigidBody.prototype.applyTorqueImpulse = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_applyTorqueImpulse_1(self, arg0_);
  };
  btRigidBody.prototype['applyTorqueImpulse'] = btRigidBody.prototype.applyTorqueImpulse;

  btRigidBody.prototype.applyImpulse = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btRigidBody_applyImpulse_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['applyImpulse'] = btRigidBody.prototype.applyImpulse;

  btRigidBody.prototype.applyCentralImpulse = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_applyCentralImpulse_1(self, arg0_);
  };
  btRigidBody.prototype['applyCentralImpulse'] = btRigidBody.prototype.applyCentralImpulse;

  btRigidBody.prototype.updateInertiaTensor = function() {
    var self = this.ptr;
    _emscripten_bind_btRigidBody_updateInertiaTensor_0(self);
  };
  btRigidBody.prototype['updateInertiaTensor'] = btRigidBody.prototype.updateInertiaTensor;

  btRigidBody.prototype.getLinearVelocity = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getLinearVelocity_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btRigidBody.prototype['getLinearVelocity'] = btRigidBody.prototype.getLinearVelocity;

  btRigidBody.prototype.getAngularVelocity = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getAngularVelocity_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btRigidBody.prototype['getAngularVelocity'] = btRigidBody.prototype.getAngularVelocity;

  btRigidBody.prototype.setLinearVelocity = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setLinearVelocity_1(self, arg0_);
  };
  btRigidBody.prototype['setLinearVelocity'] = btRigidBody.prototype.setLinearVelocity;

  btRigidBody.prototype.setAngularVelocity = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setAngularVelocity_1(self, arg0_);
  };
  btRigidBody.prototype['setAngularVelocity'] = btRigidBody.prototype.setAngularVelocity;

  btRigidBody.prototype.getMotionState = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getMotionState_0(self);
    return WrapperObject.getCache(btMotionState)[rv];
  };
  btRigidBody.prototype['getMotionState'] = btRigidBody.prototype.getMotionState;

  btRigidBody.prototype.setMotionState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setMotionState_1(self, arg0_);
  };
  btRigidBody.prototype['setMotionState'] = btRigidBody.prototype.setMotionState;

  btRigidBody.prototype.getAngularFactor = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getAngularFactor_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btRigidBody.prototype['getAngularFactor'] = btRigidBody.prototype.getAngularFactor;

  btRigidBody.prototype.setAngularFactor = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setAngularFactor_1(self, arg0_);
  };
  btRigidBody.prototype['setAngularFactor'] = btRigidBody.prototype.setAngularFactor;

  btRigidBody.prototype.upcast = function(arg0) {
    var arg0_ = arg0.ptr;
    var rv = _emscripten_bind_btRigidBody_upcast_1(arg0_);
    return WrapperObject.getCache(btRigidBody)[rv];
  };
  btRigidBody['upcast'] = btRigidBody.prototype.upcast;

  btRigidBody.prototype.getAabb = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btRigidBody_getAabb_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['getAabb'] = btRigidBody.prototype.getAabb;

  btRigidBody.prototype.applyGravity = function() {
    var self = this.ptr;
    _emscripten_bind_btRigidBody_applyGravity_0(self);
  };
  btRigidBody.prototype['applyGravity'] = btRigidBody.prototype.applyGravity;

  btRigidBody.prototype.setGravity = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setGravity_1(self, arg0_);
  };
  btRigidBody.prototype['setGravity'] = btRigidBody.prototype.setGravity;

  btRigidBody.prototype.getGravity = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getGravity_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btRigidBody.prototype['getGravity'] = btRigidBody.prototype.getGravity;

  btRigidBody.prototype.setFlags = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setFlags_1(self, arg0_);
  };
  btRigidBody.prototype['setFlags'] = btRigidBody.prototype.setFlags;

  btRigidBody.prototype.getFlags = function() {
    var self = this.ptr;
    return _emscripten_bind_btRigidBody_getFlags_0(self);
  };
  btRigidBody.prototype['getFlags'] = btRigidBody.prototype.getFlags;

  btRigidBody.prototype.setAnisotropicFriction = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btRigidBody_setAnisotropicFriction_2(self, arg0_, arg1_);
  };
  btRigidBody.prototype['setAnisotropicFriction'] = btRigidBody.prototype.setAnisotropicFriction;

  btRigidBody.prototype.getCollisionShape = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getCollisionShape_0(self);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btRigidBody.prototype['getCollisionShape'] = btRigidBody.prototype.getCollisionShape;

  btRigidBody.prototype.setContactProcessingThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setContactProcessingThreshold_1(self, arg0_);
  };
  btRigidBody.prototype['setContactProcessingThreshold'] = btRigidBody.prototype.setContactProcessingThreshold;

  btRigidBody.prototype.setActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setActivationState_1(self, arg0_);
  };
  btRigidBody.prototype['setActivationState'] = btRigidBody.prototype.setActivationState;

  btRigidBody.prototype.forceActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_forceActivationState_1(self, arg0_);
  };
  btRigidBody.prototype['forceActivationState'] = btRigidBody.prototype.forceActivationState;

  btRigidBody.prototype.activate = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_activate_1(self, arg0_);
  };
  btRigidBody.prototype['activate'] = btRigidBody.prototype.activate;

  btRigidBody.prototype.isActive = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btRigidBody_isActive_0(self));
  };
  btRigidBody.prototype['isActive'] = btRigidBody.prototype.isActive;

  btRigidBody.prototype.isKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btRigidBody_isKinematicObject_0(self));
  };
  btRigidBody.prototype['isKinematicObject'] = btRigidBody.prototype.isKinematicObject;

  btRigidBody.prototype.isStaticObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btRigidBody_isStaticObject_0(self));
  };
  btRigidBody.prototype['isStaticObject'] = btRigidBody.prototype.isStaticObject;

  btRigidBody.prototype.isStaticOrKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btRigidBody_isStaticOrKinematicObject_0(self));
  };
  btRigidBody.prototype['isStaticOrKinematicObject'] = btRigidBody.prototype.isStaticOrKinematicObject;

  btRigidBody.prototype.setRestitution = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setRestitution_1(self, arg0_);
  };
  btRigidBody.prototype['setRestitution'] = btRigidBody.prototype.setRestitution;

  btRigidBody.prototype.setFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setFriction_1(self, arg0_);
  };
  btRigidBody.prototype['setFriction'] = btRigidBody.prototype.setFriction;

  btRigidBody.prototype.setRollingFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setRollingFriction_1(self, arg0_);
  };
  btRigidBody.prototype['setRollingFriction'] = btRigidBody.prototype.setRollingFriction;

  btRigidBody.prototype.getWorldTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getWorldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btRigidBody.prototype['getWorldTransform'] = btRigidBody.prototype.getWorldTransform;

  btRigidBody.prototype.getCollisionFlags = function() {
    var self = this.ptr;
    return _emscripten_bind_btRigidBody_getCollisionFlags_0(self);
  };
  btRigidBody.prototype['getCollisionFlags'] = btRigidBody.prototype.getCollisionFlags;

  btRigidBody.prototype.setCollisionFlags = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setCollisionFlags_1(self, arg0_);
  };
  btRigidBody.prototype['setCollisionFlags'] = btRigidBody.prototype.setCollisionFlags;

  btRigidBody.prototype.setWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setWorldTransform_1(self, arg0_);
  };
  btRigidBody.prototype['setWorldTransform'] = btRigidBody.prototype.setWorldTransform;

  btRigidBody.prototype.setCollisionShape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setCollisionShape_1(self, arg0_);
  };
  btRigidBody.prototype['setCollisionShape'] = btRigidBody.prototype.setCollisionShape;

  btRigidBody.prototype.setCcdMotionThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setCcdMotionThreshold_1(self, arg0_);
  };
  btRigidBody.prototype['setCcdMotionThreshold'] = btRigidBody.prototype.setCcdMotionThreshold;

  btRigidBody.prototype.setCcdSweptSphereRadius = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setCcdSweptSphereRadius_1(self, arg0_);
  };
  btRigidBody.prototype['setCcdSweptSphereRadius'] = btRigidBody.prototype.setCcdSweptSphereRadius;

  btRigidBody.prototype.getUserIndex = function() {
    var self = this.ptr;
    return _emscripten_bind_btRigidBody_getUserIndex_0(self);
  };
  btRigidBody.prototype['getUserIndex'] = btRigidBody.prototype.getUserIndex;

  btRigidBody.prototype.setUserIndex = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRigidBody_setUserIndex_1(self, arg0_);
  };
  btRigidBody.prototype['setUserIndex'] = btRigidBody.prototype.setUserIndex;

  btRigidBody.prototype.getUserPointer = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getUserPointer_0(self);
    return WrapperObject.getCache(VoidPtr)[rv];
  };
  btRigidBody.prototype['getUserPointer'] = btRigidBody.prototype.getUserPointer;

  btRigidBody.prototype.setUserPointer = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRigidBody_setUserPointer_1(self, arg0_);
  };
  btRigidBody.prototype['setUserPointer'] = btRigidBody.prototype.setUserPointer;

  btRigidBody.prototype.getBroadphaseHandle = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRigidBody_getBroadphaseHandle_0(self);
    return WrapperObject.getCache(btBroadphaseProxy)[rv];
  };
  btRigidBody.prototype['getBroadphaseHandle'] = btRigidBody.prototype.getBroadphaseHandle;

  btRigidBody.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btRigidBody___destroy___0(self);
  };

  function btTypedConstraint() { throw "cannot construct a btTypedConstraint, no constructor in IDL" }
  btTypedConstraint.prototype = Object.create(WrapperObject.prototype);
  btTypedConstraint.prototype.constructor = btTypedConstraint;
  btTypedConstraint.prototype.__class__ = btTypedConstraint;
  btTypedConstraint.__cache__ = {};
  Module['btTypedConstraint'] = btTypedConstraint;

  btTypedConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btTypedConstraint_enableFeedback_1(self, arg0_);
  };
  btTypedConstraint.prototype['enableFeedback'] = btTypedConstraint.prototype.enableFeedback;

  btTypedConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btTypedConstraint_getBreakingImpulseThreshold_0(self);
  };
  btTypedConstraint.prototype['getBreakingImpulseThreshold'] = btTypedConstraint.prototype.getBreakingImpulseThreshold;

  btTypedConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btTypedConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btTypedConstraint.prototype['setBreakingImpulseThreshold'] = btTypedConstraint.prototype.setBreakingImpulseThreshold;

  btTypedConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btTypedConstraint_getParam_2(self, arg0_, arg1_);
  };
  btTypedConstraint.prototype['getParam'] = btTypedConstraint.prototype.getParam;

  btTypedConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btTypedConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btTypedConstraint.prototype['setParam'] = btTypedConstraint.prototype.setParam;

  btTypedConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btTypedConstraint___destroy___0(self);
  };

  function btPoint2PointConstraint(rbA, rbB, pivotInA, pivotInB) {
    if (rbA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (rbB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (pivotInA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (pivotInB === undefined) {
      this.ptr = _emscripten_bind_btPoint2PointConstraint_btPoint2PointConstraint_3(rbA.ptr, rbB.ptr, pivotInA.ptr);
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btPoint2PointConstraint_btPoint2PointConstraint_4(rbA.ptr, rbB.ptr, pivotInA.ptr, pivotInB.ptr);
    WrapperObject.call(this);
  }
  btPoint2PointConstraint.prototype = Object.create(btTypedConstraint.prototype);
  btPoint2PointConstraint.prototype.constructor = btPoint2PointConstraint;
  btPoint2PointConstraint.prototype.__class__ = btPoint2PointConstraint;
  btPoint2PointConstraint.__cache__ = {};
  Module['btPoint2PointConstraint'] = btPoint2PointConstraint;

  btPoint2PointConstraint.prototype.setPivotA = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btPoint2PointConstraint_setPivotA_1(self, arg0_);
  };
  btPoint2PointConstraint.prototype['setPivotA'] = btPoint2PointConstraint.prototype.setPivotA;

  btPoint2PointConstraint.prototype.setPivotB = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btPoint2PointConstraint_setPivotB_1(self, arg0_);
  };
  btPoint2PointConstraint.prototype['setPivotB'] = btPoint2PointConstraint.prototype.setPivotB;

  btPoint2PointConstraint.prototype.getPivotInA = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPoint2PointConstraint_getPivotInA_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btPoint2PointConstraint.prototype['getPivotInA'] = btPoint2PointConstraint.prototype.getPivotInA;

  btPoint2PointConstraint.prototype.getPivotInB = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPoint2PointConstraint_getPivotInB_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btPoint2PointConstraint.prototype['getPivotInB'] = btPoint2PointConstraint.prototype.getPivotInB;

  btPoint2PointConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btPoint2PointConstraint_enableFeedback_1(self, arg0_);
  };
  btPoint2PointConstraint.prototype['enableFeedback'] = btPoint2PointConstraint.prototype.enableFeedback;

  btPoint2PointConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btPoint2PointConstraint_getBreakingImpulseThreshold_0(self);
  };
  btPoint2PointConstraint.prototype['getBreakingImpulseThreshold'] = btPoint2PointConstraint.prototype.getBreakingImpulseThreshold;

  btPoint2PointConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPoint2PointConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btPoint2PointConstraint.prototype['setBreakingImpulseThreshold'] = btPoint2PointConstraint.prototype.setBreakingImpulseThreshold;

  btPoint2PointConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btPoint2PointConstraint_getParam_2(self, arg0_, arg1_);
  };
  btPoint2PointConstraint.prototype['getParam'] = btPoint2PointConstraint.prototype.getParam;

  btPoint2PointConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btPoint2PointConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btPoint2PointConstraint.prototype['setParam'] = btPoint2PointConstraint.prototype.setParam;

  btPoint2PointConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btPoint2PointConstraint___destroy___0(self);
  };

  function btGeneric6DofConstraint(rbA, rbB, frameInA, frameInB, useLinearReferenceFrameA) {
    if (rbA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (rbB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (frameInA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (frameInB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (useLinearReferenceFrameA === undefined) {
      this.ptr = _emscripten_bind_btGeneric6DofConstraint_btGeneric6DofConstraint_4(rbA.ptr, rbB.ptr, frameInA.ptr, frameInB.ptr);
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btGeneric6DofConstraint_btGeneric6DofConstraint_5(rbA.ptr, rbB.ptr, frameInA.ptr, frameInB.ptr, !!(useLinearReferenceFrameA));
    WrapperObject.call(this);
  }
  btGeneric6DofConstraint.prototype = Object.create(btTypedConstraint.prototype);
  btGeneric6DofConstraint.prototype.constructor = btGeneric6DofConstraint;
  btGeneric6DofConstraint.prototype.__class__ = btGeneric6DofConstraint;
  btGeneric6DofConstraint.__cache__ = {};
  Module['btGeneric6DofConstraint'] = btGeneric6DofConstraint;

  btGeneric6DofConstraint.prototype.setLinearLowerLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofConstraint_setLinearLowerLimit_1(self, arg0_);
  };
  btGeneric6DofConstraint.prototype['setLinearLowerLimit'] = btGeneric6DofConstraint.prototype.setLinearLowerLimit;

  btGeneric6DofConstraint.prototype.setLinearUpperLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofConstraint_setLinearUpperLimit_1(self, arg0_);
  };
  btGeneric6DofConstraint.prototype['setLinearUpperLimit'] = btGeneric6DofConstraint.prototype.setLinearUpperLimit;

  btGeneric6DofConstraint.prototype.setAngularLowerLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofConstraint_setAngularLowerLimit_1(self, arg0_);
  };
  btGeneric6DofConstraint.prototype['setAngularLowerLimit'] = btGeneric6DofConstraint.prototype.setAngularLowerLimit;

  btGeneric6DofConstraint.prototype.setAngularUpperLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofConstraint_setAngularUpperLimit_1(self, arg0_);
  };
  btGeneric6DofConstraint.prototype['setAngularUpperLimit'] = btGeneric6DofConstraint.prototype.setAngularUpperLimit;

  btGeneric6DofConstraint.prototype.getFrameOffsetA = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btGeneric6DofConstraint_getFrameOffsetA_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btGeneric6DofConstraint.prototype['getFrameOffsetA'] = btGeneric6DofConstraint.prototype.getFrameOffsetA;

  btGeneric6DofConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btGeneric6DofConstraint_enableFeedback_1(self, arg0_);
  };
  btGeneric6DofConstraint.prototype['enableFeedback'] = btGeneric6DofConstraint.prototype.enableFeedback;

  btGeneric6DofConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btGeneric6DofConstraint_getBreakingImpulseThreshold_0(self);
  };
  btGeneric6DofConstraint.prototype['getBreakingImpulseThreshold'] = btGeneric6DofConstraint.prototype.getBreakingImpulseThreshold;

  btGeneric6DofConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGeneric6DofConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btGeneric6DofConstraint.prototype['setBreakingImpulseThreshold'] = btGeneric6DofConstraint.prototype.setBreakingImpulseThreshold;

  btGeneric6DofConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btGeneric6DofConstraint_getParam_2(self, arg0_, arg1_);
  };
  btGeneric6DofConstraint.prototype['getParam'] = btGeneric6DofConstraint.prototype.getParam;

  btGeneric6DofConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btGeneric6DofConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btGeneric6DofConstraint.prototype['setParam'] = btGeneric6DofConstraint.prototype.setParam;

  btGeneric6DofConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btGeneric6DofConstraint___destroy___0(self);
  };

  function btGeneric6DofSpringConstraint(rbA, rbB, frameInA, frameInB, useLinearReferenceFrameA) {
    this.ptr = _emscripten_bind_btGeneric6DofSpringConstraint_btGeneric6DofSpringConstraint_5(rbA.ptr, rbB.ptr, frameInA.ptr, frameInB.ptr, !!(useLinearReferenceFrameA));
    WrapperObject.call(this);
  }
  btGeneric6DofSpringConstraint.prototype = Object.create(btGeneric6DofConstraint.prototype);
  btGeneric6DofSpringConstraint.prototype.constructor = btGeneric6DofSpringConstraint;
  btGeneric6DofSpringConstraint.prototype.__class__ = btGeneric6DofSpringConstraint;
  btGeneric6DofSpringConstraint.__cache__ = {};
  Module['btGeneric6DofSpringConstraint'] = btGeneric6DofSpringConstraint;

  btGeneric6DofSpringConstraint.prototype.enableSpring = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = !!(arg1);
    _emscripten_bind_btGeneric6DofSpringConstraint_enableSpring_2(self, arg0_, arg1_);
  };
  btGeneric6DofSpringConstraint.prototype['enableSpring'] = btGeneric6DofSpringConstraint.prototype.enableSpring;

  btGeneric6DofSpringConstraint.prototype.setStiffness = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btGeneric6DofSpringConstraint_setStiffness_2(self, arg0_, arg1_);
  };
  btGeneric6DofSpringConstraint.prototype['setStiffness'] = btGeneric6DofSpringConstraint.prototype.setStiffness;

  btGeneric6DofSpringConstraint.prototype.setDamping = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btGeneric6DofSpringConstraint_setDamping_2(self, arg0_, arg1_);
  };
  btGeneric6DofSpringConstraint.prototype['setDamping'] = btGeneric6DofSpringConstraint.prototype.setDamping;

  btGeneric6DofSpringConstraint.prototype.setEquilibriumPoint = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGeneric6DofSpringConstraint_setEquilibriumPoint_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['setEquilibriumPoint'] = btGeneric6DofSpringConstraint.prototype.setEquilibriumPoint;

  btGeneric6DofSpringConstraint.prototype.setLinearLowerLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofSpringConstraint_setLinearLowerLimit_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['setLinearLowerLimit'] = btGeneric6DofSpringConstraint.prototype.setLinearLowerLimit;

  btGeneric6DofSpringConstraint.prototype.setLinearUpperLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofSpringConstraint_setLinearUpperLimit_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['setLinearUpperLimit'] = btGeneric6DofSpringConstraint.prototype.setLinearUpperLimit;

  btGeneric6DofSpringConstraint.prototype.setAngularLowerLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofSpringConstraint_setAngularLowerLimit_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['setAngularLowerLimit'] = btGeneric6DofSpringConstraint.prototype.setAngularLowerLimit;

  btGeneric6DofSpringConstraint.prototype.setAngularUpperLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGeneric6DofSpringConstraint_setAngularUpperLimit_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['setAngularUpperLimit'] = btGeneric6DofSpringConstraint.prototype.setAngularUpperLimit;

  btGeneric6DofSpringConstraint.prototype.getFrameOffsetA = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btGeneric6DofSpringConstraint_getFrameOffsetA_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btGeneric6DofSpringConstraint.prototype['getFrameOffsetA'] = btGeneric6DofSpringConstraint.prototype.getFrameOffsetA;

  btGeneric6DofSpringConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btGeneric6DofSpringConstraint_enableFeedback_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['enableFeedback'] = btGeneric6DofSpringConstraint.prototype.enableFeedback;

  btGeneric6DofSpringConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btGeneric6DofSpringConstraint_getBreakingImpulseThreshold_0(self);
  };
  btGeneric6DofSpringConstraint.prototype['getBreakingImpulseThreshold'] = btGeneric6DofSpringConstraint.prototype.getBreakingImpulseThreshold;

  btGeneric6DofSpringConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGeneric6DofSpringConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btGeneric6DofSpringConstraint.prototype['setBreakingImpulseThreshold'] = btGeneric6DofSpringConstraint.prototype.setBreakingImpulseThreshold;

  btGeneric6DofSpringConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btGeneric6DofSpringConstraint_getParam_2(self, arg0_, arg1_);
  };
  btGeneric6DofSpringConstraint.prototype['getParam'] = btGeneric6DofSpringConstraint.prototype.getParam;

  btGeneric6DofSpringConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btGeneric6DofSpringConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btGeneric6DofSpringConstraint.prototype['setParam'] = btGeneric6DofSpringConstraint.prototype.setParam;

  btGeneric6DofSpringConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btGeneric6DofSpringConstraint___destroy___0(self);
  };

  function btSequentialImpulseConstraintSolver() {
    this.ptr = _emscripten_bind_btSequentialImpulseConstraintSolver_btSequentialImpulseConstraintSolver_0();
    WrapperObject.call(this);
  }
  btSequentialImpulseConstraintSolver.prototype = Object.create(WrapperObject.prototype);
  btSequentialImpulseConstraintSolver.prototype.constructor = btSequentialImpulseConstraintSolver;
  btSequentialImpulseConstraintSolver.prototype.__class__ = btSequentialImpulseConstraintSolver;
  btSequentialImpulseConstraintSolver.__cache__ = {};
  Module['btSequentialImpulseConstraintSolver'] = btSequentialImpulseConstraintSolver;

  btSequentialImpulseConstraintSolver.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btSequentialImpulseConstraintSolver___destroy___0(self);
  };

  function btConeTwistConstraint(rbA, rbB, rbAFrame, rbBFrame) {
    if (rbA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (rbB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (rbAFrame === undefined) {
      this.ptr = _emscripten_bind_btConeTwistConstraint_btConeTwistConstraint_2(rbA.ptr, rbB.ptr);
      WrapperObject.call(this);
      return;
    }
    if (rbBFrame === undefined) {
      return;
    }
    this.ptr = _emscripten_bind_btConeTwistConstraint_btConeTwistConstraint_4(rbA.ptr, rbB.ptr, rbAFrame.ptr, rbBFrame.ptr);
    WrapperObject.call(this);
  }
  btConeTwistConstraint.prototype = Object.create(btTypedConstraint.prototype);
  btConeTwistConstraint.prototype.constructor = btConeTwistConstraint;
  btConeTwistConstraint.prototype.__class__ = btConeTwistConstraint;
  btConeTwistConstraint.__cache__ = {};
  Module['btConeTwistConstraint'] = btConeTwistConstraint;

  btConeTwistConstraint.prototype.setLimit = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btConeTwistConstraint_setLimit_3(self, arg0_, arg1_, arg2_);
  };
  btConeTwistConstraint.prototype['setLimit'] = btConeTwistConstraint.prototype.setLimit;

  btConeTwistConstraint.prototype.setAngularOnly = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btConeTwistConstraint_setAngularOnly_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setAngularOnly'] = btConeTwistConstraint.prototype.setAngularOnly;

  btConeTwistConstraint.prototype.setDamping = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConeTwistConstraint_setDamping_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setDamping'] = btConeTwistConstraint.prototype.setDamping;

  btConeTwistConstraint.prototype.enableMotor = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btConeTwistConstraint_enableMotor_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['enableMotor'] = btConeTwistConstraint.prototype.enableMotor;

  btConeTwistConstraint.prototype.setMaxMotorImpulse = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConeTwistConstraint_setMaxMotorImpulse_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setMaxMotorImpulse'] = btConeTwistConstraint.prototype.setMaxMotorImpulse;

  btConeTwistConstraint.prototype.setMaxMotorImpulseNormalized = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConeTwistConstraint_setMaxMotorImpulseNormalized_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setMaxMotorImpulseNormalized'] = btConeTwistConstraint.prototype.setMaxMotorImpulseNormalized;

  btConeTwistConstraint.prototype.setMotorTarget = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConeTwistConstraint_setMotorTarget_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setMotorTarget'] = btConeTwistConstraint.prototype.setMotorTarget;

  btConeTwistConstraint.prototype.setMotorTargetInConstraintSpace = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btConeTwistConstraint_setMotorTargetInConstraintSpace_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setMotorTargetInConstraintSpace'] = btConeTwistConstraint.prototype.setMotorTargetInConstraintSpace;

  btConeTwistConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btConeTwistConstraint_enableFeedback_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['enableFeedback'] = btConeTwistConstraint.prototype.enableFeedback;

  btConeTwistConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btConeTwistConstraint_getBreakingImpulseThreshold_0(self);
  };
  btConeTwistConstraint.prototype['getBreakingImpulseThreshold'] = btConeTwistConstraint.prototype.getBreakingImpulseThreshold;

  btConeTwistConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btConeTwistConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btConeTwistConstraint.prototype['setBreakingImpulseThreshold'] = btConeTwistConstraint.prototype.setBreakingImpulseThreshold;

  btConeTwistConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btConeTwistConstraint_getParam_2(self, arg0_, arg1_);
  };
  btConeTwistConstraint.prototype['getParam'] = btConeTwistConstraint.prototype.getParam;

  btConeTwistConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btConeTwistConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btConeTwistConstraint.prototype['setParam'] = btConeTwistConstraint.prototype.setParam;

  btConeTwistConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConeTwistConstraint___destroy___0(self);
  };

  function btHingeConstraint(rbA, rbB, pivotInA, pivotInB, axisInA, axisInB, useReferenceFrameA) {
    if (rbA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (rbB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (pivotInA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (pivotInB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (axisInA === undefined) {
      throw "Incorrect number of arguments";
    }
    if (axisInB === undefined) {
      throw "Incorrect number of arguments";
    }
    if (useReferenceFrameA === undefined) {
      this.ptr = _emscripten_bind_btHingeConstraint_btHingeConstraint_6(rbA.ptr, rbB.ptr, pivotInA.ptr, pivotInB.ptr, axisInA.ptr, axisInB.ptr);
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btHingeConstraint_btHingeConstraint_7(rbA.ptr, rbB.ptr, pivotInA.ptr, pivotInB.ptr, axisInA.ptr, axisInB.ptr, !!(useReferenceFrameA));
    WrapperObject.call(this);
  }
  btHingeConstraint.prototype = Object.create(btTypedConstraint.prototype);
  btHingeConstraint.prototype.constructor = btHingeConstraint;
  btHingeConstraint.prototype.__class__ = btHingeConstraint;
  btHingeConstraint.__cache__ = {};
  Module['btHingeConstraint'] = btHingeConstraint;

  btHingeConstraint.prototype.setLimit = function(arg0, arg1, arg2, arg3, arg4) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    var arg3_ = arg3;
    var arg4_ = arg4;
    _emscripten_bind_btHingeConstraint_setLimit_5(self, arg0_, arg1_, arg2_, arg3_, arg4_);
  };
  btHingeConstraint.prototype['setLimit'] = btHingeConstraint.prototype.setLimit;

  btHingeConstraint.prototype.enableAngularMotor = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btHingeConstraint_enableAngularMotor_3(self, arg0_, arg1_, arg2_);
  };
  btHingeConstraint.prototype['enableAngularMotor'] = btHingeConstraint.prototype.enableAngularMotor;

  btHingeConstraint.prototype.setAngularOnly = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btHingeConstraint_setAngularOnly_1(self, arg0_);
  };
  btHingeConstraint.prototype['setAngularOnly'] = btHingeConstraint.prototype.setAngularOnly;

  btHingeConstraint.prototype.enableMotor = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btHingeConstraint_enableMotor_1(self, arg0_);
  };
  btHingeConstraint.prototype['enableMotor'] = btHingeConstraint.prototype.enableMotor;

  btHingeConstraint.prototype.setMaxMotorImpulse = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btHingeConstraint_setMaxMotorImpulse_1(self, arg0_);
  };
  btHingeConstraint.prototype['setMaxMotorImpulse'] = btHingeConstraint.prototype.setMaxMotorImpulse;

  btHingeConstraint.prototype.getHingeAngle = function() {
    var self = this.ptr;
    return _emscripten_bind_btHingeConstraint_getHingeAngle_0(self);
  };
  btHingeConstraint.prototype['getHingeAngle'] = btHingeConstraint.prototype.getHingeAngle;

  btHingeConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btHingeConstraint_enableFeedback_1(self, arg0_);
  };
  btHingeConstraint.prototype['enableFeedback'] = btHingeConstraint.prototype.enableFeedback;

  btHingeConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btHingeConstraint_getBreakingImpulseThreshold_0(self);
  };
  btHingeConstraint.prototype['getBreakingImpulseThreshold'] = btHingeConstraint.prototype.getBreakingImpulseThreshold;

  btHingeConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btHingeConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btHingeConstraint.prototype['setBreakingImpulseThreshold'] = btHingeConstraint.prototype.setBreakingImpulseThreshold;

  btHingeConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btHingeConstraint_getParam_2(self, arg0_, arg1_);
  };
  btHingeConstraint.prototype['getParam'] = btHingeConstraint.prototype.getParam;

  btHingeConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btHingeConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btHingeConstraint.prototype['setParam'] = btHingeConstraint.prototype.setParam;

  btHingeConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btHingeConstraint___destroy___0(self);
  };

  function btSliderConstraint(rbA, rbB, frameA, frameB, useLinearReferenceFrameA) {
    this.ptr = _emscripten_bind_btSliderConstraint_btSliderConstraint_5(rbA.ptr, rbB.ptr, frameA.ptr, frameB.ptr, !!(useLinearReferenceFrameA));
    WrapperObject.call(this);
  }
  btSliderConstraint.prototype = Object.create(btTypedConstraint.prototype);
  btSliderConstraint.prototype.constructor = btSliderConstraint;
  btSliderConstraint.prototype.__class__ = btSliderConstraint;
  btSliderConstraint.__cache__ = {};
  Module['btSliderConstraint'] = btSliderConstraint;

  btSliderConstraint.prototype.setLowerLinLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btSliderConstraint_setLowerLinLimit_1(self, arg0_);
  };
  btSliderConstraint.prototype['setLowerLinLimit'] = btSliderConstraint.prototype.setLowerLinLimit;

  btSliderConstraint.prototype.setUpperLinLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btSliderConstraint_setUpperLinLimit_1(self, arg0_);
  };
  btSliderConstraint.prototype['setUpperLinLimit'] = btSliderConstraint.prototype.setUpperLinLimit;

  btSliderConstraint.prototype.setLowerAngLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btSliderConstraint_setLowerAngLimit_1(self, arg0_);
  };
  btSliderConstraint.prototype['setLowerAngLimit'] = btSliderConstraint.prototype.setLowerAngLimit;

  btSliderConstraint.prototype.setUpperAngLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btSliderConstraint_setUpperAngLimit_1(self, arg0_);
  };
  btSliderConstraint.prototype['setUpperAngLimit'] = btSliderConstraint.prototype.setUpperAngLimit;

  btSliderConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btSliderConstraint_enableFeedback_1(self, arg0_);
  };
  btSliderConstraint.prototype['enableFeedback'] = btSliderConstraint.prototype.enableFeedback;

  btSliderConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btSliderConstraint_getBreakingImpulseThreshold_0(self);
  };
  btSliderConstraint.prototype['getBreakingImpulseThreshold'] = btSliderConstraint.prototype.getBreakingImpulseThreshold;

  btSliderConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btSliderConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btSliderConstraint.prototype['setBreakingImpulseThreshold'] = btSliderConstraint.prototype.setBreakingImpulseThreshold;

  btSliderConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btSliderConstraint_getParam_2(self, arg0_, arg1_);
  };
  btSliderConstraint.prototype['getParam'] = btSliderConstraint.prototype.getParam;

  btSliderConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btSliderConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btSliderConstraint.prototype['setParam'] = btSliderConstraint.prototype.setParam;

  btSliderConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btSliderConstraint___destroy___0(self);
  };

  function btFixedConstraint(rbA, rbB, frameA, frameB) {
    this.ptr = _emscripten_bind_btFixedConstraint_btFixedConstraint_4(rbA.ptr, rbB.ptr, frameA.ptr, frameB.ptr);
    WrapperObject.call(this);
  }
  btFixedConstraint.prototype = Object.create(btGeneric6DofConstraint.prototype);
  btFixedConstraint.prototype.constructor = btFixedConstraint;
  btFixedConstraint.prototype.__class__ = btFixedConstraint;
  btFixedConstraint.__cache__ = {};
  Module['btFixedConstraint'] = btFixedConstraint;

  btFixedConstraint.prototype.setLinearLowerLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btFixedConstraint_setLinearLowerLimit_1(self, arg0_);
  };
  btFixedConstraint.prototype['setLinearLowerLimit'] = btFixedConstraint.prototype.setLinearLowerLimit;

  btFixedConstraint.prototype.setLinearUpperLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btFixedConstraint_setLinearUpperLimit_1(self, arg0_);
  };
  btFixedConstraint.prototype['setLinearUpperLimit'] = btFixedConstraint.prototype.setLinearUpperLimit;

  btFixedConstraint.prototype.setAngularLowerLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btFixedConstraint_setAngularLowerLimit_1(self, arg0_);
  };
  btFixedConstraint.prototype['setAngularLowerLimit'] = btFixedConstraint.prototype.setAngularLowerLimit;

  btFixedConstraint.prototype.setAngularUpperLimit = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btFixedConstraint_setAngularUpperLimit_1(self, arg0_);
  };
  btFixedConstraint.prototype['setAngularUpperLimit'] = btFixedConstraint.prototype.setAngularUpperLimit;

  btFixedConstraint.prototype.getFrameOffsetA = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btFixedConstraint_getFrameOffsetA_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btFixedConstraint.prototype['getFrameOffsetA'] = btFixedConstraint.prototype.getFrameOffsetA;

  btFixedConstraint.prototype.enableFeedback = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btFixedConstraint_enableFeedback_1(self, arg0_);
  };
  btFixedConstraint.prototype['enableFeedback'] = btFixedConstraint.prototype.enableFeedback;

  btFixedConstraint.prototype.getBreakingImpulseThreshold = function() {
    var self = this.ptr;
    return _emscripten_bind_btFixedConstraint_getBreakingImpulseThreshold_0(self);
  };
  btFixedConstraint.prototype['getBreakingImpulseThreshold'] = btFixedConstraint.prototype.getBreakingImpulseThreshold;

  btFixedConstraint.prototype.setBreakingImpulseThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btFixedConstraint_setBreakingImpulseThreshold_1(self, arg0_);
  };
  btFixedConstraint.prototype['setBreakingImpulseThreshold'] = btFixedConstraint.prototype.setBreakingImpulseThreshold;

  btFixedConstraint.prototype.getParam = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    return _emscripten_bind_btFixedConstraint_getParam_2(self, arg0_, arg1_);
  };
  btFixedConstraint.prototype['getParam'] = btFixedConstraint.prototype.getParam;

  btFixedConstraint.prototype.setParam = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btFixedConstraint_setParam_3(self, arg0_, arg1_, arg2_);
  };
  btFixedConstraint.prototype['setParam'] = btFixedConstraint.prototype.setParam;

  btFixedConstraint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btFixedConstraint___destroy___0(self);
  };

  function btConstraintSetting() {
    this.ptr = _emscripten_bind_btConstraintSetting_btConstraintSetting_0();
    WrapperObject.call(this);
  }
  btConstraintSetting.prototype = Object.create(WrapperObject.prototype);
  btConstraintSetting.prototype.constructor = btConstraintSetting;
  btConstraintSetting.prototype.__class__ = btConstraintSetting;
  btConstraintSetting.__cache__ = {};
  Module['btConstraintSetting'] = btConstraintSetting;

  btConstraintSetting.prototype.get_M_tau = function() {
    var self = this.ptr;
    return __emscripten_bind_btConstraintSetting_get_M_tau_0(self);
  };
  btConstraintSetting.prototype.set_M_tau = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btConstraintSetting_set_M_tau_1(self, arg0_);
  };
  btConstraintSetting.prototype['get_M_tau'] = btConstraintSetting.prototype.get_M_tau;
  btConstraintSetting.prototype['set_M_tau'] = btConstraintSetting.prototype.set_M_tau;
  btConstraintSetting.prototype.get_M_damping = function() {
    var self = this.ptr;
    return __emscripten_bind_btConstraintSetting_get_M_damping_0(self);
  };
  btConstraintSetting.prototype.set_M_damping = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btConstraintSetting_set_M_damping_1(self, arg0_);
  };
  btConstraintSetting.prototype['get_M_damping'] = btConstraintSetting.prototype.get_M_damping;
  btConstraintSetting.prototype['set_M_damping'] = btConstraintSetting.prototype.set_M_damping;
  btConstraintSetting.prototype.get_M_impulseClamp = function() {
    var self = this.ptr;
    return __emscripten_bind_btConstraintSetting_get_M_impulseClamp_0(self);
  };
  btConstraintSetting.prototype.set_M_impulseClamp = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btConstraintSetting_set_M_impulseClamp_1(self, arg0_);
  };
  btConstraintSetting.prototype['get_M_impulseClamp'] = btConstraintSetting.prototype.get_M_impulseClamp;
  btConstraintSetting.prototype['set_M_impulseClamp'] = btConstraintSetting.prototype.set_M_impulseClamp;
  btConstraintSetting.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btConstraintSetting___destroy___0(self);
  };

  function btActionInterface() { throw "cannot construct a btActionInterface, no constructor in IDL" }
  btActionInterface.prototype = Object.create(WrapperObject.prototype);
  btActionInterface.prototype.constructor = btActionInterface;
  btActionInterface.prototype.__class__ = btActionInterface;
  btActionInterface.__cache__ = {};
  Module['btActionInterface'] = btActionInterface;

  btActionInterface.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btActionInterface___destroy___0(self);
  };

  function btVehicleTuning() {
    this.ptr = _emscripten_bind_btVehicleTuning_btVehicleTuning_0();
    WrapperObject.call(this);
  }
  btVehicleTuning.prototype = Object.create(WrapperObject.prototype);
  btVehicleTuning.prototype.constructor = btVehicleTuning;
  btVehicleTuning.prototype.__class__ = btVehicleTuning;
  btVehicleTuning.__cache__ = {};
  Module['btVehicleTuning'] = btVehicleTuning;

  btVehicleTuning.prototype.get_M_suspensionStiffness = function() {
    var self = this.ptr;
    return __emscripten_bind_btVehicleTuning_get_M_suspensionStiffness_0(self);
  };
  btVehicleTuning.prototype.set_M_suspensionStiffness = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btVehicleTuning_set_M_suspensionStiffness_1(self, arg0_);
  };
  btVehicleTuning.prototype['get_M_suspensionStiffness'] = btVehicleTuning.prototype.get_M_suspensionStiffness;
  btVehicleTuning.prototype['set_M_suspensionStiffness'] = btVehicleTuning.prototype.set_M_suspensionStiffness;
  btVehicleTuning.prototype.get_M_suspensionCompression = function() {
    var self = this.ptr;
    return __emscripten_bind_btVehicleTuning_get_M_suspensionCompression_0(self);
  };
  btVehicleTuning.prototype.set_M_suspensionCompression = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btVehicleTuning_set_M_suspensionCompression_1(self, arg0_);
  };
  btVehicleTuning.prototype['get_M_suspensionCompression'] = btVehicleTuning.prototype.get_M_suspensionCompression;
  btVehicleTuning.prototype['set_M_suspensionCompression'] = btVehicleTuning.prototype.set_M_suspensionCompression;
  btVehicleTuning.prototype.get_M_suspensionDamping = function() {
    var self = this.ptr;
    return __emscripten_bind_btVehicleTuning_get_M_suspensionDamping_0(self);
  };
  btVehicleTuning.prototype.set_M_suspensionDamping = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btVehicleTuning_set_M_suspensionDamping_1(self, arg0_);
  };
  btVehicleTuning.prototype['get_M_suspensionDamping'] = btVehicleTuning.prototype.get_M_suspensionDamping;
  btVehicleTuning.prototype['set_M_suspensionDamping'] = btVehicleTuning.prototype.set_M_suspensionDamping;
  btVehicleTuning.prototype.get_M_maxSuspensionTravelCm = function() {
    var self = this.ptr;
    return __emscripten_bind_btVehicleTuning_get_M_maxSuspensionTravelCm_0(self);
  };
  btVehicleTuning.prototype.set_M_maxSuspensionTravelCm = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btVehicleTuning_set_M_maxSuspensionTravelCm_1(self, arg0_);
  };
  btVehicleTuning.prototype['get_M_maxSuspensionTravelCm'] = btVehicleTuning.prototype.get_M_maxSuspensionTravelCm;
  btVehicleTuning.prototype['set_M_maxSuspensionTravelCm'] = btVehicleTuning.prototype.set_M_maxSuspensionTravelCm;
  btVehicleTuning.prototype.get_M_frictionSlip = function() {
    var self = this.ptr;
    return __emscripten_bind_btVehicleTuning_get_M_frictionSlip_0(self);
  };
  btVehicleTuning.prototype.set_M_frictionSlip = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btVehicleTuning_set_M_frictionSlip_1(self, arg0_);
  };
  btVehicleTuning.prototype['get_M_frictionSlip'] = btVehicleTuning.prototype.get_M_frictionSlip;
  btVehicleTuning.prototype['set_M_frictionSlip'] = btVehicleTuning.prototype.set_M_frictionSlip;
  btVehicleTuning.prototype.get_M_maxSuspensionForce = function() {
    var self = this.ptr;
    return __emscripten_bind_btVehicleTuning_get_M_maxSuspensionForce_0(self);
  };
  btVehicleTuning.prototype.set_M_maxSuspensionForce = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btVehicleTuning_set_M_maxSuspensionForce_1(self, arg0_);
  };
  btVehicleTuning.prototype['get_M_maxSuspensionForce'] = btVehicleTuning.prototype.get_M_maxSuspensionForce;
  btVehicleTuning.prototype['set_M_maxSuspensionForce'] = btVehicleTuning.prototype.set_M_maxSuspensionForce;
  btVehicleTuning.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btVehicleTuning___destroy___0(self);
  };

  function btVehicleRaycaster() { throw "cannot construct a btVehicleRaycaster, no constructor in IDL" }
  btVehicleRaycaster.prototype = Object.create(WrapperObject.prototype);
  btVehicleRaycaster.prototype.constructor = btVehicleRaycaster;
  btVehicleRaycaster.prototype.__class__ = btVehicleRaycaster;
  btVehicleRaycaster.__cache__ = {};
  Module['btVehicleRaycaster'] = btVehicleRaycaster;

  btVehicleRaycaster.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btVehicleRaycaster___destroy___0(self);
  };

  function btDefaultVehicleRaycaster(world) {
    this.ptr = _emscripten_bind_btDefaultVehicleRaycaster_btDefaultVehicleRaycaster_1(world.ptr);
    WrapperObject.call(this);
  }
  btDefaultVehicleRaycaster.prototype = Object.create(btVehicleRaycaster.prototype);
  btDefaultVehicleRaycaster.prototype.constructor = btDefaultVehicleRaycaster;
  btDefaultVehicleRaycaster.prototype.__class__ = btDefaultVehicleRaycaster;
  btDefaultVehicleRaycaster.__cache__ = {};
  Module['btDefaultVehicleRaycaster'] = btDefaultVehicleRaycaster;

  btDefaultVehicleRaycaster.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btDefaultVehicleRaycaster___destroy___0(self);
  };

  function btWheelInfoConstructionInfo() { throw "cannot construct a btWheelInfoConstructionInfo, no constructor in IDL" }
  btWheelInfoConstructionInfo.prototype = Object.create(WrapperObject.prototype);
  btWheelInfoConstructionInfo.prototype.constructor = btWheelInfoConstructionInfo;
  btWheelInfoConstructionInfo.prototype.__class__ = btWheelInfoConstructionInfo;
  btWheelInfoConstructionInfo.__cache__ = {};
  Module['btWheelInfoConstructionInfo'] = btWheelInfoConstructionInfo;

  btWheelInfoConstructionInfo.prototype.get_M_chassisConnectionCS = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfoConstructionInfo_get_M_chassisConnectionCS_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btWheelInfoConstructionInfo.prototype.set_M_chassisConnectionCS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_chassisConnectionCS_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_chassisConnectionCS'] = btWheelInfoConstructionInfo.prototype.get_M_chassisConnectionCS;
  btWheelInfoConstructionInfo.prototype['set_M_chassisConnectionCS'] = btWheelInfoConstructionInfo.prototype.set_M_chassisConnectionCS;
  btWheelInfoConstructionInfo.prototype.get_M_wheelDirectionCS = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfoConstructionInfo_get_M_wheelDirectionCS_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btWheelInfoConstructionInfo.prototype.set_M_wheelDirectionCS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_wheelDirectionCS_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_wheelDirectionCS'] = btWheelInfoConstructionInfo.prototype.get_M_wheelDirectionCS;
  btWheelInfoConstructionInfo.prototype['set_M_wheelDirectionCS'] = btWheelInfoConstructionInfo.prototype.set_M_wheelDirectionCS;
  btWheelInfoConstructionInfo.prototype.get_M_wheelAxleCS = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfoConstructionInfo_get_M_wheelAxleCS_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btWheelInfoConstructionInfo.prototype.set_M_wheelAxleCS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_wheelAxleCS_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_wheelAxleCS'] = btWheelInfoConstructionInfo.prototype.get_M_wheelAxleCS;
  btWheelInfoConstructionInfo.prototype['set_M_wheelAxleCS'] = btWheelInfoConstructionInfo.prototype.set_M_wheelAxleCS;
  btWheelInfoConstructionInfo.prototype.get_M_suspensionRestLength = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_suspensionRestLength_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_suspensionRestLength = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_suspensionRestLength_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_suspensionRestLength'] = btWheelInfoConstructionInfo.prototype.get_M_suspensionRestLength;
  btWheelInfoConstructionInfo.prototype['set_M_suspensionRestLength'] = btWheelInfoConstructionInfo.prototype.set_M_suspensionRestLength;
  btWheelInfoConstructionInfo.prototype.get_M_maxSuspensionTravelCm = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_maxSuspensionTravelCm_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_maxSuspensionTravelCm = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_maxSuspensionTravelCm_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_maxSuspensionTravelCm'] = btWheelInfoConstructionInfo.prototype.get_M_maxSuspensionTravelCm;
  btWheelInfoConstructionInfo.prototype['set_M_maxSuspensionTravelCm'] = btWheelInfoConstructionInfo.prototype.set_M_maxSuspensionTravelCm;
  btWheelInfoConstructionInfo.prototype.get_M_wheelRadius = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_wheelRadius_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_wheelRadius = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_wheelRadius_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_wheelRadius'] = btWheelInfoConstructionInfo.prototype.get_M_wheelRadius;
  btWheelInfoConstructionInfo.prototype['set_M_wheelRadius'] = btWheelInfoConstructionInfo.prototype.set_M_wheelRadius;
  btWheelInfoConstructionInfo.prototype.get_M_suspensionStiffness = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_suspensionStiffness_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_suspensionStiffness = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_suspensionStiffness_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_suspensionStiffness'] = btWheelInfoConstructionInfo.prototype.get_M_suspensionStiffness;
  btWheelInfoConstructionInfo.prototype['set_M_suspensionStiffness'] = btWheelInfoConstructionInfo.prototype.set_M_suspensionStiffness;
  btWheelInfoConstructionInfo.prototype.get_M_wheelsDampingCompression = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_wheelsDampingCompression_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_wheelsDampingCompression = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_wheelsDampingCompression_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_wheelsDampingCompression'] = btWheelInfoConstructionInfo.prototype.get_M_wheelsDampingCompression;
  btWheelInfoConstructionInfo.prototype['set_M_wheelsDampingCompression'] = btWheelInfoConstructionInfo.prototype.set_M_wheelsDampingCompression;
  btWheelInfoConstructionInfo.prototype.get_M_wheelsDampingRelaxation = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_wheelsDampingRelaxation_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_wheelsDampingRelaxation = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_wheelsDampingRelaxation_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_wheelsDampingRelaxation'] = btWheelInfoConstructionInfo.prototype.get_M_wheelsDampingRelaxation;
  btWheelInfoConstructionInfo.prototype['set_M_wheelsDampingRelaxation'] = btWheelInfoConstructionInfo.prototype.set_M_wheelsDampingRelaxation;
  btWheelInfoConstructionInfo.prototype.get_M_frictionSlip = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_frictionSlip_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_frictionSlip = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_frictionSlip_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_frictionSlip'] = btWheelInfoConstructionInfo.prototype.get_M_frictionSlip;
  btWheelInfoConstructionInfo.prototype['set_M_frictionSlip'] = btWheelInfoConstructionInfo.prototype.set_M_frictionSlip;
  btWheelInfoConstructionInfo.prototype.get_M_maxSuspensionForce = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfoConstructionInfo_get_M_maxSuspensionForce_0(self);
  };
  btWheelInfoConstructionInfo.prototype.set_M_maxSuspensionForce = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_maxSuspensionForce_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_maxSuspensionForce'] = btWheelInfoConstructionInfo.prototype.get_M_maxSuspensionForce;
  btWheelInfoConstructionInfo.prototype['set_M_maxSuspensionForce'] = btWheelInfoConstructionInfo.prototype.set_M_maxSuspensionForce;
  btWheelInfoConstructionInfo.prototype.get_M_bIsFrontWheel = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btWheelInfoConstructionInfo_get_M_bIsFrontWheel_0(self));
  };
  btWheelInfoConstructionInfo.prototype.set_M_bIsFrontWheel = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btWheelInfoConstructionInfo_set_M_bIsFrontWheel_1(self, arg0_);
  };
  btWheelInfoConstructionInfo.prototype['get_M_bIsFrontWheel'] = btWheelInfoConstructionInfo.prototype.get_M_bIsFrontWheel;
  btWheelInfoConstructionInfo.prototype['set_M_bIsFrontWheel'] = btWheelInfoConstructionInfo.prototype.set_M_bIsFrontWheel;
  btWheelInfoConstructionInfo.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btWheelInfoConstructionInfo___destroy___0(self);
  };

  function btWheelInfo() { throw "cannot construct a btWheelInfo, no constructor in IDL" }
  btWheelInfo.prototype = Object.create(WrapperObject.prototype);
  btWheelInfo.prototype.constructor = btWheelInfo;
  btWheelInfo.prototype.__class__ = btWheelInfo;
  btWheelInfo.__cache__ = {};
  Module['btWheelInfo'] = btWheelInfo;

  btWheelInfo.prototype.getSuspensionRestLength = function() {
    var self = this.ptr;
    return _emscripten_bind_btWheelInfo_getSuspensionRestLength_0(self);
  };
  btWheelInfo.prototype['getSuspensionRestLength'] = btWheelInfo.prototype.getSuspensionRestLength;

  btWheelInfo.prototype.updateWheel = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    _emscripten_bind_btWheelInfo_updateWheel_2(self, arg0_, arg1_);
  };
  btWheelInfo.prototype['updateWheel'] = btWheelInfo.prototype.updateWheel;

  btWheelInfo.prototype.get_M_suspensionStiffness = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_suspensionStiffness_0(self);
  };
  btWheelInfo.prototype.set_M_suspensionStiffness = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_suspensionStiffness_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_suspensionStiffness'] = btWheelInfo.prototype.get_M_suspensionStiffness;
  btWheelInfo.prototype['set_M_suspensionStiffness'] = btWheelInfo.prototype.set_M_suspensionStiffness;
  btWheelInfo.prototype.get_M_frictionSlip = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_frictionSlip_0(self);
  };
  btWheelInfo.prototype.set_M_frictionSlip = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_frictionSlip_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_frictionSlip'] = btWheelInfo.prototype.get_M_frictionSlip;
  btWheelInfo.prototype['set_M_frictionSlip'] = btWheelInfo.prototype.set_M_frictionSlip;
  btWheelInfo.prototype.get_M_engineForce = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_engineForce_0(self);
  };
  btWheelInfo.prototype.set_M_engineForce = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_engineForce_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_engineForce'] = btWheelInfo.prototype.get_M_engineForce;
  btWheelInfo.prototype['set_M_engineForce'] = btWheelInfo.prototype.set_M_engineForce;
  btWheelInfo.prototype.get_M_brake = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_brake_0(self);
  };
  btWheelInfo.prototype.set_M_brake = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_brake_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_brake'] = btWheelInfo.prototype.get_M_brake;
  btWheelInfo.prototype['set_M_brake'] = btWheelInfo.prototype.set_M_brake;
  btWheelInfo.prototype.get_M_bIsFrontWheel = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btWheelInfo_get_M_bIsFrontWheel_0(self));
  };
  btWheelInfo.prototype.set_M_bIsFrontWheel = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btWheelInfo_set_M_bIsFrontWheel_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_bIsFrontWheel'] = btWheelInfo.prototype.get_M_bIsFrontWheel;
  btWheelInfo.prototype['set_M_bIsFrontWheel'] = btWheelInfo.prototype.set_M_bIsFrontWheel;
  btWheelInfo.prototype.get_M_worldTransform = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfo_get_M_worldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btWheelInfo.prototype.set_M_worldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfo_set_M_worldTransform_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_worldTransform'] = btWheelInfo.prototype.get_M_worldTransform;
  btWheelInfo.prototype['set_M_worldTransform'] = btWheelInfo.prototype.set_M_worldTransform;
  btWheelInfo.prototype.get_M_chassisConnectionPointCS = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfo_get_M_chassisConnectionPointCS_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btWheelInfo.prototype.set_M_chassisConnectionPointCS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfo_set_M_chassisConnectionPointCS_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_chassisConnectionPointCS'] = btWheelInfo.prototype.get_M_chassisConnectionPointCS;
  btWheelInfo.prototype['set_M_chassisConnectionPointCS'] = btWheelInfo.prototype.set_M_chassisConnectionPointCS;
  btWheelInfo.prototype.get_M_wheelDirectionCS = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfo_get_M_wheelDirectionCS_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btWheelInfo.prototype.set_M_wheelDirectionCS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfo_set_M_wheelDirectionCS_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_wheelDirectionCS'] = btWheelInfo.prototype.get_M_wheelDirectionCS;
  btWheelInfo.prototype['set_M_wheelDirectionCS'] = btWheelInfo.prototype.set_M_wheelDirectionCS;
  btWheelInfo.prototype.get_M_wheelAxleCS = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfo_get_M_wheelAxleCS_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btWheelInfo.prototype.set_M_wheelAxleCS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfo_set_M_wheelAxleCS_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_wheelAxleCS'] = btWheelInfo.prototype.get_M_wheelAxleCS;
  btWheelInfo.prototype['set_M_wheelAxleCS'] = btWheelInfo.prototype.set_M_wheelAxleCS;
  btWheelInfo.prototype.get_M_suspensionRestLength1 = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_suspensionRestLength1_0(self);
  };
  btWheelInfo.prototype.set_M_suspensionRestLength1 = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_suspensionRestLength1_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_suspensionRestLength1'] = btWheelInfo.prototype.get_M_suspensionRestLength1;
  btWheelInfo.prototype['set_M_suspensionRestLength1'] = btWheelInfo.prototype.set_M_suspensionRestLength1;
  btWheelInfo.prototype.get_M_maxSuspensionTravelCm = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_maxSuspensionTravelCm_0(self);
  };
  btWheelInfo.prototype.set_M_maxSuspensionTravelCm = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_maxSuspensionTravelCm_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_maxSuspensionTravelCm'] = btWheelInfo.prototype.get_M_maxSuspensionTravelCm;
  btWheelInfo.prototype['set_M_maxSuspensionTravelCm'] = btWheelInfo.prototype.set_M_maxSuspensionTravelCm;
  btWheelInfo.prototype.get_M_wheelsRadius = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_wheelsRadius_0(self);
  };
  btWheelInfo.prototype.set_M_wheelsRadius = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_wheelsRadius_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_wheelsRadius'] = btWheelInfo.prototype.get_M_wheelsRadius;
  btWheelInfo.prototype['set_M_wheelsRadius'] = btWheelInfo.prototype.set_M_wheelsRadius;
  btWheelInfo.prototype.get_M_suspensionStiffness = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_suspensionStiffness_0(self);
  };
  btWheelInfo.prototype.set_M_suspensionStiffness = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_suspensionStiffness_1(self, arg0_);
  };
  btWheelInfo.prototype.get_M_wheelsDampingCompression = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_wheelsDampingCompression_0(self);
  };
  btWheelInfo.prototype.set_M_wheelsDampingCompression = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_wheelsDampingCompression_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_wheelsDampingCompression'] = btWheelInfo.prototype.get_M_wheelsDampingCompression;
  btWheelInfo.prototype['set_M_wheelsDampingCompression'] = btWheelInfo.prototype.set_M_wheelsDampingCompression;
  btWheelInfo.prototype.get_M_wheelsDampingRelaxation = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_wheelsDampingRelaxation_0(self);
  };
  btWheelInfo.prototype.set_M_wheelsDampingRelaxation = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_wheelsDampingRelaxation_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_wheelsDampingRelaxation'] = btWheelInfo.prototype.get_M_wheelsDampingRelaxation;
  btWheelInfo.prototype['set_M_wheelsDampingRelaxation'] = btWheelInfo.prototype.set_M_wheelsDampingRelaxation;
  btWheelInfo.prototype.get_M_frictionSlip = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_frictionSlip_0(self);
  };
  btWheelInfo.prototype.set_M_frictionSlip = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_frictionSlip_1(self, arg0_);
  };
  btWheelInfo.prototype.get_M_steering = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_steering_0(self);
  };
  btWheelInfo.prototype.set_M_steering = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_steering_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_steering'] = btWheelInfo.prototype.get_M_steering;
  btWheelInfo.prototype['set_M_steering'] = btWheelInfo.prototype.set_M_steering;
  btWheelInfo.prototype.get_M_engineForce = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_engineForce_0(self);
  };
  btWheelInfo.prototype.set_M_engineForce = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_engineForce_1(self, arg0_);
  };
  btWheelInfo.prototype.get_M_rollInfluence = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_rollInfluence_0(self);
  };
  btWheelInfo.prototype.set_M_rollInfluence = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_rollInfluence_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_rollInfluence'] = btWheelInfo.prototype.get_M_rollInfluence;
  btWheelInfo.prototype['set_M_rollInfluence'] = btWheelInfo.prototype.set_M_rollInfluence;
  btWheelInfo.prototype.get_M_maxSuspensionForce = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_maxSuspensionForce_0(self);
  };
  btWheelInfo.prototype.set_M_maxSuspensionForce = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_maxSuspensionForce_1(self, arg0_);
  };
  btWheelInfo.prototype.get_M_brake = function() {
    var self = this.ptr;
    return __emscripten_bind_btWheelInfo_get_M_brake_0(self);
  };
  btWheelInfo.prototype.set_M_brake = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btWheelInfo_set_M_brake_1(self, arg0_);
  };
  btWheelInfo.prototype.get_M_bIsFrontWheel = function() {
    var self = this.ptr;
    return !!(__emscripten_bind_btWheelInfo_get_M_bIsFrontWheel_0(self));
  };
  btWheelInfo.prototype.set_M_bIsFrontWheel = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    __emscripten_bind_btWheelInfo_set_M_bIsFrontWheel_1(self, arg0_);
  };
  btWheelInfo.prototype.get_M_clientInfo = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfo_get_M_clientInfo_0(self);
    return WrapperObject.getCache(VoidPtr)[rv];
  };
  btWheelInfo.prototype.set_M_clientInfo = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfo_set_M_clientInfo_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_clientInfo'] = btWheelInfo.prototype.get_M_clientInfo;
  btWheelInfo.prototype['set_M_clientInfo'] = btWheelInfo.prototype.set_M_clientInfo;
  btWheelInfo.prototype.get_M_raycastInfo = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btWheelInfo_get_M_raycastInfo_0(self);
    return WrapperObject.getCache(btWheelInfoRaycastInfo)[rv];
  };
  btWheelInfo.prototype.set_M_raycastInfo = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btWheelInfo_set_M_raycastInfo_1(self, arg0_);
  };
  btWheelInfo.prototype['get_M_raycastInfo'] = btWheelInfo.prototype.get_M_raycastInfo;
  btWheelInfo.prototype['set_M_raycastInfo'] = btWheelInfo.prototype.set_M_raycastInfo;
  btWheelInfo.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btWheelInfo___destroy___0(self);
  };

  function btRaycastVehicle(tuning, chassis, raycaster) {
    this.ptr = _emscripten_bind_btRaycastVehicle_btRaycastVehicle_3(tuning.ptr, chassis.ptr, raycaster.ptr);
    WrapperObject.call(this);
  }
  btRaycastVehicle.prototype = Object.create(btActionInterface.prototype);
  btRaycastVehicle.prototype.constructor = btRaycastVehicle;
  btRaycastVehicle.prototype.__class__ = btRaycastVehicle;
  btRaycastVehicle.__cache__ = {};
  Module['btRaycastVehicle'] = btRaycastVehicle;

  btRaycastVehicle.prototype.applyEngineForce = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btRaycastVehicle_applyEngineForce_2(self, arg0_, arg1_);
  };
  btRaycastVehicle.prototype['applyEngineForce'] = btRaycastVehicle.prototype.applyEngineForce;

  btRaycastVehicle.prototype.setSteeringValue = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btRaycastVehicle_setSteeringValue_2(self, arg0_, arg1_);
  };
  btRaycastVehicle.prototype['setSteeringValue'] = btRaycastVehicle.prototype.setSteeringValue;

  btRaycastVehicle.prototype.getWheelTransformWS = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btRaycastVehicle_getWheelTransformWS_1(self, arg0_);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btRaycastVehicle.prototype['getWheelTransformWS'] = btRaycastVehicle.prototype.getWheelTransformWS;

  btRaycastVehicle.prototype.updateWheelTransform = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = !!(arg1);
    _emscripten_bind_btRaycastVehicle_updateWheelTransform_2(self, arg0_, arg1_);
  };
  btRaycastVehicle.prototype['updateWheelTransform'] = btRaycastVehicle.prototype.updateWheelTransform;

  btRaycastVehicle.prototype.addWheel = function(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    var arg2_ = arg2.ptr;
    var arg3_ = arg3;
    var arg4_ = arg4;
    var arg5_ = arg5.ptr;
    var arg6_ = !!(arg6);
    var rv = _emscripten_bind_btRaycastVehicle_addWheel_7(self, arg0_, arg1_, arg2_, arg3_, arg4_, arg5_, arg6_);
    return WrapperObject.getCache(btWheelInfo)[rv];
  };
  btRaycastVehicle.prototype['addWheel'] = btRaycastVehicle.prototype.addWheel;

  btRaycastVehicle.prototype.getNumWheels = function() {
    var self = this.ptr;
    return _emscripten_bind_btRaycastVehicle_getNumWheels_0(self);
  };
  btRaycastVehicle.prototype['getNumWheels'] = btRaycastVehicle.prototype.getNumWheels;

  btRaycastVehicle.prototype.getWheelInfo = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btRaycastVehicle_getWheelInfo_1(self, arg0_);
    return WrapperObject.getCache(btWheelInfo)[rv];
  };
  btRaycastVehicle.prototype['getWheelInfo'] = btRaycastVehicle.prototype.getWheelInfo;

  btRaycastVehicle.prototype.setBrake = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    _emscripten_bind_btRaycastVehicle_setBrake_2(self, arg0_, arg1_);
  };
  btRaycastVehicle.prototype['setBrake'] = btRaycastVehicle.prototype.setBrake;

  btRaycastVehicle.prototype.setCoordinateSystem = function(arg0, arg1, arg2) {
    var self = this.ptr;
    var arg0_ = arg0;
    var arg1_ = arg1;
    var arg2_ = arg2;
    _emscripten_bind_btRaycastVehicle_setCoordinateSystem_3(self, arg0_, arg1_, arg2_);
  };
  btRaycastVehicle.prototype['setCoordinateSystem'] = btRaycastVehicle.prototype.setCoordinateSystem;

  btRaycastVehicle.prototype.getCurrentSpeedKmHour = function() {
    var self = this.ptr;
    return _emscripten_bind_btRaycastVehicle_getCurrentSpeedKmHour_0(self);
  };
  btRaycastVehicle.prototype['getCurrentSpeedKmHour'] = btRaycastVehicle.prototype.getCurrentSpeedKmHour;

  btRaycastVehicle.prototype.getChassisWorldTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRaycastVehicle_getChassisWorldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btRaycastVehicle.prototype['getChassisWorldTransform'] = btRaycastVehicle.prototype.getChassisWorldTransform;

  btRaycastVehicle.prototype.raycast = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btRaycastVehicle_raycast_1(self, arg0_);
  };
  btRaycastVehicle.prototype['raycast'] = btRaycastVehicle.prototype.raycast;

  btRaycastVehicle.prototype.updateVehicle = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRaycastVehicle_updateVehicle_1(self, arg0_);
  };
  btRaycastVehicle.prototype['updateVehicle'] = btRaycastVehicle.prototype.updateVehicle;

  btRaycastVehicle.prototype.resetSuspension = function() {
    var self = this.ptr;
    _emscripten_bind_btRaycastVehicle_resetSuspension_0(self);
  };
  btRaycastVehicle.prototype['resetSuspension'] = btRaycastVehicle.prototype.resetSuspension;

  btRaycastVehicle.prototype.getSteeringValue = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    return _emscripten_bind_btRaycastVehicle_getSteeringValue_1(self, arg0_);
  };
  btRaycastVehicle.prototype['getSteeringValue'] = btRaycastVehicle.prototype.getSteeringValue;

  btRaycastVehicle.prototype.updateWheelTransformsWS = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = !!(arg1);
    _emscripten_bind_btRaycastVehicle_updateWheelTransformsWS_2(self, arg0_, arg1_);
  };
  btRaycastVehicle.prototype['updateWheelTransformsWS'] = btRaycastVehicle.prototype.updateWheelTransformsWS;

  btRaycastVehicle.prototype.setPitchControl = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRaycastVehicle_setPitchControl_1(self, arg0_);
  };
  btRaycastVehicle.prototype['setPitchControl'] = btRaycastVehicle.prototype.setPitchControl;

  btRaycastVehicle.prototype.updateSuspension = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRaycastVehicle_updateSuspension_1(self, arg0_);
  };
  btRaycastVehicle.prototype['updateSuspension'] = btRaycastVehicle.prototype.updateSuspension;

  btRaycastVehicle.prototype.updateFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRaycastVehicle_updateFriction_1(self, arg0_);
  };
  btRaycastVehicle.prototype['updateFriction'] = btRaycastVehicle.prototype.updateFriction;

  btRaycastVehicle.prototype.getRigidBody = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRaycastVehicle_getRigidBody_0(self);
    return WrapperObject.getCache(btRigidBody)[rv];
  };
  btRaycastVehicle.prototype['getRigidBody'] = btRaycastVehicle.prototype.getRigidBody;

  btRaycastVehicle.prototype.getUpAxis = function() {
    var self = this.ptr;
    return _emscripten_bind_btRaycastVehicle_getUpAxis_0(self);
  };
  btRaycastVehicle.prototype['getUpAxis'] = btRaycastVehicle.prototype.getUpAxis;

  btRaycastVehicle.prototype.getForwardAxis = function() {
    var self = this.ptr;
    return _emscripten_bind_btRaycastVehicle_getForwardAxis_0(self);
  };
  btRaycastVehicle.prototype['getForwardAxis'] = btRaycastVehicle.prototype.getForwardAxis;

  btRaycastVehicle.prototype.getForwardVector = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btRaycastVehicle_getForwardVector_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btRaycastVehicle.prototype['getForwardVector'] = btRaycastVehicle.prototype.getForwardVector;

  btRaycastVehicle.prototype.getUserConstraintType = function() {
    var self = this.ptr;
    return _emscripten_bind_btRaycastVehicle_getUserConstraintType_0(self);
  };
  btRaycastVehicle.prototype['getUserConstraintType'] = btRaycastVehicle.prototype.getUserConstraintType;

  btRaycastVehicle.prototype.setUserConstraintType = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRaycastVehicle_setUserConstraintType_1(self, arg0_);
  };
  btRaycastVehicle.prototype['setUserConstraintType'] = btRaycastVehicle.prototype.setUserConstraintType;

  btRaycastVehicle.prototype.setUserConstraintId = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btRaycastVehicle_setUserConstraintId_1(self, arg0_);
  };
  btRaycastVehicle.prototype['setUserConstraintId'] = btRaycastVehicle.prototype.setUserConstraintId;

  btRaycastVehicle.prototype.getUserConstraintId = function() {
    var self = this.ptr;
    return _emscripten_bind_btRaycastVehicle_getUserConstraintId_0(self);
  };
  btRaycastVehicle.prototype['getUserConstraintId'] = btRaycastVehicle.prototype.getUserConstraintId;

  btRaycastVehicle.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btRaycastVehicle___destroy___0(self);
  };

  function btKinematicCharacterController(ghostObject, convexShape, stepHeight, upAxis) {
    if (upAxis === undefined) {
      this.ptr = _emscripten_bind_btKinematicCharacterController_btKinematicCharacterController_3(ghostObject.ptr, convexShape.ptr, stepHeight);
      WrapperObject.call(this);
      return;
    }
    this.ptr = _emscripten_bind_btKinematicCharacterController_btKinematicCharacterController_4(ghostObject.ptr, convexShape.ptr, stepHeight, upAxis);
    WrapperObject.call(this);
  }
  btKinematicCharacterController.prototype = Object.create(btActionInterface.prototype);
  btKinematicCharacterController.prototype.constructor = btKinematicCharacterController;
  btKinematicCharacterController.prototype.__class__ = btKinematicCharacterController;
  btKinematicCharacterController.__cache__ = {};
  Module['btKinematicCharacterController'] = btKinematicCharacterController;

  btKinematicCharacterController.prototype.setUpAxis = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btKinematicCharacterController_setUpAxis_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setUpAxis'] = btKinematicCharacterController.prototype.setUpAxis;

  btKinematicCharacterController.prototype.setWalkDirection = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btKinematicCharacterController_setWalkDirection_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setWalkDirection'] = btKinematicCharacterController.prototype.setWalkDirection;

  btKinematicCharacterController.prototype.setVelocityForTimeInterval = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btKinematicCharacterController_setVelocityForTimeInterval_2(self, arg0_, arg1_);
  };
  btKinematicCharacterController.prototype['setVelocityForTimeInterval'] = btKinematicCharacterController.prototype.setVelocityForTimeInterval;

  btKinematicCharacterController.prototype.warp = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btKinematicCharacterController_warp_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['warp'] = btKinematicCharacterController.prototype.warp;

  btKinematicCharacterController.prototype.preStep = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btKinematicCharacterController_preStep_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['preStep'] = btKinematicCharacterController.prototype.preStep;

  btKinematicCharacterController.prototype.playerStep = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btKinematicCharacterController_playerStep_2(self, arg0_, arg1_);
  };
  btKinematicCharacterController.prototype['playerStep'] = btKinematicCharacterController.prototype.playerStep;

  btKinematicCharacterController.prototype.setFallSpeed = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btKinematicCharacterController_setFallSpeed_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setFallSpeed'] = btKinematicCharacterController.prototype.setFallSpeed;

  btKinematicCharacterController.prototype.setJumpSpeed = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btKinematicCharacterController_setJumpSpeed_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setJumpSpeed'] = btKinematicCharacterController.prototype.setJumpSpeed;

  btKinematicCharacterController.prototype.setMaxJumpHeight = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btKinematicCharacterController_setMaxJumpHeight_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setMaxJumpHeight'] = btKinematicCharacterController.prototype.setMaxJumpHeight;

  btKinematicCharacterController.prototype.canJump = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btKinematicCharacterController_canJump_0(self));
  };
  btKinematicCharacterController.prototype['canJump'] = btKinematicCharacterController.prototype.canJump;

  btKinematicCharacterController.prototype.jump = function() {
    var self = this.ptr;
    _emscripten_bind_btKinematicCharacterController_jump_0(self);
  };
  btKinematicCharacterController.prototype['jump'] = btKinematicCharacterController.prototype.jump;

  btKinematicCharacterController.prototype.setGravity = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btKinematicCharacterController_setGravity_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setGravity'] = btKinematicCharacterController.prototype.setGravity;

  btKinematicCharacterController.prototype.getGravity = function() {
    var self = this.ptr;
    return _emscripten_bind_btKinematicCharacterController_getGravity_0(self);
  };
  btKinematicCharacterController.prototype['getGravity'] = btKinematicCharacterController.prototype.getGravity;

  btKinematicCharacterController.prototype.setMaxSlope = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btKinematicCharacterController_setMaxSlope_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setMaxSlope'] = btKinematicCharacterController.prototype.setMaxSlope;

  btKinematicCharacterController.prototype.getMaxSlope = function() {
    var self = this.ptr;
    return _emscripten_bind_btKinematicCharacterController_getMaxSlope_0(self);
  };
  btKinematicCharacterController.prototype['getMaxSlope'] = btKinematicCharacterController.prototype.getMaxSlope;

  btKinematicCharacterController.prototype.getGhostObject = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btKinematicCharacterController_getGhostObject_0(self);
    return WrapperObject.getCache(btPairCachingGhostObject)[rv];
  };
  btKinematicCharacterController.prototype['getGhostObject'] = btKinematicCharacterController.prototype.getGhostObject;

  btKinematicCharacterController.prototype.setUseGhostSweepTest = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btKinematicCharacterController_setUseGhostSweepTest_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setUseGhostSweepTest'] = btKinematicCharacterController.prototype.setUseGhostSweepTest;

  btKinematicCharacterController.prototype.onGround = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btKinematicCharacterController_onGround_0(self));
  };
  btKinematicCharacterController.prototype['onGround'] = btKinematicCharacterController.prototype.onGround;

  btKinematicCharacterController.prototype.setUpInterpolate = function(arg0) {
    var self = this.ptr;
    var arg0_ = !!(arg0);
    _emscripten_bind_btKinematicCharacterController_setUpInterpolate_1(self, arg0_);
  };
  btKinematicCharacterController.prototype['setUpInterpolate'] = btKinematicCharacterController.prototype.setUpInterpolate;

  btKinematicCharacterController.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btKinematicCharacterController___destroy___0(self);
  };

  function btGhostObject() {
    this.ptr = _emscripten_bind_btGhostObject_btGhostObject_0();
    WrapperObject.call(this);
  }
  btGhostObject.prototype = Object.create(btCollisionObject.prototype);
  btGhostObject.prototype.constructor = btGhostObject;
  btGhostObject.prototype.__class__ = btGhostObject;
  btGhostObject.__cache__ = {};
  Module['btGhostObject'] = btGhostObject;

  btGhostObject.prototype.getNumOverlappingObjects = function() {
    var self = this.ptr;
    return _emscripten_bind_btGhostObject_getNumOverlappingObjects_0(self);
  };
  btGhostObject.prototype['getNumOverlappingObjects'] = btGhostObject.prototype.getNumOverlappingObjects;

  btGhostObject.prototype.getOverlappingObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btGhostObject_getOverlappingObject_1(self, arg0_);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  btGhostObject.prototype['getOverlappingObject'] = btGhostObject.prototype.getOverlappingObject;

  btGhostObject.prototype.setAnisotropicFriction = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btGhostObject_setAnisotropicFriction_2(self, arg0_, arg1_);
  };
  btGhostObject.prototype['setAnisotropicFriction'] = btGhostObject.prototype.setAnisotropicFriction;

  btGhostObject.prototype.getCollisionShape = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btGhostObject_getCollisionShape_0(self);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btGhostObject.prototype['getCollisionShape'] = btGhostObject.prototype.getCollisionShape;

  btGhostObject.prototype.setContactProcessingThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setContactProcessingThreshold_1(self, arg0_);
  };
  btGhostObject.prototype['setContactProcessingThreshold'] = btGhostObject.prototype.setContactProcessingThreshold;

  btGhostObject.prototype.setActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setActivationState_1(self, arg0_);
  };
  btGhostObject.prototype['setActivationState'] = btGhostObject.prototype.setActivationState;

  btGhostObject.prototype.forceActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_forceActivationState_1(self, arg0_);
  };
  btGhostObject.prototype['forceActivationState'] = btGhostObject.prototype.forceActivationState;

  btGhostObject.prototype.activate = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_activate_1(self, arg0_);
  };
  btGhostObject.prototype['activate'] = btGhostObject.prototype.activate;

  btGhostObject.prototype.isActive = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btGhostObject_isActive_0(self));
  };
  btGhostObject.prototype['isActive'] = btGhostObject.prototype.isActive;

  btGhostObject.prototype.isKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btGhostObject_isKinematicObject_0(self));
  };
  btGhostObject.prototype['isKinematicObject'] = btGhostObject.prototype.isKinematicObject;

  btGhostObject.prototype.isStaticObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btGhostObject_isStaticObject_0(self));
  };
  btGhostObject.prototype['isStaticObject'] = btGhostObject.prototype.isStaticObject;

  btGhostObject.prototype.isStaticOrKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btGhostObject_isStaticOrKinematicObject_0(self));
  };
  btGhostObject.prototype['isStaticOrKinematicObject'] = btGhostObject.prototype.isStaticOrKinematicObject;

  btGhostObject.prototype.setRestitution = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setRestitution_1(self, arg0_);
  };
  btGhostObject.prototype['setRestitution'] = btGhostObject.prototype.setRestitution;

  btGhostObject.prototype.setFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setFriction_1(self, arg0_);
  };
  btGhostObject.prototype['setFriction'] = btGhostObject.prototype.setFriction;

  btGhostObject.prototype.setRollingFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setRollingFriction_1(self, arg0_);
  };
  btGhostObject.prototype['setRollingFriction'] = btGhostObject.prototype.setRollingFriction;

  btGhostObject.prototype.getWorldTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btGhostObject_getWorldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btGhostObject.prototype['getWorldTransform'] = btGhostObject.prototype.getWorldTransform;

  btGhostObject.prototype.getCollisionFlags = function() {
    var self = this.ptr;
    return _emscripten_bind_btGhostObject_getCollisionFlags_0(self);
  };
  btGhostObject.prototype['getCollisionFlags'] = btGhostObject.prototype.getCollisionFlags;

  btGhostObject.prototype.setCollisionFlags = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setCollisionFlags_1(self, arg0_);
  };
  btGhostObject.prototype['setCollisionFlags'] = btGhostObject.prototype.setCollisionFlags;

  btGhostObject.prototype.setWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGhostObject_setWorldTransform_1(self, arg0_);
  };
  btGhostObject.prototype['setWorldTransform'] = btGhostObject.prototype.setWorldTransform;

  btGhostObject.prototype.setCollisionShape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGhostObject_setCollisionShape_1(self, arg0_);
  };
  btGhostObject.prototype['setCollisionShape'] = btGhostObject.prototype.setCollisionShape;

  btGhostObject.prototype.setCcdMotionThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setCcdMotionThreshold_1(self, arg0_);
  };
  btGhostObject.prototype['setCcdMotionThreshold'] = btGhostObject.prototype.setCcdMotionThreshold;

  btGhostObject.prototype.setCcdSweptSphereRadius = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setCcdSweptSphereRadius_1(self, arg0_);
  };
  btGhostObject.prototype['setCcdSweptSphereRadius'] = btGhostObject.prototype.setCcdSweptSphereRadius;

  btGhostObject.prototype.getUserIndex = function() {
    var self = this.ptr;
    return _emscripten_bind_btGhostObject_getUserIndex_0(self);
  };
  btGhostObject.prototype['getUserIndex'] = btGhostObject.prototype.getUserIndex;

  btGhostObject.prototype.setUserIndex = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btGhostObject_setUserIndex_1(self, arg0_);
  };
  btGhostObject.prototype['setUserIndex'] = btGhostObject.prototype.setUserIndex;

  btGhostObject.prototype.getUserPointer = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btGhostObject_getUserPointer_0(self);
    return WrapperObject.getCache(VoidPtr)[rv];
  };
  btGhostObject.prototype['getUserPointer'] = btGhostObject.prototype.getUserPointer;

  btGhostObject.prototype.setUserPointer = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btGhostObject_setUserPointer_1(self, arg0_);
  };
  btGhostObject.prototype['setUserPointer'] = btGhostObject.prototype.setUserPointer;

  btGhostObject.prototype.getBroadphaseHandle = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btGhostObject_getBroadphaseHandle_0(self);
    return WrapperObject.getCache(btBroadphaseProxy)[rv];
  };
  btGhostObject.prototype['getBroadphaseHandle'] = btGhostObject.prototype.getBroadphaseHandle;

  btGhostObject.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btGhostObject___destroy___0(self);
  };

  function btPairCachingGhostObject() {
    this.ptr = _emscripten_bind_btPairCachingGhostObject_btPairCachingGhostObject_0();
    WrapperObject.call(this);
  }
  btPairCachingGhostObject.prototype = Object.create(btGhostObject.prototype);
  btPairCachingGhostObject.prototype.constructor = btPairCachingGhostObject;
  btPairCachingGhostObject.prototype.__class__ = btPairCachingGhostObject;
  btPairCachingGhostObject.__cache__ = {};
  Module['btPairCachingGhostObject'] = btPairCachingGhostObject;

  btPairCachingGhostObject.prototype.getNumOverlappingObjects = function() {
    var self = this.ptr;
    return _emscripten_bind_btPairCachingGhostObject_getNumOverlappingObjects_0(self);
  };
  btPairCachingGhostObject.prototype['getNumOverlappingObjects'] = btPairCachingGhostObject.prototype.getNumOverlappingObjects;

  btPairCachingGhostObject.prototype.getOverlappingObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    var rv = _emscripten_bind_btPairCachingGhostObject_getOverlappingObject_1(self, arg0_);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  btPairCachingGhostObject.prototype['getOverlappingObject'] = btPairCachingGhostObject.prototype.getOverlappingObject;

  btPairCachingGhostObject.prototype.setAnisotropicFriction = function(arg0, arg1) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1;
    _emscripten_bind_btPairCachingGhostObject_setAnisotropicFriction_2(self, arg0_, arg1_);
  };
  btPairCachingGhostObject.prototype['setAnisotropicFriction'] = btPairCachingGhostObject.prototype.setAnisotropicFriction;

  btPairCachingGhostObject.prototype.getCollisionShape = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPairCachingGhostObject_getCollisionShape_0(self);
    return WrapperObject.getCache(btCollisionShape)[rv];
  };
  btPairCachingGhostObject.prototype['getCollisionShape'] = btPairCachingGhostObject.prototype.getCollisionShape;

  btPairCachingGhostObject.prototype.setContactProcessingThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setContactProcessingThreshold_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setContactProcessingThreshold'] = btPairCachingGhostObject.prototype.setContactProcessingThreshold;

  btPairCachingGhostObject.prototype.setActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setActivationState_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setActivationState'] = btPairCachingGhostObject.prototype.setActivationState;

  btPairCachingGhostObject.prototype.forceActivationState = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_forceActivationState_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['forceActivationState'] = btPairCachingGhostObject.prototype.forceActivationState;

  btPairCachingGhostObject.prototype.activate = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_activate_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['activate'] = btPairCachingGhostObject.prototype.activate;

  btPairCachingGhostObject.prototype.isActive = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btPairCachingGhostObject_isActive_0(self));
  };
  btPairCachingGhostObject.prototype['isActive'] = btPairCachingGhostObject.prototype.isActive;

  btPairCachingGhostObject.prototype.isKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btPairCachingGhostObject_isKinematicObject_0(self));
  };
  btPairCachingGhostObject.prototype['isKinematicObject'] = btPairCachingGhostObject.prototype.isKinematicObject;

  btPairCachingGhostObject.prototype.isStaticObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btPairCachingGhostObject_isStaticObject_0(self));
  };
  btPairCachingGhostObject.prototype['isStaticObject'] = btPairCachingGhostObject.prototype.isStaticObject;

  btPairCachingGhostObject.prototype.isStaticOrKinematicObject = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_btPairCachingGhostObject_isStaticOrKinematicObject_0(self));
  };
  btPairCachingGhostObject.prototype['isStaticOrKinematicObject'] = btPairCachingGhostObject.prototype.isStaticOrKinematicObject;

  btPairCachingGhostObject.prototype.setRestitution = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setRestitution_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setRestitution'] = btPairCachingGhostObject.prototype.setRestitution;

  btPairCachingGhostObject.prototype.setFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setFriction_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setFriction'] = btPairCachingGhostObject.prototype.setFriction;

  btPairCachingGhostObject.prototype.setRollingFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setRollingFriction_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setRollingFriction'] = btPairCachingGhostObject.prototype.setRollingFriction;

  btPairCachingGhostObject.prototype.getWorldTransform = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPairCachingGhostObject_getWorldTransform_0(self);
    return WrapperObject.getCache(btTransform)[rv];
  };
  btPairCachingGhostObject.prototype['getWorldTransform'] = btPairCachingGhostObject.prototype.getWorldTransform;

  btPairCachingGhostObject.prototype.getCollisionFlags = function() {
    var self = this.ptr;
    return _emscripten_bind_btPairCachingGhostObject_getCollisionFlags_0(self);
  };
  btPairCachingGhostObject.prototype['getCollisionFlags'] = btPairCachingGhostObject.prototype.getCollisionFlags;

  btPairCachingGhostObject.prototype.setCollisionFlags = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setCollisionFlags_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setCollisionFlags'] = btPairCachingGhostObject.prototype.setCollisionFlags;

  btPairCachingGhostObject.prototype.setWorldTransform = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btPairCachingGhostObject_setWorldTransform_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setWorldTransform'] = btPairCachingGhostObject.prototype.setWorldTransform;

  btPairCachingGhostObject.prototype.setCollisionShape = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btPairCachingGhostObject_setCollisionShape_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setCollisionShape'] = btPairCachingGhostObject.prototype.setCollisionShape;

  btPairCachingGhostObject.prototype.setCcdMotionThreshold = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setCcdMotionThreshold_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setCcdMotionThreshold'] = btPairCachingGhostObject.prototype.setCcdMotionThreshold;

  btPairCachingGhostObject.prototype.setCcdSweptSphereRadius = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setCcdSweptSphereRadius_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setCcdSweptSphereRadius'] = btPairCachingGhostObject.prototype.setCcdSweptSphereRadius;

  btPairCachingGhostObject.prototype.getUserIndex = function() {
    var self = this.ptr;
    return _emscripten_bind_btPairCachingGhostObject_getUserIndex_0(self);
  };
  btPairCachingGhostObject.prototype['getUserIndex'] = btPairCachingGhostObject.prototype.getUserIndex;

  btPairCachingGhostObject.prototype.setUserIndex = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    _emscripten_bind_btPairCachingGhostObject_setUserIndex_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setUserIndex'] = btPairCachingGhostObject.prototype.setUserIndex;

  btPairCachingGhostObject.prototype.getUserPointer = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPairCachingGhostObject_getUserPointer_0(self);
    return WrapperObject.getCache(VoidPtr)[rv];
  };
  btPairCachingGhostObject.prototype['getUserPointer'] = btPairCachingGhostObject.prototype.getUserPointer;

  btPairCachingGhostObject.prototype.setUserPointer = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    _emscripten_bind_btPairCachingGhostObject_setUserPointer_1(self, arg0_);
  };
  btPairCachingGhostObject.prototype['setUserPointer'] = btPairCachingGhostObject.prototype.setUserPointer;

  btPairCachingGhostObject.prototype.getBroadphaseHandle = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btPairCachingGhostObject_getBroadphaseHandle_0(self);
    return WrapperObject.getCache(btBroadphaseProxy)[rv];
  };
  btPairCachingGhostObject.prototype['getBroadphaseHandle'] = btPairCachingGhostObject.prototype.getBroadphaseHandle;

  btPairCachingGhostObject.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btPairCachingGhostObject___destroy___0(self);
  };

  function btGhostPairCallback() {
    this.ptr = _emscripten_bind_btGhostPairCallback_btGhostPairCallback_0();
    WrapperObject.call(this);
  }
  btGhostPairCallback.prototype = Object.create(WrapperObject.prototype);
  btGhostPairCallback.prototype.constructor = btGhostPairCallback;
  btGhostPairCallback.prototype.__class__ = btGhostPairCallback;
  btGhostPairCallback.__cache__ = {};
  Module['btGhostPairCallback'] = btGhostPairCallback;

  btGhostPairCallback.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btGhostPairCallback___destroy___0(self);
  };

  function btManifoldPoint() { throw "cannot construct a btManifoldPoint, no constructor in IDL" }
  btManifoldPoint.prototype = Object.create(WrapperObject.prototype);
  btManifoldPoint.prototype.constructor = btManifoldPoint;
  btManifoldPoint.prototype.__class__ = btManifoldPoint;
  btManifoldPoint.__cache__ = {};
  Module['btManifoldPoint'] = btManifoldPoint;

  btManifoldPoint.prototype.getDistance = function() {
    var self = this.ptr;
    return _emscripten_bind_btManifoldPoint_getDistance_0(self);
  };
  btManifoldPoint.prototype['getDistance'] = btManifoldPoint.prototype.getDistance;

  btManifoldPoint.prototype.getLifeTime = function() {
    var self = this.ptr;
    return _emscripten_bind_btManifoldPoint_getLifeTime_0(self);
  };
  btManifoldPoint.prototype['getLifeTime'] = btManifoldPoint.prototype.getLifeTime;

  btManifoldPoint.prototype.getPositionWorldOnA = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btManifoldPoint_getPositionWorldOnA_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btManifoldPoint.prototype['getPositionWorldOnA'] = btManifoldPoint.prototype.getPositionWorldOnA;

  btManifoldPoint.prototype.getPositionWorldOnB = function() {
    var self = this.ptr;
    var rv = _emscripten_bind_btManifoldPoint_getPositionWorldOnB_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btManifoldPoint.prototype['getPositionWorldOnB'] = btManifoldPoint.prototype.getPositionWorldOnB;

  btManifoldPoint.prototype.getAppliedImpulse = function() {
    var self = this.ptr;
    return _emscripten_bind_btManifoldPoint_getAppliedImpulse_0(self);
  };
  btManifoldPoint.prototype['getAppliedImpulse'] = btManifoldPoint.prototype.getAppliedImpulse;

  btManifoldPoint.prototype.get_M_localPointA = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btManifoldPoint_get_M_localPointA_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btManifoldPoint.prototype.set_M_localPointA = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btManifoldPoint_set_M_localPointA_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_localPointA'] = btManifoldPoint.prototype.get_M_localPointA;
  btManifoldPoint.prototype['set_M_localPointA'] = btManifoldPoint.prototype.set_M_localPointA;
  btManifoldPoint.prototype.get_M_localPointB = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btManifoldPoint_get_M_localPointB_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btManifoldPoint.prototype.set_M_localPointB = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btManifoldPoint_set_M_localPointB_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_localPointB'] = btManifoldPoint.prototype.get_M_localPointB;
  btManifoldPoint.prototype['set_M_localPointB'] = btManifoldPoint.prototype.set_M_localPointB;
  btManifoldPoint.prototype.get_M_positionWorldOnB = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btManifoldPoint_get_M_positionWorldOnB_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btManifoldPoint.prototype.set_M_positionWorldOnB = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btManifoldPoint_set_M_positionWorldOnB_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_positionWorldOnB'] = btManifoldPoint.prototype.get_M_positionWorldOnB;
  btManifoldPoint.prototype['set_M_positionWorldOnB'] = btManifoldPoint.prototype.set_M_positionWorldOnB;
  btManifoldPoint.prototype.get_M_normalWorldOnB = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btManifoldPoint_get_M_normalWorldOnB_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  btManifoldPoint.prototype.set_M_normalWorldOnB = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btManifoldPoint_set_M_normalWorldOnB_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_normalWorldOnB'] = btManifoldPoint.prototype.get_M_normalWorldOnB;
  btManifoldPoint.prototype['set_M_normalWorldOnB'] = btManifoldPoint.prototype.set_M_normalWorldOnB;
  btManifoldPoint.prototype.get_M_distance1 = function() {
    var self = this.ptr;
    return __emscripten_bind_btManifoldPoint_get_M_distance1_0(self);
  };
  btManifoldPoint.prototype.set_M_distance1 = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btManifoldPoint_set_M_distance1_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_distance1'] = btManifoldPoint.prototype.get_M_distance1;
  btManifoldPoint.prototype['set_M_distance1'] = btManifoldPoint.prototype.set_M_distance1;
  btManifoldPoint.prototype.get_M_combinedFriction = function() {
    var self = this.ptr;
    return __emscripten_bind_btManifoldPoint_get_M_combinedFriction_0(self);
  };
  btManifoldPoint.prototype.set_M_combinedFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btManifoldPoint_set_M_combinedFriction_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_combinedFriction'] = btManifoldPoint.prototype.get_M_combinedFriction;
  btManifoldPoint.prototype['set_M_combinedFriction'] = btManifoldPoint.prototype.set_M_combinedFriction;
  btManifoldPoint.prototype.get_M_combinedRollingFriction = function() {
    var self = this.ptr;
    return __emscripten_bind_btManifoldPoint_get_M_combinedRollingFriction_0(self);
  };
  btManifoldPoint.prototype.set_M_combinedRollingFriction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btManifoldPoint_set_M_combinedRollingFriction_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_combinedRollingFriction'] = btManifoldPoint.prototype.get_M_combinedRollingFriction;
  btManifoldPoint.prototype['set_M_combinedRollingFriction'] = btManifoldPoint.prototype.set_M_combinedRollingFriction;
  btManifoldPoint.prototype.get_M_combinedRestitution = function() {
    var self = this.ptr;
    return __emscripten_bind_btManifoldPoint_get_M_combinedRestitution_0(self);
  };
  btManifoldPoint.prototype.set_M_combinedRestitution = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_btManifoldPoint_set_M_combinedRestitution_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_combinedRestitution'] = btManifoldPoint.prototype.get_M_combinedRestitution;
  btManifoldPoint.prototype['set_M_combinedRestitution'] = btManifoldPoint.prototype.set_M_combinedRestitution;
  btManifoldPoint.prototype.get_M_userPersistentData = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_btManifoldPoint_get_M_userPersistentData_0(self);
    return WrapperObject.getCache(VoidPtr)[rv];
  };
  btManifoldPoint.prototype.set_M_userPersistentData = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_btManifoldPoint_set_M_userPersistentData_1(self, arg0_);
  };
  btManifoldPoint.prototype['get_M_userPersistentData'] = btManifoldPoint.prototype.get_M_userPersistentData;
  btManifoldPoint.prototype['set_M_userPersistentData'] = btManifoldPoint.prototype.set_M_userPersistentData;
  btManifoldPoint.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_btManifoldPoint___destroy___0(self);
  };

  function ConcreteContactResultCallback() {
    this.ptr = _emscripten_bind_ConcreteContactResultCallback_ConcreteContactResultCallback_0();
    WrapperObject.call(this);
  }
  ConcreteContactResultCallback.prototype = Object.create(WrapperObject.prototype);
  ConcreteContactResultCallback.prototype.constructor = ConcreteContactResultCallback;
  ConcreteContactResultCallback.prototype.__class__ = ConcreteContactResultCallback;
  ConcreteContactResultCallback.__cache__ = {};
  Module['ConcreteContactResultCallback'] = ConcreteContactResultCallback;

  ConcreteContactResultCallback.prototype.addSingleResult = function(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    var arg1_ = arg1.ptr;
    var arg2_ = arg2.ptr;
    var arg3_ = arg3;
    var arg4_ = arg4;
    var arg5_ = arg5.ptr;
    var arg6_ = arg6.ptr;
    return _emscripten_bind_ConcreteContactResultCallback_addSingleResult_7(self, arg0_, arg1_, arg2_, arg3_, arg4_, arg5_, arg6_);
  };
  ConcreteContactResultCallback.prototype['addSingleResult'] = ConcreteContactResultCallback.prototype.addSingleResult;

  ConcreteContactResultCallback.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_ConcreteContactResultCallback___destroy___0(self);
  };

  function LocalShapeInfo() { throw "cannot construct a LocalShapeInfo, no constructor in IDL" }
  LocalShapeInfo.prototype = Object.create(WrapperObject.prototype);
  LocalShapeInfo.prototype.constructor = LocalShapeInfo;
  LocalShapeInfo.prototype.__class__ = LocalShapeInfo;
  LocalShapeInfo.__cache__ = {};
  Module['LocalShapeInfo'] = LocalShapeInfo;

  LocalShapeInfo.prototype.get_M_shapePart = function() {
    var self = this.ptr;
    return __emscripten_bind_LocalShapeInfo_get_M_shapePart_0(self);
  };
  LocalShapeInfo.prototype.set_M_shapePart = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_LocalShapeInfo_set_M_shapePart_1(self, arg0_);
  };
  LocalShapeInfo.prototype['get_M_shapePart'] = LocalShapeInfo.prototype.get_M_shapePart;
  LocalShapeInfo.prototype['set_M_shapePart'] = LocalShapeInfo.prototype.set_M_shapePart;
  LocalShapeInfo.prototype.get_M_triangleIndex = function() {
    var self = this.ptr;
    return __emscripten_bind_LocalShapeInfo_get_M_triangleIndex_0(self);
  };
  LocalShapeInfo.prototype.set_M_triangleIndex = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_LocalShapeInfo_set_M_triangleIndex_1(self, arg0_);
  };
  LocalShapeInfo.prototype['get_M_triangleIndex'] = LocalShapeInfo.prototype.get_M_triangleIndex;
  LocalShapeInfo.prototype['set_M_triangleIndex'] = LocalShapeInfo.prototype.set_M_triangleIndex;
  LocalShapeInfo.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_LocalShapeInfo___destroy___0(self);
  };

  function LocalConvexResult(collisionObject, localShapeInfo, hitNormalLocal, hitPointLocal, hitFraction) {
    this.ptr = _emscripten_bind_LocalConvexResult_LocalConvexResult_5(collisionObject.ptr, localShapeInfo.ptr, hitNormalLocal.ptr, hitPointLocal.ptr, hitFraction);
    WrapperObject.call(this);
  }
  LocalConvexResult.prototype = Object.create(WrapperObject.prototype);
  LocalConvexResult.prototype.constructor = LocalConvexResult;
  LocalConvexResult.prototype.__class__ = LocalConvexResult;
  LocalConvexResult.__cache__ = {};
  Module['LocalConvexResult'] = LocalConvexResult;

  LocalConvexResult.prototype.get_M_hitCollisionObject = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_LocalConvexResult_get_M_hitCollisionObject_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  LocalConvexResult.prototype.set_M_hitCollisionObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_LocalConvexResult_set_M_hitCollisionObject_1(self, arg0_);
  };
  LocalConvexResult.prototype['get_M_hitCollisionObject'] = LocalConvexResult.prototype.get_M_hitCollisionObject;
  LocalConvexResult.prototype['set_M_hitCollisionObject'] = LocalConvexResult.prototype.set_M_hitCollisionObject;
  LocalConvexResult.prototype.get_M_localShapeInfo = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_LocalConvexResult_get_M_localShapeInfo_0(self);
    return WrapperObject.getCache(LocalShapeInfo)[rv];
  };
  LocalConvexResult.prototype.set_M_localShapeInfo = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_LocalConvexResult_set_M_localShapeInfo_1(self, arg0_);
  };
  LocalConvexResult.prototype['get_M_localShapeInfo'] = LocalConvexResult.prototype.get_M_localShapeInfo;
  LocalConvexResult.prototype['set_M_localShapeInfo'] = LocalConvexResult.prototype.set_M_localShapeInfo;
  LocalConvexResult.prototype.get_M_hitNormalLocal = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_LocalConvexResult_get_M_hitNormalLocal_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  LocalConvexResult.prototype.set_M_hitNormalLocal = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_LocalConvexResult_set_M_hitNormalLocal_1(self, arg0_);
  };
  LocalConvexResult.prototype['get_M_hitNormalLocal'] = LocalConvexResult.prototype.get_M_hitNormalLocal;
  LocalConvexResult.prototype['set_M_hitNormalLocal'] = LocalConvexResult.prototype.set_M_hitNormalLocal;
  LocalConvexResult.prototype.get_M_hitPointLocal = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_LocalConvexResult_get_M_hitPointLocal_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  LocalConvexResult.prototype.set_M_hitPointLocal = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_LocalConvexResult_set_M_hitPointLocal_1(self, arg0_);
  };
  LocalConvexResult.prototype['get_M_hitPointLocal'] = LocalConvexResult.prototype.get_M_hitPointLocal;
  LocalConvexResult.prototype['set_M_hitPointLocal'] = LocalConvexResult.prototype.set_M_hitPointLocal;
  LocalConvexResult.prototype.get_M_hitFraction = function() {
    var self = this.ptr;
    return __emscripten_bind_LocalConvexResult_get_M_hitFraction_0(self);
  };
  LocalConvexResult.prototype.set_M_hitFraction = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0;
    __emscripten_bind_LocalConvexResult_set_M_hitFraction_1(self, arg0_);
  };
  LocalConvexResult.prototype['get_M_hitFraction'] = LocalConvexResult.prototype.get_M_hitFraction;
  LocalConvexResult.prototype['set_M_hitFraction'] = LocalConvexResult.prototype.set_M_hitFraction;
  LocalConvexResult.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_LocalConvexResult___destroy___0(self);
  };

  function ConvexResultCallback() { throw "cannot construct a ConvexResultCallback, no constructor in IDL" }
  ConvexResultCallback.prototype = Object.create(WrapperObject.prototype);
  ConvexResultCallback.prototype.constructor = ConvexResultCallback;
  ConvexResultCallback.prototype.__class__ = ConvexResultCallback;
  ConvexResultCallback.__cache__ = {};
  Module['ConvexResultCallback'] = ConvexResultCallback;

  ConvexResultCallback.prototype.hasHit = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_ConvexResultCallback_hasHit_0(self));
  };
  ConvexResultCallback.prototype['hasHit'] = ConvexResultCallback.prototype.hasHit;

  ConvexResultCallback.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_ConvexResultCallback___destroy___0(self);
  };

  function ClosestConvexResultCallback(convexFromTrans, convexToTrans) {
    this.ptr = _emscripten_bind_ClosestConvexResultCallback_ClosestConvexResultCallback_2(convexFromTrans.ptr, convexToTrans.ptr);
    WrapperObject.call(this);
  }
  ClosestConvexResultCallback.prototype = Object.create(ConvexResultCallback.prototype);
  ClosestConvexResultCallback.prototype.constructor = ClosestConvexResultCallback;
  ClosestConvexResultCallback.prototype.__class__ = ClosestConvexResultCallback;
  ClosestConvexResultCallback.__cache__ = {};
  Module['ClosestConvexResultCallback'] = ClosestConvexResultCallback;

  ClosestConvexResultCallback.prototype.hasHit = function() {
    var self = this.ptr;
    return !!(_emscripten_bind_ClosestConvexResultCallback_hasHit_0(self));
  };
  ClosestConvexResultCallback.prototype['hasHit'] = ClosestConvexResultCallback.prototype.hasHit;

  ClosestConvexResultCallback.prototype.get_M_convexFromTrans = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestConvexResultCallback_get_M_convexFromTrans_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestConvexResultCallback.prototype.set_M_convexFromTrans = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestConvexResultCallback_set_M_convexFromTrans_1(self, arg0_);
  };
  ClosestConvexResultCallback.prototype['get_M_convexFromTrans'] = ClosestConvexResultCallback.prototype.get_M_convexFromTrans;
  ClosestConvexResultCallback.prototype['set_M_convexFromTrans'] = ClosestConvexResultCallback.prototype.set_M_convexFromTrans;
  ClosestConvexResultCallback.prototype.get_M_convexToTrans = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestConvexResultCallback_get_M_convexToTrans_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestConvexResultCallback.prototype.set_M_convexToTrans = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestConvexResultCallback_set_M_convexToTrans_1(self, arg0_);
  };
  ClosestConvexResultCallback.prototype['get_M_convexToTrans'] = ClosestConvexResultCallback.prototype.get_M_convexToTrans;
  ClosestConvexResultCallback.prototype['set_M_convexToTrans'] = ClosestConvexResultCallback.prototype.set_M_convexToTrans;
  ClosestConvexResultCallback.prototype.get_M_hitNormalWorld = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestConvexResultCallback_get_M_hitNormalWorld_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestConvexResultCallback.prototype.set_M_hitNormalWorld = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestConvexResultCallback_set_M_hitNormalWorld_1(self, arg0_);
  };
  ClosestConvexResultCallback.prototype['get_M_hitNormalWorld'] = ClosestConvexResultCallback.prototype.get_M_hitNormalWorld;
  ClosestConvexResultCallback.prototype['set_M_hitNormalWorld'] = ClosestConvexResultCallback.prototype.set_M_hitNormalWorld;
  ClosestConvexResultCallback.prototype.get_M_hitPointWorld = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestConvexResultCallback_get_M_hitPointWorld_0(self);
    return WrapperObject.getCache(btVector3)[rv];
  };
  ClosestConvexResultCallback.prototype.set_M_hitPointWorld = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestConvexResultCallback_set_M_hitPointWorld_1(self, arg0_);
  };
  ClosestConvexResultCallback.prototype['get_M_hitPointWorld'] = ClosestConvexResultCallback.prototype.get_M_hitPointWorld;
  ClosestConvexResultCallback.prototype['set_M_hitPointWorld'] = ClosestConvexResultCallback.prototype.set_M_hitPointWorld;
  ClosestConvexResultCallback.prototype.get_M_hitCollisionObject = function() {
    var self = this.ptr;
    var rv = __emscripten_bind_ClosestConvexResultCallback_get_M_hitCollisionObject_0(self);
    return WrapperObject.getCache(btCollisionObject)[rv];
  };
  ClosestConvexResultCallback.prototype.set_M_hitCollisionObject = function(arg0) {
    var self = this.ptr;
    var arg0_ = arg0.ptr;
    __emscripten_bind_ClosestConvexResultCallback_set_M_hitCollisionObject_1(self, arg0_);
  };
  ClosestConvexResultCallback.prototype['get_M_hitCollisionObject'] = ClosestConvexResultCallback.prototype.get_M_hitCollisionObject;
  ClosestConvexResultCallback.prototype['set_M_hitCollisionObject'] = ClosestConvexResultCallback.prototype.set_M_hitCollisionObject;
  ClosestConvexResultCallback.prototype.__destroy__ = function() {
    var self = this.ptr;
    _emscripten_bind_ClosestConvexResultCallback___destroy___0(self);
  };

  (function() {
    function setupEnums() {
      Module['PHY_ScalarType'] = {
        'PHY_FLOAT': 0,
        'PHY_DOUBLE': 1,
        'PHY_INTEGER': 2,
        'PHY_SHORT': 3,
        'PHY_FIXEDPOINT88': 4,
        'PHY_UCHAR': 5
      };
      Module['PHY_ConstraintType'] = {
        'POINT2POINT_CONSTRAINT_TYPE': 3,
        'HINGE_CONSTRAINT_TYPE': 4,
        'CONETWIST_CONSTRAINT_TYPE': 5,
        'D6_CONSTRAINT_TYPE': 6,
        'SLIDER_CONSTRAINT_TYPE': 7,
        'CONTACT_CONSTRAINT_TYPE': 8,
        'D6_SPRING_CONSTRAINT_TYPE': 9,
        'GEAR_CONSTRAINT_TYPE': 10,
        'FIXED_CONSTRAINT_TYPE': 11,
        'MAX_CONSTRAINT_TYPE': 12
      };
    }
    if (Module['calledRun']) {
      setupEnums();
    } else {
      addOnPostRun(setupEnums);
    }
  })();
  return global.Ammo;
};

if (typeof exports === 'object' && typeof module === 'object')
  module.exports = Ammo;
else if (typeof define === 'function' && define['amd'])
  define([], function() { return Ammo; });
else if (typeof exports === 'object')
  exports["Ammo"] = Ammo;
