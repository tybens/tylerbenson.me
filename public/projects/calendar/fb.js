/* Firestore backend for the training calendar.
   core.js was written against claude.ai's artifact db (window.claude.use('db')). This file provides
   the same small API on top of Firebase, so core.js and lifts.js stay unchanged:
     db.collection('days').orderBy(f, dir).limit(n).onSnapshot(next, err)
     db.collection('days').doc(id).get() / .set(obj) / .update(obj) / .delete()
   Anyone can view (the db comes back with readOnly: true); signing in as the owner unlocks editing.
   It also handles sign-in (email + password) and offline use (Firestore's IndexedDB cache). */
(function () {
  'use strict';

  var CONFIG = {
    apiKey: 'AIzaSyCQzl-Y-sajKGXnszaZ9ueuoHm3Siz2eKI',
    authDomain: 'tylerbenson-cdcc3.firebaseapp.com',
    projectId: 'tylerbenson-cdcc3',
    appId: '1:325147739575:web:8e3c90de0c7b4464e69432',
    messagingSenderId: '325147739575'
  };
  var OWNER = 'HR1gtVc1x0cRK4HpQAvHvJ1Irk23'; // must match firestore.rules
  var V = '10.14.1', BASE = 'https://www.gstatic.com/firebasejs/' + V + '/';

  // Writes resolve once Firestore has them locally, so saving works with no signal: the write is
  // queued in the offline cache and syncs later. Online, the server usually answers well inside this.
  var LOCAL_ACK_MS = 1500;

  var sdk = Promise.all([
    import(BASE + 'firebase-app.js'),
    import(BASE + 'firebase-auth.js'),
    import(BASE + 'firebase-firestore.js')
  ]).then(function (m) {
    var A = m[0], Au = m[1], F = m[2];
    var app = A.initializeApp(CONFIG);
    var auth = Au.getAuth(app);
    var store;
    try {
      store = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
    } catch (e) {
      store = F.getFirestore(app); // no IndexedDB (rare): online-only
    }
    return { Au: Au, F: F, auth: auth, store: store };
  });

  function errCode(e) {
    var c = e && e.code ? String(e.code).replace(/^firestore\//, '') : '';
    if (c === 'permission-denied') return 'invalid_argument';
    if (c === 'resource-exhausted') return 'quota_exceeded';
    return c || 'unknown';
  }
  function wrapErr(e) { var x = new Error(e && e.message || 'error'); x.code = errCode(e); return x; }

  function softWrite(p) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; resolve(); } }, LOCAL_ACK_MS);
      p.then(function () { if (!done) { done = true; clearTimeout(t); resolve(); } },
             function (e) { if (!done) { done = true; clearTimeout(t); reject(wrapErr(e)); } else console.error('Sync failed', e); });
    });
  }

  function makeDb(k) {
    var F = k.F, store = k.store;
    function docRef(path, id) {
      var ref = F.doc(store, path, id);
      return {
        get: function () {
          return F.getDoc(ref).catch(function () { return F.getDocFromCache(ref); })
            .then(function (s) { return { exists: s.exists(), id: s.id, data: function () { return s.data(); } }; },
                  function () { return { exists: false, id: id, data: function () { return undefined; } }; });
        },
        set: function (obj) { return softWrite(F.setDoc(ref, obj)); },
        update: function (obj) { return softWrite(F.updateDoc(ref, obj)); },
        delete: function () { return softWrite(F.deleteDoc(ref)); }
      };
    }
    function query(path, cons) {
      return {
        orderBy: function (f, dir) { return query(path, cons.concat([F.orderBy(f, dir || 'asc')])); },
        limit: function (n) { return query(path, cons.concat([F.limit(n)])); },
        onSnapshot: function (next, err) {
          var q = F.query.apply(null, [F.collection(store, path)].concat(cons));
          return F.onSnapshot(q, { includeMetadataChanges: true }, function (s) {
            next({
              metadata: { fromCache: s.metadata.fromCache },
              docs: s.docs.map(function (d) { return { id: d.id, data: function () { return d.data(); } }; })
            });
          }, function (e) { if (err) err(wrapErr(e)); });
        }
      };
    }
    return {
      collection: function (path) {
        var q = query(path, []);
        q.doc = function (id) { return docRef(path, id); };
        return q;
      }
    };
  }

  // ---------- sign-in ----------
  function signInUI(k) {
    return new Promise(function (resolve) {
      var css = document.createElement('style');
      css.textContent =
        '.si{position:fixed;inset:0;z-index:60;background:var(--bg);display:grid;place-items:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom))}' +
        '.si form{width:100%;max-width:360px;display:grid;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px}' +
        '.si h2{margin:0;font-size:1.3rem;font-weight:800}.si p{margin:0;color:var(--muted);font-size:.9rem}' +
        '.si label{display:grid;gap:4px;font-size:.8rem;font-weight:600;color:var(--muted)}' +
        '.si input{font:inherit;font-size:16px;padding:11px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--fg)}' +
        '.si button{font:inherit;font-weight:700;background:var(--accent);color:var(--on-accent);border:0;border-radius:10px;padding:12px;cursor:pointer}' +
        '.si button.cancel{background:transparent;color:var(--accent);padding:6px}.si button:disabled{opacity:.6}.si .err{color:var(--bad);font-size:.85rem;min-height:1.2em}';
      document.head.appendChild(css);
      var wrap = document.createElement('div');
      wrap.className = 'si';
      wrap.innerHTML = '<form novalidate><h2>Training Calendar</h2><p>Sign in to log and edit sessions.</p>' +
        '<label>Email<input name="email" type="email" autocomplete="username" required></label>' +
        '<label>Password<input name="password" type="password" autocomplete="current-password" required></label>' +
        '<div class="err" role="alert"></div><button type="submit">Sign in</button><button type="button" class="cancel">Cancel</button></form>';
      document.body.appendChild(wrap);
      var form = wrap.querySelector('form'), err = wrap.querySelector('.err'), btn = wrap.querySelector('button[type=submit]');
      function cancel() { wrap.remove(); css.remove(); document.removeEventListener('keydown', onEsc); resolve(null); }
      function onEsc(e) { if (e.key === 'Escape') cancel(); }
      wrap.querySelector('.cancel').onclick = cancel; document.addEventListener('keydown', onEsc);
      form.email.focus();
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        err.textContent = ''; btn.disabled = true; btn.textContent = 'Signing in…';
        k.Au.signInWithEmailAndPassword(k.auth, form.email.value.trim(), form.password.value).then(function (cred) {
          wrap.remove(); css.remove(); document.removeEventListener('keydown', onEsc); resolve(cred.user);
        }, function (e) {
          btn.disabled = false; btn.textContent = 'Sign in';
          var c = e && e.code || '';
          err.textContent = c === 'auth/network-request-failed' ? 'No connection. Sign-in needs the internet once.'
            : c === 'auth/too-many-requests' ? 'Too many tries. Wait a minute and try again.'
            : 'Wrong email or password.';
        });
      });
    });
  }

  // Footer line: who's signed in and Sign out, or a quiet Sign in to edit for viewers.
  function addAuthLine(k, user) {
    var wrap = document.querySelector('.wrap');
    if (!wrap || document.getElementById('signout')) return;
    var p = document.createElement('p');
    p.id = 'signout';
    p.style.cssText = 'margin:8px 0 0;text-align:center;font-size:.8rem;color:var(--muted)';
    var b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = 'font:inherit;color:var(--accent);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline';
    if (user) {
      p.textContent = 'Signed in as ' + (user.email || 'you') + ' · ';
      b.textContent = 'Sign out';
      b.onclick = function () { k.Au.signOut(k.auth).then(function () { location.reload(); }); };
    } else {
      b.textContent = 'Sign in to edit';
      b.onclick = function () { signInUI(k).then(function (u) { if (u) location.reload(); }); };
    }
    p.appendChild(b); wrap.appendChild(p);
  }

  window.claude = {
    use: function (name) {
      if (name !== 'db') return Promise.resolve(null);
      return sdk.then(function (k) {
        return new Promise(function (resolve) {
          var off = k.Au.onAuthStateChanged(k.auth, function (user) { off(); resolve(user); });
        }).then(function (user) {
          addAuthLine(k, user);
          var db = makeDb(k);
          db.readOnly = !(user && user.uid === OWNER);
          return db;
        });
      }, function (e) { console.error('Firebase failed to load', e); return null; });
    }
  };
})();
