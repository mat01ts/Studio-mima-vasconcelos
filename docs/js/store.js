/* =====================================================================
   Camada de dados
   - Modo LOCAL: tudo fica no aparelho (IndexedDB). Sem login, sem internet.
   - Modo NUVEM: Supabase (config.js preenchido). Login, sincroniza entre
     aparelhos, tempo real, funciona sem internet (cache + fila de envio).
   Todos os registros têm o formato { id, ...campos } e pertencem a um "tipo".
   ===================================================================== */
(function () {
  'use strict';
  var cfg = window.MIMA_CONFIG || {};
  var CLOUD = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  var KINDS = ['settings', 'pro', 'service', 'package', 'clientpkg', 'client', 'appt', 'comanda', 'charge', 'product', 'stockmove', 'expense', 'payout', 'template', 'request'];
  var data = {}, idx = {}, listeners = [];
  function reset() { KINDS.forEach(function (k) { data[k] = []; idx[k] = new Map(); }); }
  reset();

  function uid() {
    var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a);
    return Date.now().toString(36) + Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
  }
  function nowIso() { return new Date().toISOString(); }
  function emit(kind) { listeners.forEach(function (f) { try { f(kind); } catch (e) { console.error(e); } }); }

  function memPut(kind, obj) {
    var cur = idx[kind].get(obj.id);
    if (cur) { var i = data[kind].indexOf(cur); if (i >= 0) data[kind][i] = obj; else data[kind].push(obj); }
    else data[kind].push(obj);
    idx[kind].set(obj.id, obj);
  }
  function memDel(kind, id) {
    var cur = idx[kind].get(id); if (!cur) return;
    idx[kind].delete(id); var i = data[kind].indexOf(cur); if (i >= 0) data[kind].splice(i, 1);
  }

  /* ---------------- IndexedDB (com reserva em localStorage) ---------------- */
  function makeIdb(name) {
    var dbp = null, fallbackKey = name + '-fb';
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        if (!window.indexedDB) return rej(new Error('sem idb'));
        var r = indexedDB.open(name, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('r', { keyPath: 'k' }); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
      return dbp;
    }
    function fbLoad() { try { return JSON.parse(localStorage.getItem(fallbackKey) || '{}'); } catch (e) { return {}; } }
    function fbSave(o) { try { localStorage.setItem(fallbackKey, JSON.stringify(o)); } catch (e) { console.warn('armazenamento cheio'); } }
    function tx(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction('r', mode), st = t.objectStore('r'), out = fn(st);
          t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
          t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error); };
        });
      });
    }
    return {
      all: function () {
        return tx('readonly', function (st) { return st.getAll(); }).catch(function () {
          var o = fbLoad(); return Object.keys(o).map(function (k) { return o[k]; });
        });
      },
      put: function (recs) {
        return tx('readwrite', function (st) { recs.forEach(function (r) { st.put(r); }); }).catch(function () {
          var o = fbLoad(); recs.forEach(function (r) { o[r.k] = r; }); fbSave(o);
        });
      },
      del: function (keys) {
        return tx('readwrite', function (st) { keys.forEach(function (k) { st.delete(k); }); }).catch(function () {
          var o = fbLoad(); keys.forEach(function (k) { delete o[k]; }); fbSave(o);
        });
      },
      clear: function () {
        return tx('readwrite', function (st) { st.clear(); }).catch(function () { fbSave({}); });
      }
    };
  }
  function rec(kind, obj) { return { k: kind + ':' + obj.id, kind: kind, id: obj.id, data: obj }; }

  /* ---------------- persistência ---------------- */
  var cache = makeIdb(CLOUD ? 'mima-cache' : 'mima-local');
  var sb = null, me = null, chan = null;
  var OUTKEY = 'mima-outbox', outbox = [];
  try { outbox = JSON.parse(localStorage.getItem(OUTKEY) || '[]'); } catch (e) { outbox = []; }
  var syncState = { online: navigator.onLine, flushing: false, lastErr: '' };
  function saveOutbox() { try { localStorage.setItem(OUTKEY, JSON.stringify(outbox)); } catch (e) {} }

  function persist(ops) {
    // ops: [{op:'put'|'del', kind, id, data}]
    var puts = ops.filter(function (o) { return o.op === 'put'; }).map(function (o) { return rec(o.kind, o.data); });
    var dels = ops.filter(function (o) { return o.op === 'del'; }).map(function (o) { return o.kind + ':' + o.id; });
    var p = Promise.all([puts.length ? cache.put(puts) : null, dels.length ? cache.del(dels) : null]);
    if (CLOUD) {
      ops.forEach(function (o) {
        // compacta: só a última operação de cada registro importa
        outbox = outbox.filter(function (x) { return !(x.kind === o.kind && x.id === o.id); });
        outbox.push({ op: o.op, kind: o.kind, id: o.id, data: o.op === 'put' ? o.data : null });
      });
      saveOutbox(); flush();
    }
    return p;
  }

  function flush() {
    if (!CLOUD || !sb || !me || syncState.flushing || !outbox.length) return Promise.resolve();
    syncState.flushing = true;
    var batch = outbox.slice(0, 200);
    var puts = batch.filter(function (o) { return o.op === 'put'; }).map(function (o) { return { kind: o.kind, id: o.id, data: o.data }; });
    var dels = batch.filter(function (o) { return o.op === 'del'; });
    var chain = Promise.resolve();
    if (puts.length) chain = chain.then(function () { return sb.from('records').upsert(puts, { onConflict: 'kind,id' }).then(chk); });
    dels.forEach(function (d) { chain = chain.then(function () { return sb.from('records').delete().eq('kind', d.kind).eq('id', d.id).then(chk); }); });
    return chain.then(function () {
      outbox = outbox.filter(function (x) { return batch.indexOf(x) < 0; }); saveOutbox();
      syncState.flushing = false; syncState.lastErr = ''; syncState.online = true; emit('_sync');
      if (outbox.length) return flush();
    }, function (e) {
      syncState.flushing = false; syncState.lastErr = String(e && e.message || e);
      if (/permission|policy|42501|row-level/i.test(syncState.lastErr)) {
        // sem permissão: descarta para não travar a fila
        outbox = outbox.filter(function (x) { return batch.indexOf(x) < 0; }); saveOutbox();
        emit('_denied');
      }
      emit('_sync');
    });
  }
  function chk(r) { if (r.error) throw new Error(r.error.message || r.error.code); return r.data; }

  function loadInto(rows) {
    reset();
    rows.forEach(function (r) { if (idx[r.kind] && r.data && r.data.id) memPut(r.kind, r.data); });
  }

  function fetchRemote() {
    var all = [], size = 1000;
    function page(from) {
      return sb.from('records').select('kind,id,data').order('kind').order('id').range(from, from + size - 1).then(chk).then(function (rows) {
        all = all.concat(rows);
        if (rows.length === size) return page(from + size);
      });
    }
    return page(0).then(function () {
      // aplica por cima as alterações ainda não enviadas
      var map = {}; all.forEach(function (r) { map[r.kind + ':' + r.id] = r; });
      outbox.forEach(function (o) { var k = o.kind + ':' + o.id; if (o.op === 'put') map[k] = { kind: o.kind, id: o.id, data: o.data }; else delete map[k]; });
      var list = Object.keys(map).map(function (k) { return map[k]; });
      loadInto(list);
      return cache.clear().then(function () { return cache.put(list.map(function (r) { return rec(r.kind, r.data); })); });
    });
  }

  function subscribe() {
    if (chan) sb.removeChannel(chan);
    chan = sb.channel('records-live').on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, function (p) {
      var pending = function (kind, id) { return outbox.some(function (o) { return o.kind === kind && o.id === id; }); };
      if (p.eventType === 'DELETE') {
        var o = p.old || {}; if (!o.kind || pending(o.kind, o.id)) return;
        memDel(o.kind, o.id); cache.del([o.kind + ':' + o.id]); emit(o.kind);
      } else {
        var n = p.new || {}; if (!n.kind || !idx[n.kind] || pending(n.kind, n.id)) return;
        memPut(n.kind, n.data); cache.put([rec(n.kind, n.data)]); emit(n.kind);
      }
    }).subscribe();
  }

  function loadSupabase() {
    if (window.supabase) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'js/vendor/supabase.js'; s.onload = res; s.onerror = function () { rej(new Error('Não consegui carregar a biblioteca de sincronização.')); };
      document.head.appendChild(s);
    });
  }
  function client() {
    if (!sb) sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    return sb;
  }
  function loadMe() {
    return sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session; if (!s) { me = null; return null; }
      var cached = null; try { cached = JSON.parse(localStorage.getItem('mima-me') || 'null'); } catch (e) {}
      return sb.from('staff').select('email,pro_id,role,name').limit(1).then(function (q) {
        var row = q.data && q.data[0];
        me = row ? { email: s.user.email, proId: row.pro_id, role: row.role || 'profissional', name: row.name || '' } : (q.error && cached && cached.email === s.user.email ? cached : { email: s.user.email, proId: null, role: 'none', name: '' });
        try { localStorage.setItem('mima-me', JSON.stringify(me)); } catch (e) {}
        return me;
      });
    });
  }

  // Primeiro acesso na nuvem: se o banco está vazio e este aparelho tem dados do
  // modo local, a administradora leva tudo para a nuvem automaticamente.
  function migrateLocal() {
    if (!me || me.role !== 'admin' || data.settings.length) return;
    return makeIdb('mima-local').all().then(function (rows) {
      rows = (rows || []).filter(function (r) { return idx[r.kind] && r.data && r.data.id; });
      if (!rows.length) return;
      var ops = rows.map(function (r) { return { op: 'put', kind: r.kind, id: r.data.id, data: r.data }; });
      ops.forEach(function (o) { memPut(o.kind, o.data); });
      DB.migrated = ops.length;
      return persist(ops);
    }).catch(function () {});
  }
  function rpc(name, args) {
    return loadSupabase().then(function () { return client().rpc(name, args || {}); }).then(function (r) {
      if (r.error) throw new Error(r.error.message || 'Erro no servidor');
      return r.data;
    });
  }

  /* ---------------- API pública ---------------- */
  var DB = {
    cloud: CLOUD,
    kinds: KINDS,
    uid: uid,
    sync: syncState,
    pending: function () { return outbox.length; },
    me: function () { return me; },
    isAdmin: function () { return !CLOUD || (me && me.role === 'admin'); },

    init: function () {
      if (!CLOUD) return cache.all().then(function (rows) { loadInto(rows); return { ok: true }; });
      return loadSupabase().then(function () {
        client();
        sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') { me = null; emit('_auth'); } });
        return loadMe();
      }).then(function (u) {
        if (!u) return { login: true };
        return cache.all().then(function (rows) {
          loadInto(rows);
          var fresh = fetchRemote().then(migrateLocal).then(function () { subscribe(); flush(); emit('*'); }, function () { syncState.online = false; emit('_sync'); });
          return { ok: true, fresh: rows.length ? null : fresh };
        });
      }, function (e) {
        // sem internet na abertura: usa o cache se já houve login
        var cached = null; try { cached = JSON.parse(localStorage.getItem('mima-me') || 'null'); } catch (x) {}
        if (!cached) throw e;
        me = cached; syncState.online = false;
        return cache.all().then(function (rows) { loadInto(rows); return { ok: true, offline: true }; });
      });
    },
    refresh: function () { if (!CLOUD || !sb || !me) return Promise.resolve(); return fetchRemote().then(function () { emit('*'); }); },

    list: function (kind) { return data[kind] || []; },
    get: function (kind, id) { return id == null ? null : (idx[kind] && idx[kind].get(id)) || null; },
    save: function (kind, obj) {
      if (!idx[kind]) throw new Error('tipo desconhecido ' + kind);
      var o = Object.assign({}, obj);
      if (!o.id) { o.id = uid(); o.createdAt = o.createdAt || nowIso(); }
      o.updatedAt = nowIso();
      memPut(kind, o); persist([{ op: 'put', kind: kind, id: o.id, data: o }]); emit(kind);
      return o;
    },
    saveMany: function (kind, arr) {
      var ops = arr.map(function (obj) {
        var o = Object.assign({}, obj); if (!o.id) { o.id = uid(); o.createdAt = o.createdAt || nowIso(); } o.updatedAt = nowIso();
        memPut(kind, o); return { op: 'put', kind: kind, id: o.id, data: o };
      });
      persist(ops); emit(kind); return ops.map(function (x) { return x.data; });
    },
    remove: function (kind, id) { memDel(kind, id); persist([{ op: 'del', kind: kind, id: id }]); emit(kind); },
    removeWhere: function (kind, fn) {
      var ids = data[kind].filter(fn).map(function (o) { return o.id; });
      ids.forEach(function (id) { memDel(kind, id); });
      if (ids.length) { persist(ids.map(function (id) { return { op: 'del', kind: kind, id: id }; })); emit(kind); }
      return ids.length;
    },
    on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },
    flush: flush,

    exportAll: function () {
      var out = { app: 'mima-vasconcelos', version: 1, exportedAt: nowIso(), data: {} };
      KINDS.forEach(function (k) { out.data[k] = data[k]; });
      out.data.settings = data.settings.map(function (x) { var o = Object.assign({}, x); delete o.pin; delete o.pinSalt; return o; });
      return out;
    },
    importAll: function (json, mode) {
      if (!json || json.app !== 'mima-vasconcelos' || !json.data) throw new Error('Arquivo de backup inválido.');
      var ops = [], arr = function (k) { return Array.isArray(json.data[k]) ? json.data[k] : []; };
      if (mode === 'replace') KINDS.forEach(function (k) { data[k].forEach(function (o) { if (!arr(k).some(function (n) { return n && n.id === o.id; })) ops.push({ op: 'del', kind: k, id: o.id }); }); });
      KINDS.forEach(function (k) { arr(k).forEach(function (o) {
        if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !o.id) return;
        if (k === 'settings' && idx.settings.get(o.id)) { var cur = idx.settings.get(o.id); o = Object.assign({}, o, { pin: cur.pin || '', pinSalt: cur.pinSalt || '' }); }
        ops.push({ op: 'put', kind: k, id: o.id, data: o });
      }); });
      ops.forEach(function (o) { if (o.op === 'put') memPut(o.kind, o.data); else memDel(o.kind, o.id); });
      return persist(ops).then(function () { emit('*'); return ops.length; });
    },
    wipeLocal: function () { reset(); outbox = []; saveOutbox(); return cache.clear().then(function () { emit('*'); }); },

    /* ---- autenticação (modo nuvem) ---- */
    login: function (email, pw) {
      return sb.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password: pw }).then(function (r) {
        if (r.error) throw new Error(/confirm/i.test(r.error.message) ? 'E-mail ainda não confirmado.' : 'E-mail ou senha incorretos.');
        return loadMe();
      });
    },
    logout: function () {
      var p = sb ? sb.auth.signOut() : Promise.resolve();
      return p.then(function () { me = null; try { localStorage.removeItem('mima-me'); } catch (e) {} if (chan) sb.removeChannel(chan); return cache.clear(); }).then(function () { reset(); });
    },
    resetPassword: function (email) {
      return sb.auth.resetPasswordForEmail(String(email).trim(), { redirectTo: location.origin + location.pathname }).then(function (r) { if (r.error) throw new Error('Não consegui enviar o e-mail agora. Tente em 1 minuto.'); });
    },
    changePassword: function (pw) {
      return sb.auth.updateUser({ password: pw }).then(function (r) { if (r.error) throw new Error(/weak|short|least/i.test(r.error.message) ? 'Senha fraca: use pelo menos 8 caracteres.' : /different|same/i.test(r.error.message) ? 'Use uma senha diferente da atual.' : 'Não consegui trocar a senha.'); });
    },
    recoveryMode: /type=recovery/.test(location.hash),
    signUp: function (email, pw) {
      return sb.auth.signUp({ email: String(email).trim().toLowerCase(), password: pw, options: { emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
        if (r.error) {
          var m = r.error.message || '';
          throw new Error(/registered|exists/i.test(m) ? 'Este e-mail já tem conta. Use “Entrar”.' : /password|weak|short|least/i.test(m) ? 'Senha fraca: use pelo menos 8 caracteres.' : /rate|limit|seconds/i.test(m) ? 'Muitas tentativas. Espere 1 minuto e tente de novo.' : 'Não consegui criar a conta agora.');
        }
        if (r.data && r.data.user && r.data.user.identities && !r.data.user.identities.length) throw new Error('Este e-mail já tem conta. Use “Entrar”.');
        return !!(r.data && r.data.session);
      });
    },
    // sem a função no banco = schema.sql ainda não foi rodado; outros erros (internet) não bloqueiam
    setupStatus: function () { return rpc('mima_setup_status').catch(function (e) { return { ready: !/could not find|PGRST202|does not exist|schema cache/i.test(e.message), hasAdmin: true }; }); },
    claimAdmin: function (name) { return rpc('mima_claim_admin', { p_name: name || '' }).then(function (ok) { return ok ? loadMe() : null; }); },
    staffList: function () { return rpc('mima_staff_list').then(function (l) { return l || []; }); },
    staffSet: function (email, proId, role, name) { return rpc('mima_staff_set', { p_email: email, p_pro_id: proId, p_role: role, p_name: name || '' }); },
    staffRemove: function (email) { return rpc('mima_staff_remove', { p_email: email }); },

    /* ---- página pública (sem login) ---- */
    publicLoad: function () {
      if (!CLOUD) return cache.all().then(function (rows) { loadInto(rows); return null; });
      return loadSupabase().then(function () { return client().rpc('public_agenda'); }).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; });
    },
    publicRequest: function (payload) {
      return client().rpc('public_request', { p: payload }).then(function (r) {
        if (r.error) { var e = new Error(r.error.message); e.code = /limite/i.test(r.error.message) ? 'limit' : 'fail'; throw e; }
        return r.data;
      });
    },
    publicMy: function (tokens) {
      return loadSupabase().then(function () { return client().rpc('public_my', { tokens: tokens }); }).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data || []; });
    },
    publicCancel: function (token) {
      return client().rpc('public_cancel', { token: token }).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; });
    }
  };

  window.addEventListener('online', function () { syncState.online = true; flush(); emit('_sync'); });
  window.addEventListener('offline', function () { syncState.online = false; emit('_sync'); });
  setInterval(function () { if (outbox.length && navigator.onLine) flush(); }, 20000);
  // reserva do tempo real: ao voltar para o app (ou a cada 2 min aberto), busca as novidades
  var lastPull = Date.now();
  function pull() {
    if (!CLOUD || !sb || !me || document.hidden || !navigator.onLine || outbox.length || Date.now() - lastPull < 60000) return;
    lastPull = Date.now(); fetchRemote().then(function () { emit('*'); }, function () {});
  }
  document.addEventListener('visibilitychange', pull);
  setInterval(pull, 120000);
  window.MIMA_DB = DB;
})();
