// @__NO_SIDE_EFFECTS__
function or(e) {
  const t = /* @__PURE__ */ Object.create(null);
  for (const n of e.split(",")) t[n] = 1;
  return (n) => n in t;
}
const ie = {}, kt = [], et = () => {
}, Ii = () => !1, ns = (e) => e.charCodeAt(0) === 111 && e.charCodeAt(1) === 110 && // uppercase letter
(e.charCodeAt(2) > 122 || e.charCodeAt(2) < 97), ss = (e) => e.startsWith("onUpdate:"), _e = Object.assign, lr = (e, t) => {
  const n = e.indexOf(t);
  n > -1 && e.splice(n, 1);
}, Pl = Object.prototype.hasOwnProperty, Z = (e, t) => Pl.call(e, t), B = Array.isArray, bt = (e) => On(e) === "[object Map]", kn = (e) => On(e) === "[object Set]", Ir = (e) => On(e) === "[object Date]", H = (e) => typeof e == "function", ue = (e) => typeof e == "string", je = (e) => typeof e == "symbol", Q = (e) => e !== null && typeof e == "object", Li = (e) => (Q(e) || H(e)) && H(e.then) && H(e.catch), ji = Object.prototype.toString, On = (e) => ji.call(e), Dl = (e) => On(e).slice(8, -1), Ui = (e) => On(e) === "[object Object]", rs = (e) => ue(e) && e !== "NaN" && e[0] !== "-" && "" + parseInt(e, 10) === e, ln = /* @__PURE__ */ or(
  // the leading comma is intentional so empty string "" is also included
  ",key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted"
), is = (e) => {
  const t = /* @__PURE__ */ Object.create(null);
  return ((n) => t[n] || (t[n] = e(n)));
}, Nl = /-\w/g, Me = is(
  (e) => e.replace(Nl, (t) => t.slice(1).toUpperCase())
), Fl = /\B([A-Z])/g, Ut = is(
  (e) => e.replace(Fl, "-$1").toLowerCase()
), Mi = is((e) => e.charAt(0).toUpperCase() + e.slice(1)), vs = is(
  (e) => e ? `on${Mi(e)}` : ""
), Ze = (e, t) => !Object.is(e, t), As = (e, ...t) => {
  for (let n = 0; n < e.length; n++)
    e[n](...t);
}, Bi = (e, t, n, s = !1) => {
  Object.defineProperty(e, t, {
    configurable: !0,
    enumerable: !1,
    writable: s,
    value: n
  });
}, Il = (e) => {
  const t = parseFloat(e);
  return isNaN(t) ? e : t;
};
let Lr;
const os = () => Lr || (Lr = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {});
function ls(e) {
  if (B(e)) {
    const t = {};
    for (let n = 0; n < e.length; n++) {
      const s = e[n], r = ue(s) ? Ml(s) : ls(s);
      if (r)
        for (const i in r)
          t[i] = r[i];
    }
    return t;
  } else if (ue(e) || Q(e))
    return e;
}
const Ll = /;(?![^(]*\))/g, jl = /:([^]+)/, Ul = /\/\*[^]*?\*\//g;
function Ml(e) {
  const t = {};
  return e.replace(Ul, "").split(Ll).forEach((n) => {
    if (n) {
      const s = n.split(jl);
      s.length > 1 && (t[s[0].trim()] = s[1].trim());
    }
  }), t;
}
function cs(e) {
  let t = "";
  if (ue(e))
    t = e;
  else if (B(e))
    for (let n = 0; n < e.length; n++) {
      const s = cs(e[n]);
      s && (t += s + " ");
    }
  else if (Q(e))
    for (const n in e)
      e[n] && (t += n + " ");
  return t.trim();
}
const Bl = "itemscope,allowfullscreen,formnovalidate,ismap,nomodule,novalidate,readonly", $l = /* @__PURE__ */ or(Bl);
function $i(e) {
  return !!e || e === "";
}
function Hl(e, t) {
  if (e.length !== t.length) return !1;
  let n = !0;
  for (let s = 0; n && s < e.length; s++)
    n = as(e[s], t[s]);
  return n;
}
function jr(e, t) {
  if (e.size !== t.size) return !1;
  const n = Array.from(t), s = new Uint8Array(n.length);
  for (const r of e) {
    let i = -1;
    for (let o = 0; o < n.length; o++)
      if (!s[o] && as(r, n[o])) {
        i = o;
        break;
      }
    if (i < 0) return !1;
    s[i] = 1;
  }
  return !0;
}
function as(e, t) {
  if (e === t) return !0;
  let n = Ir(e), s = Ir(t);
  if (n || s)
    return n && s ? e.getTime() === t.getTime() : !1;
  if (n = je(e), s = je(t), n || s)
    return e === t;
  if (n = B(e), s = B(t), n || s)
    return n && s ? Hl(e, t) : !1;
  if (n = Q(e), s = Q(t), n || s) {
    if (!n || !s)
      return !1;
    if (n = bt(e), s = bt(t), n || s || (n = kn(e), s = kn(t), n || s))
      return n && s ? jr(e, t) : !1;
    const r = Object.keys(e).length, i = Object.keys(t).length;
    if (r !== i)
      return !1;
    for (const o in e) {
      const l = e.hasOwnProperty(o), c = t.hasOwnProperty(o);
      if (l && !c || !l && c || !as(e[o], t[o]))
        return !1;
    }
  }
  return String(e) === String(t);
}
const Hi = (e) => !!(e && e.__v_isRef === !0), me = (e) => ue(e) ? e : e == null ? "" : B(e) || Q(e) && (e.toString === ji || !H(e.toString)) ? Hi(e) ? me(e.value) : JSON.stringify(e, ki, 2) : String(e), ki = (e, t) => Hi(t) ? ki(e, t.value) : bt(t) ? {
  [`Map(${t.size})`]: [...t.entries()].reduce(
    (n, [s, r], i) => (n[Ts(s, i) + " =>"] = r, n),
    {}
  )
} : kn(t) ? {
  [`Set(${t.size})`]: [...t.values()].map((n) => Ts(n))
} : je(t) ? Ts(t) : Q(t) && !B(t) && !Ui(t) ? String(t) : t, Ts = (e, t = "") => {
  var n;
  return (
    // Symbol.description in es2019+ so we need to cast here to pass
    // the lib: es2016 check
    je(e) ? `Symbol(${(n = e.description) != null ? n : t})` : e
  );
};
let ge;
class qi {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t = !1) {
    this.detached = t, this._active = !0, this._on = 0, this.effects = [], this.cleanups = [], this._isPaused = !1, this._warnOnRun = !0, this.__v_skip = !0, !t && ge && (ge.active ? (this.parent = ge, this.index = (ge.scopes || (ge.scopes = [])).push(
      this
    ) - 1) : (this._active = !1, this._warnOnRun = !1));
  }
  get active() {
    return this._active;
  }
  pause() {
    if (this._active) {
      this._isPaused = !0;
      let t, n;
      if (this.scopes) {
        const s = this.scopes.slice();
        for (t = 0, n = s.length; t < n; t++)
          s[t].pause();
      }
      for (t = 0, n = this.effects.length; t < n; t++)
        this.effects[t].pause();
    }
  }
  /**
   * Resumes the effect scope, including all child scopes and effects.
   */
  resume() {
    if (this._active && this._isPaused) {
      this._isPaused = !1;
      let t, n;
      if (this.scopes) {
        const r = this.scopes.slice();
        for (t = 0, n = r.length; t < n; t++)
          r[t].resume();
      }
      const s = this.effects.slice();
      for (t = 0, n = s.length; t < n; t++)
        s[t].resume();
    }
  }
  run(t) {
    if (this._active) {
      const n = ge;
      try {
        return ge = this, t();
      } finally {
        ge = n;
      }
    }
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  on() {
    ++this._on === 1 && (this.prevScope = ge, ge = this);
  }
  /**
   * This should only be called on non-detached scopes
   * @internal
   */
  off() {
    if (this._on > 0 && --this._on === 0) {
      if (ge === this)
        ge = this.prevScope;
      else {
        let t = ge;
        for (; t; ) {
          if (t.prevScope === this) {
            t.prevScope = this.prevScope;
            break;
          }
          t = t.prevScope;
        }
      }
      this.prevScope = void 0;
    }
  }
  stop(t) {
    if (this._active) {
      this._active = !1;
      let n, s;
      for (n = 0, s = this.effects.length; n < s; n++)
        this.effects[n].stop();
      for (this.effects.length = 0, n = 0, s = this.cleanups.length; n < s; n++)
        this.cleanups[n]();
      if (this.cleanups.length = 0, this.scopes) {
        const r = this.scopes.slice();
        for (n = 0, s = r.length; n < s; n++)
          r[n].stop(!0);
        this.scopes.length = 0;
      }
      if (!this.detached && this.parent && !t) {
        const r = this.parent.scopes.pop();
        r && r !== this && (this.parent.scopes[this.index] = r, r.index = this.index);
      }
      this.parent = void 0;
    }
  }
}
function Wi(e) {
  return new qi(e);
}
function Vi() {
  return ge;
}
function kl(e, t = !1) {
  ge && ge.cleanups.push(e);
}
let re;
const Cs = /* @__PURE__ */ new WeakSet();
class zi {
  constructor(t) {
    this.fn = t, this.deps = void 0, this.depsTail = void 0, this.flags = 5, this.next = void 0, this.cleanup = void 0, this.scheduler = void 0, ge && (ge.active ? ge.effects.push(this) : this.flags &= -2);
  }
  pause() {
    this.flags |= 64;
  }
  resume() {
    this.flags & 64 && (this.flags &= -65, Cs.has(this) && (Cs.delete(this), this.trigger()));
  }
  /**
   * @internal
   */
  notify() {
    this.flags & 2 && !(this.flags & 32) || this.flags & 8 || Ji(this);
  }
  run() {
    if (!(this.flags & 1))
      return this.fn();
    this.flags |= 2, Ur(this), Xi(this);
    const t = re, n = Be;
    re = this, Be = !0;
    try {
      return this.fn();
    } finally {
      Gi(this), re = t, Be = n, this.flags &= -3;
    }
  }
  stop() {
    if (this.flags & 1) {
      for (let t = this.deps; t; t = t.nextDep)
        ur(t);
      this.deps = this.depsTail = void 0, Ur(this), this.onStop && this.onStop(), this.flags &= -2;
    }
  }
  trigger() {
    this.flags & 64 ? Cs.add(this) : this.scheduler ? this.scheduler() : this.runIfDirty();
  }
  /**
   * @internal
   */
  runIfDirty() {
    Ks(this) && this.run();
  }
  get dirty() {
    return Ks(this);
  }
}
let Ki = 0, cn, an;
function Ji(e, t = !1) {
  if (e.flags |= 8, t) {
    e.next = an, an = e;
    return;
  }
  e.next = cn, cn = e;
}
function cr() {
  Ki++;
}
function ar() {
  if (--Ki > 0)
    return;
  if (an) {
    let t = an;
    for (an = void 0; t; ) {
      const n = t.next;
      t.next = void 0, t.flags &= -9, t = n;
    }
  }
  let e;
  for (; cn; ) {
    let t = cn;
    for (cn = void 0; t; ) {
      const n = t.next;
      if (t.next = void 0, t.flags &= -9, t.flags & 1)
        try {
          t.trigger();
        } catch (s) {
          e || (e = s);
        }
      t = n;
    }
  }
  if (e) throw e;
}
function Xi(e) {
  for (let t = e.deps; t; t = t.nextDep)
    t.version = -1, t.prevActiveLink = t.dep.activeLink, t.dep.activeLink = t;
}
function Gi(e) {
  let t, n = e.depsTail, s = n;
  for (; s; ) {
    const r = s.prevDep;
    s.version === -1 ? (s === n && (n = r), ur(s), ql(s)) : t = s, s.dep.activeLink = s.prevActiveLink, s.prevActiveLink = void 0, s = r;
  }
  e.deps = t, e.depsTail = n;
}
function Ks(e) {
  for (let t = e.deps; t; t = t.nextDep)
    if (t.dep.version !== t.version || t.dep.computed && (Yi(t.dep.computed) || t.dep.version !== t.version))
      return !0;
  return !!e._dirty;
}
function Yi(e) {
  if (e.flags & 4 && !(e.flags & 16) || (e.flags &= -17, e.globalVersion === gn) || (e.globalVersion = gn, !e.isSSR && e.flags & 128 && (!e.deps && !e._dirty || !Ks(e))))
    return;
  e.flags |= 2;
  const t = e.dep, n = re, s = Be;
  re = e, Be = !0;
  try {
    Xi(e);
    const r = e.fn(e._value);
    (t.version === 0 || Ze(r, e._value)) && (e.flags |= 128, e._value = r, t.version++);
  } catch (r) {
    throw t.version++, r;
  } finally {
    re = n, Be = s, Gi(e), e.flags &= -3;
  }
}
function ur(e, t = !1) {
  const { dep: n, prevSub: s, nextSub: r } = e;
  if (s && (s.nextSub = r, e.prevSub = void 0), r && (r.prevSub = s, e.nextSub = void 0), n.subs === e && (n.subs = s, !s && n.computed)) {
    n.computed.flags &= -5;
    for (let i = n.computed.deps; i; i = i.nextDep)
      ur(i, !0);
  }
  !t && !--n.sc && n.map && n.map.delete(n.key);
}
function ql(e) {
  const { prevDep: t, nextDep: n } = e;
  t && (t.nextDep = n, e.prevDep = void 0), n && (n.prevDep = t, e.nextDep = void 0);
}
let Be = !0;
const Zi = [];
function lt() {
  Zi.push(Be), Be = !1;
}
function ct() {
  const e = Zi.pop();
  Be = e === void 0 ? !0 : e;
}
function Ur(e) {
  const { cleanup: t } = e;
  if (e.cleanup = void 0, t) {
    const n = re;
    re = void 0;
    try {
      t();
    } finally {
      re = n;
    }
  }
}
let gn = 0;
class Wl {
  constructor(t, n) {
    this.sub = t, this.dep = n, this.version = n.version, this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
  }
}
class us {
  // TODO isolatedDeclarations "__v_skip"
  constructor(t) {
    this.computed = t, this.version = 0, this.activeLink = void 0, this.subs = void 0, this.map = void 0, this.key = void 0, this.sc = 0, this.__v_skip = !0;
  }
  track(t) {
    if (!re || !Be || re === this.computed)
      return;
    let n = this.activeLink;
    if (n === void 0 || n.sub !== re)
      n = this.activeLink = new Wl(re, this), re.deps ? (n.prevDep = re.depsTail, re.depsTail.nextDep = n, re.depsTail = n) : re.deps = re.depsTail = n, Qi(n);
    else if (n.version === -1 && (n.version = this.version, n.nextDep)) {
      const s = n.nextDep;
      s.prevDep = n.prevDep, n.prevDep && (n.prevDep.nextDep = s), n.prevDep = re.depsTail, n.nextDep = void 0, re.depsTail.nextDep = n, re.depsTail = n, re.deps === n && (re.deps = s);
    }
    return n;
  }
  trigger(t) {
    this.version++, gn++, this.notify(t);
  }
  notify(t) {
    cr();
    try {
      for (let n = this.subs; n; n = n.prevSub)
        n.sub.notify() && n.sub.dep.notify();
    } finally {
      ar();
    }
  }
}
function Qi(e) {
  if (e.dep.sc++, e.sub.flags & 4) {
    const t = e.dep.computed;
    if (t && !e.dep.subs) {
      t.flags |= 20;
      for (let s = t.deps; s; s = s.nextDep)
        Qi(s);
    }
    const n = e.dep.subs;
    n !== e && (e.prevSub = n, n && (n.nextSub = e)), e.dep.subs = e;
  }
}
const qn = /* @__PURE__ */ new WeakMap(), Tt = /* @__PURE__ */ Symbol(
  ""
), Js = /* @__PURE__ */ Symbol(
  ""
), mn = /* @__PURE__ */ Symbol(
  ""
);
function Oe(e, t, n) {
  if (Be && re) {
    let s = qn.get(e);
    s || qn.set(e, s = /* @__PURE__ */ new Map());
    let r = s.get(n);
    r || (s.set(n, r = new us()), r.map = s, r.key = n), r.track();
  }
}
function ot(e, t, n, s, r, i) {
  const o = qn.get(e);
  if (!o) {
    gn++;
    return;
  }
  const l = (c) => {
    c && c.trigger();
  };
  if (cr(), t === "clear")
    o.forEach(l);
  else {
    const c = B(e), f = c && rs(n);
    if (c && n === "length") {
      const a = Number(s);
      o.forEach((d, y) => {
        (y === "length" || y === mn || !je(y) && y >= a) && l(d);
      });
    } else
      switch ((n !== void 0 || o.has(void 0)) && l(o.get(n)), f && l(o.get(mn)), t) {
        case "add":
          c ? f && l(o.get("length")) : (l(o.get(Tt)), bt(e) && l(o.get(Js)));
          break;
        case "delete":
          c || (l(o.get(Tt)), bt(e) && l(o.get(Js)));
          break;
        case "set":
          bt(e) && l(o.get(Tt));
          break;
      }
  }
  ar();
}
function Vl(e, t) {
  const n = qn.get(e);
  return n && n.get(t);
}
function Mt(e) {
  const t = /* @__PURE__ */ J(e);
  return t === e ? t : (Oe(t, "iterate", mn), /* @__PURE__ */ Le(e) ? t : t.map($e));
}
function fs(e) {
  return Oe(e = /* @__PURE__ */ J(e), "iterate", mn), e;
}
function Ge(e, t) {
  return /* @__PURE__ */ at(e) ? Vt(/* @__PURE__ */ tt(e) ? $e(t) : t) : $e(t);
}
const zl = {
  __proto__: null,
  [Symbol.iterator]() {
    return Ps(this, Symbol.iterator, (e) => Ge(this, e));
  },
  concat(...e) {
    return Mt(this).concat(
      ...e.map((t) => B(t) ? Mt(t) : t)
    );
  },
  entries() {
    return Ps(this, "entries", (e) => (e[1] = Ge(this, e[1]), e));
  },
  every(e, t) {
    return st(this, "every", e, t, void 0, arguments);
  },
  filter(e, t) {
    return st(
      this,
      "filter",
      e,
      t,
      (n) => n.map((s) => Ge(this, s)),
      arguments
    );
  },
  find(e, t) {
    return st(
      this,
      "find",
      e,
      t,
      (n) => Ge(this, n),
      arguments
    );
  },
  findIndex(e, t) {
    return st(this, "findIndex", e, t, void 0, arguments);
  },
  findLast(e, t) {
    return st(
      this,
      "findLast",
      e,
      t,
      (n) => Ge(this, n),
      arguments
    );
  },
  findLastIndex(e, t) {
    return st(this, "findLastIndex", e, t, void 0, arguments);
  },
  // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
  forEach(e, t) {
    return st(this, "forEach", e, t, void 0, arguments);
  },
  includes(...e) {
    return Ds(this, "includes", e);
  },
  indexOf(...e) {
    return Ds(this, "indexOf", e);
  },
  join(e) {
    return Mt(this).join(e);
  },
  // keys() iterator only reads `length`, no optimization required
  lastIndexOf(...e) {
    return Ds(this, "lastIndexOf", e);
  },
  map(e, t) {
    return st(this, "map", e, t, void 0, arguments);
  },
  pop() {
    return Yt(this, "pop");
  },
  push(...e) {
    return Yt(this, "push", e);
  },
  reduce(e, ...t) {
    return Mr(this, "reduce", e, t);
  },
  reduceRight(e, ...t) {
    return Mr(this, "reduceRight", e, t);
  },
  shift() {
    return Yt(this, "shift");
  },
  // slice could use ARRAY_ITERATE but also seems to beg for range tracking
  some(e, t) {
    return st(this, "some", e, t, void 0, arguments);
  },
  splice(...e) {
    return Yt(this, "splice", e);
  },
  toReversed() {
    return Mt(this).toReversed();
  },
  toSorted(e) {
    return Mt(this).toSorted(e);
  },
  toSpliced(...e) {
    return Mt(this).toSpliced(...e);
  },
  unshift(...e) {
    return Yt(this, "unshift", e);
  },
  values() {
    return Ps(this, "values", (e) => Ge(this, e));
  }
};
function Ps(e, t, n) {
  const s = fs(e), r = s[t]();
  return s !== e && !/* @__PURE__ */ Le(e) && (r._next = r.next, r.next = () => {
    const i = r._next();
    return i.done || (i.value = n(i.value)), i;
  }), r;
}
const Kl = Array.prototype;
function st(e, t, n, s, r, i) {
  const o = fs(e), l = o !== e && !/* @__PURE__ */ Le(e), c = o[t];
  if (c !== Kl[t]) {
    const d = c.apply(e, i);
    return l ? $e(d) : d;
  }
  let f = n;
  o !== e && (l ? f = function(d, y) {
    return n.call(this, Ge(e, d), y, e);
  } : n.length > 2 && (f = function(d, y) {
    return n.call(this, d, y, e);
  }));
  const a = c.call(o, f, s);
  return l && r ? r(a) : a;
}
function Mr(e, t, n, s) {
  const r = fs(e), i = r !== e && !/* @__PURE__ */ Le(e);
  let o = n, l = !1;
  r !== e && (i ? (l = s.length === 0, o = function(f, a, d) {
    return l && (l = !1, f = Ge(e, f)), n.call(this, f, Ge(e, a), d, e);
  }) : n.length > 3 && (o = function(f, a, d) {
    return n.call(this, f, a, d, e);
  }));
  const c = r[t](o, ...s);
  return l ? Ge(e, c) : c;
}
function Ds(e, t, n) {
  const s = /* @__PURE__ */ J(e);
  Oe(s, "iterate", mn);
  const r = s[t](...n);
  return (r === -1 || r === !1) && /* @__PURE__ */ gs(n[0]) ? (n[0] = /* @__PURE__ */ J(n[0]), s[t](...n)) : r;
}
function Yt(e, t, n = []) {
  lt(), cr();
  const s = (/* @__PURE__ */ J(e))[t].apply(e, n);
  return ar(), ct(), s;
}
const Jl = /* @__PURE__ */ or("__proto__,__v_isRef,__isVue"), eo = new Set(
  /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((e) => e !== "arguments" && e !== "caller").map((e) => Symbol[e]).filter(je)
);
function Xl(e) {
  je(e) || (e = String(e));
  const t = /* @__PURE__ */ J(this);
  return Oe(t, "has", e), t.hasOwnProperty(e);
}
class to {
  constructor(t = !1, n = !1) {
    this._isReadonly = t, this._isShallow = n;
  }
  get(t, n, s) {
    if (n === "__v_skip") return t.__v_skip;
    const r = this._isReadonly, i = this._isShallow;
    if (n === "__v_isReactive")
      return !r;
    if (n === "__v_isReadonly")
      return r;
    if (n === "__v_isShallow")
      return i;
    if (n === "__v_raw")
      return s === (r ? i ? lo : oo : i ? io : ro).get(t) || // receiver is not the reactive proxy, but has the same prototype
      // this means the receiver is a user proxy of the reactive proxy
      Object.getPrototypeOf(t) === Object.getPrototypeOf(s) ? t : void 0;
    const o = B(t);
    if (!r) {
      let c;
      if (o && (c = zl[n]))
        return c;
      if (n === "hasOwnProperty")
        return Xl;
    }
    const l = Reflect.get(
      t,
      n,
      // if this is a proxy wrapping a ref, return methods using the raw ref
      // as receiver so that we don't have to call `toRaw` on the ref in all
      // its class methods
      /* @__PURE__ */ oe(t) ? t : s
    );
    if ((je(n) ? eo.has(n) : Jl(n)) || (r || Oe(t, "get", n), i))
      return l;
    if (/* @__PURE__ */ oe(l)) {
      const c = o && rs(n) ? l : l.value;
      return r && Q(c) ? /* @__PURE__ */ Wn(c) : c;
    }
    return Q(l) ? r ? /* @__PURE__ */ Wn(l) : /* @__PURE__ */ hs(l) : l;
  }
}
class no extends to {
  constructor(t = !1) {
    super(!1, t);
  }
  set(t, n, s, r) {
    let i = t[n];
    const o = B(t) && rs(n);
    if (!this._isShallow) {
      const f = /* @__PURE__ */ at(i);
      if (!/* @__PURE__ */ Le(s) && !/* @__PURE__ */ at(s) && (i = /* @__PURE__ */ J(i), s = /* @__PURE__ */ J(s)), !o && /* @__PURE__ */ oe(i) && !/* @__PURE__ */ oe(s))
        return f || (i.value = s), !0;
    }
    const l = o ? Number(n) < t.length : Z(t, n), c = Reflect.set(
      t,
      n,
      s,
      /* @__PURE__ */ oe(t) ? t : r
    );
    return t === /* @__PURE__ */ J(r) && c && (l ? Ze(s, i) && ot(t, "set", n, s) : ot(t, "add", n, s)), c;
  }
  deleteProperty(t, n) {
    const s = Z(t, n);
    t[n];
    const r = Reflect.deleteProperty(t, n);
    return r && s && ot(t, "delete", n, void 0), r;
  }
  has(t, n) {
    const s = Reflect.has(t, n);
    return (!je(n) || !eo.has(n)) && Oe(t, "has", n), s;
  }
  ownKeys(t) {
    return Oe(
      t,
      "iterate",
      B(t) ? "length" : Tt
    ), Reflect.ownKeys(t);
  }
}
class so extends to {
  constructor(t = !1) {
    super(!0, t);
  }
  set(t, n) {
    return !0;
  }
  deleteProperty(t, n) {
    return !0;
  }
}
const Gl = /* @__PURE__ */ new no(), Yl = /* @__PURE__ */ new so(), Zl = /* @__PURE__ */ new no(!0), Ql = /* @__PURE__ */ new so(!0), Xs = (e) => e, Pn = (e) => Reflect.getPrototypeOf(e);
function ec(e, t, n) {
  return function(...s) {
    const r = this.__v_raw, i = /* @__PURE__ */ J(r), o = bt(i), l = e === "entries" || e === Symbol.iterator && o, c = e === "keys" && o, f = r[e](...s), a = n ? Xs : t ? Vt : $e;
    return !t && Oe(
      i,
      "iterate",
      c ? Js : Tt
    ), _e(
      // inheriting all iterator properties
      Object.create(f),
      {
        // iterator protocol
        next() {
          const { value: d, done: y } = f.next();
          return y ? { value: d, done: y } : {
            value: l ? [a(d[0]), a(d[1])] : a(d),
            done: y
          };
        }
      }
    );
  };
}
function Dn(e) {
  return function(...t) {
    return e === "delete" ? !1 : e === "clear" ? void 0 : this;
  };
}
function tc(e, t) {
  const n = {
    get(r) {
      const i = this.__v_raw, o = /* @__PURE__ */ J(i), l = /* @__PURE__ */ J(r);
      e || (Ze(r, l) && Oe(o, "get", r), Oe(o, "get", l));
      const { has: c } = Pn(o), f = t ? Xs : e ? Vt : $e;
      if (c.call(o, r))
        return f(i.get(r));
      if (c.call(o, l))
        return f(i.get(l));
      i !== o && i.get(r);
    },
    get size() {
      const r = this.__v_raw;
      return !e && Oe(/* @__PURE__ */ J(r), "iterate", Tt), r.size;
    },
    has(r) {
      const i = this.__v_raw, o = /* @__PURE__ */ J(i), l = /* @__PURE__ */ J(r);
      return e || (Ze(r, l) && Oe(o, "has", r), Oe(o, "has", l)), r === l ? i.has(r) : i.has(r) || i.has(l);
    },
    forEach(r, i) {
      const o = this, l = o.__v_raw, c = /* @__PURE__ */ J(l), f = t ? Xs : e ? Vt : $e;
      return !e && Oe(c, "iterate", Tt), l.forEach((a, d) => r.call(i, f(a), f(d), o));
    }
  };
  return _e(
    n,
    e ? {
      add: Dn("add"),
      set: Dn("set"),
      delete: Dn("delete"),
      clear: Dn("clear")
    } : {
      add(r) {
        const i = /* @__PURE__ */ J(this), o = Pn(i), l = /* @__PURE__ */ J(r), c = !t && !/* @__PURE__ */ Le(r) && !/* @__PURE__ */ at(r) ? l : r;
        return o.has.call(i, c) || Ze(r, c) && o.has.call(i, r) || Ze(l, c) && o.has.call(i, l) || (i.add(c), ot(i, "add", c, c)), this;
      },
      set(r, i) {
        !t && !/* @__PURE__ */ Le(i) && !/* @__PURE__ */ at(i) && (i = /* @__PURE__ */ J(i));
        const o = /* @__PURE__ */ J(this), { has: l, get: c } = Pn(o);
        let f = l.call(o, r);
        f || (r = /* @__PURE__ */ J(r), f = l.call(o, r));
        const a = c.call(o, r);
        return o.set(r, i), f ? Ze(i, a) && ot(o, "set", r, i) : ot(o, "add", r, i), this;
      },
      delete(r) {
        const i = /* @__PURE__ */ J(this), { has: o, get: l } = Pn(i);
        let c = o.call(i, r);
        c || (r = /* @__PURE__ */ J(r), c = o.call(i, r)), l && l.call(i, r);
        const f = i.delete(r);
        return c && ot(i, "delete", r, void 0), f;
      },
      clear() {
        const r = /* @__PURE__ */ J(this), i = r.size !== 0, o = r.clear();
        return i && ot(
          r,
          "clear",
          void 0,
          void 0
        ), o;
      }
    }
  ), [
    "keys",
    "values",
    "entries",
    Symbol.iterator
  ].forEach((r) => {
    n[r] = ec(r, e, t);
  }), n;
}
function ds(e, t) {
  const n = tc(e, t);
  return (s, r, i) => r === "__v_isReactive" ? !e : r === "__v_isReadonly" ? e : r === "__v_raw" ? s : Reflect.get(
    Z(n, r) && r in s ? n : s,
    r,
    i
  );
}
const nc = {
  get: /* @__PURE__ */ ds(!1, !1)
}, sc = {
  get: /* @__PURE__ */ ds(!1, !0)
}, rc = {
  get: /* @__PURE__ */ ds(!0, !1)
}, ic = {
  get: /* @__PURE__ */ ds(!0, !0)
}, ro = /* @__PURE__ */ new WeakMap(), io = /* @__PURE__ */ new WeakMap(), oo = /* @__PURE__ */ new WeakMap(), lo = /* @__PURE__ */ new WeakMap();
function oc(e) {
  switch (e) {
    case "Object":
    case "Array":
      return 1;
    case "Map":
    case "Set":
    case "WeakMap":
    case "WeakSet":
      return 2;
    default:
      return 0;
  }
}
// @__NO_SIDE_EFFECTS__
function hs(e) {
  return /* @__PURE__ */ at(e) ? e : ps(
    e,
    !1,
    Gl,
    nc,
    ro
  );
}
// @__NO_SIDE_EFFECTS__
function lc(e) {
  return ps(
    e,
    !1,
    Zl,
    sc,
    io
  );
}
// @__NO_SIDE_EFFECTS__
function Wn(e) {
  return ps(
    e,
    !0,
    Yl,
    rc,
    oo
  );
}
// @__NO_SIDE_EFFECTS__
function cc(e) {
  return ps(
    e,
    !0,
    Ql,
    ic,
    lo
  );
}
function ps(e, t, n, s, r) {
  if (!Q(e) || e.__v_raw && !(t && e.__v_isReactive) || e.__v_skip || !Object.isExtensible(e))
    return e;
  const i = r.get(e);
  if (i)
    return i;
  const o = oc(Dl(e));
  if (o === 0)
    return e;
  const l = new Proxy(
    e,
    o === 2 ? s : n
  );
  return r.set(e, l), l;
}
// @__NO_SIDE_EFFECTS__
function tt(e) {
  return /* @__PURE__ */ at(e) ? /* @__PURE__ */ tt(e.__v_raw) : !!(e && e.__v_isReactive);
}
// @__NO_SIDE_EFFECTS__
function at(e) {
  return !!(e && e.__v_isReadonly);
}
// @__NO_SIDE_EFFECTS__
function Le(e) {
  return !!(e && e.__v_isShallow);
}
// @__NO_SIDE_EFFECTS__
function gs(e) {
  return e ? !!e.__v_raw : !1;
}
// @__NO_SIDE_EFFECTS__
function J(e) {
  const t = e && e.__v_raw;
  return t ? /* @__PURE__ */ J(t) : e;
}
function fr(e) {
  return !Z(e, "__v_skip") && Object.isExtensible(e) && Bi(e, "__v_skip", !0), e;
}
const $e = (e) => Q(e) ? /* @__PURE__ */ hs(e) : e, Vt = (e) => Q(e) ? /* @__PURE__ */ Wn(e) : e;
// @__NO_SIDE_EFFECTS__
function oe(e) {
  return e ? e.__v_isRef === !0 : !1;
}
// @__NO_SIDE_EFFECTS__
function Ct(e) {
  return co(e, !1);
}
// @__NO_SIDE_EFFECTS__
function ac(e) {
  return co(e, !0);
}
function co(e, t) {
  return /* @__PURE__ */ oe(e) ? e : new uc(e, t);
}
class uc {
  constructor(t, n) {
    this.dep = new us(), this.__v_isRef = !0, this.__v_isShallow = !1, this._rawValue = n ? t : /* @__PURE__ */ J(t), this._value = n ? t : $e(t), this.__v_isShallow = n;
  }
  get value() {
    return this.dep.track(), this._value;
  }
  set value(t) {
    const n = this._rawValue, s = this.__v_isShallow || /* @__PURE__ */ Le(t) || /* @__PURE__ */ at(t);
    t = s ? t : /* @__PURE__ */ J(t), Ze(t, n) && (this._rawValue = t, this._value = s ? t : $e(t), this.dep.trigger());
  }
}
function zt(e) {
  return /* @__PURE__ */ oe(e) ? e.value : e;
}
function qt(e) {
  return H(e) ? e() : zt(e);
}
const fc = {
  get: (e, t, n) => t === "__v_raw" ? e : zt(Reflect.get(e, t, n)),
  set: (e, t, n, s) => {
    const r = e[t];
    return /* @__PURE__ */ oe(r) && !/* @__PURE__ */ oe(n) ? (r.value = n, !0) : Reflect.set(e, t, n, s);
  }
};
function ao(e) {
  return /* @__PURE__ */ tt(e) ? e : new Proxy(e, fc);
}
class dc {
  constructor(t) {
    this.__v_isRef = !0, this._value = void 0;
    const n = this.dep = new us(), { get: s, set: r } = t(n.track.bind(n), n.trigger.bind(n));
    this._get = s, this._set = r;
  }
  get value() {
    return this._value = this._get();
  }
  set value(t) {
    this._set(t);
  }
}
function hc(e) {
  return new dc(e);
}
// @__NO_SIDE_EFFECTS__
function pc(e) {
  const t = B(e) ? new Array(e.length) : {};
  for (const n in e)
    t[n] = fo(e, n);
  return t;
}
class gc {
  constructor(t, n, s) {
    this._object = t, this._defaultValue = s, this.__v_isRef = !0, this._value = void 0, this._key = je(n) ? n : String(n), this._raw = /* @__PURE__ */ J(t);
    let r = !0, i = t;
    if (!B(t) || je(this._key) || !rs(this._key))
      do
        r = !/* @__PURE__ */ gs(i) || /* @__PURE__ */ Le(i);
      while (r && (i = i.__v_raw));
    this._shallow = r;
  }
  get value() {
    let t = this._object[this._key];
    return this._shallow && (t = zt(t)), this._value = t === void 0 ? this._defaultValue : t;
  }
  set value(t) {
    if (this._shallow && /* @__PURE__ */ oe(this._raw[this._key])) {
      const n = this._object[this._key];
      if (/* @__PURE__ */ oe(n)) {
        n.value = t;
        return;
      }
    }
    this._object[this._key] = t;
  }
  get dep() {
    return Vl(this._raw, this._key);
  }
}
class mc {
  constructor(t) {
    this._getter = t, this.__v_isRef = !0, this.__v_isReadonly = !0, this._value = void 0;
  }
  get value() {
    return this._value = this._getter();
  }
}
// @__NO_SIDE_EFFECTS__
function uo(e, t, n) {
  return /* @__PURE__ */ oe(e) ? e : H(e) ? new mc(e) : Q(e) && arguments.length > 1 ? fo(e, t, n) : /* @__PURE__ */ Ct(e);
}
function fo(e, t, n) {
  return new gc(e, t, n);
}
class yc {
  constructor(t, n, s) {
    this.fn = t, this.setter = n, this._value = void 0, this.dep = new us(this), this.__v_isRef = !0, this.deps = void 0, this.depsTail = void 0, this.flags = 16, this.globalVersion = gn - 1, this.next = void 0, this.effect = this, this.__v_isReadonly = !n, this.isSSR = s;
  }
  /**
   * @internal
   */
  notify() {
    if (this.flags |= 16, !(this.flags & 8) && // avoid infinite self recursion
    re !== this)
      return Ji(this, !0), !0;
  }
  get value() {
    const t = this.dep.track();
    return Yi(this), t && (t.version = this.dep.version), this._value;
  }
  set value(t) {
    this.setter && this.setter(t);
  }
}
// @__NO_SIDE_EFFECTS__
function bc(e, t, n = !1) {
  let s, r;
  return H(e) ? s = e : (s = e.get, r = e.set), new yc(s, r, n);
}
const Nn = {}, Vn = /* @__PURE__ */ new WeakMap();
let vt;
function _c(e, t = !1, n = vt) {
  if (n) {
    let s = Vn.get(n);
    s || Vn.set(n, s = []), s.push(e);
  }
}
function wc(e, t, n = ie) {
  const { immediate: s, deep: r, once: i, scheduler: o, augmentJob: l, call: c } = n, f = (v) => r ? v : /* @__PURE__ */ Le(v) || r === !1 || r === 0 ? yt(v, 1) : yt(v);
  let a, d, y, S, N = !1, O = !1;
  if (/* @__PURE__ */ oe(e) ? (d = () => e.value, N = /* @__PURE__ */ Le(e)) : /* @__PURE__ */ tt(e) ? (d = () => f(e), N = !0) : B(e) ? (O = !0, N = e.some((v) => /* @__PURE__ */ tt(v) || /* @__PURE__ */ Le(v)), d = () => e.map((v) => {
    if (/* @__PURE__ */ oe(v))
      return v.value;
    if (/* @__PURE__ */ tt(v))
      return f(v);
    if (H(v))
      return c ? c(v, 2) : v();
  })) : H(e) ? t ? d = c ? () => c(e, 2) : e : d = () => {
    if (y) {
      lt();
      try {
        y();
      } finally {
        ct();
      }
    }
    const v = vt;
    vt = a;
    try {
      return c ? c(e, 3, [S]) : e(S);
    } finally {
      vt = v;
    }
  } : d = et, t && r) {
    const v = d, j = r === !0 ? 1 / 0 : r;
    d = () => yt(v(), j);
  }
  const C = Vi(), g = () => {
    a.stop(), C && C.active && lr(C.effects, a);
  };
  if (i && t) {
    const v = t;
    t = (...j) => {
      const X = v(...j);
      return g(), X;
    };
  }
  let R = O ? new Array(e.length).fill(Nn) : Nn;
  const P = (v) => {
    if (!(!(a.flags & 1) || !a.dirty && !v))
      if (t) {
        const j = a.run();
        if (v || r || N || (O ? j.some((X, W) => Ze(X, R[W])) : Ze(j, R))) {
          y && y();
          const X = vt;
          vt = a;
          try {
            const W = [
              j,
              // pass undefined as the old value when it's changed for the first time
              R === Nn ? void 0 : O && R[0] === Nn ? [] : R,
              S
            ];
            R = j, c ? c(t, 3, W) : (
              // @ts-expect-error
              t(...W)
            );
          } finally {
            vt = X;
          }
        }
      } else
        a.run();
  };
  return l && l(P), a = new zi(d), a.scheduler = o ? () => o(P, !1) : P, S = (v) => _c(v, !1, a), y = a.onStop = () => {
    const v = Vn.get(a);
    if (v) {
      if (c)
        c(v, 4);
      else
        for (const j of v) j();
      Vn.delete(a);
    }
  }, t ? s ? P(!0) : R = a.run() : o ? o(P.bind(null, !0), !0) : a.run(), g.pause = a.pause.bind(a), g.resume = a.resume.bind(a), g.stop = g, g;
}
function yt(e, t = 1 / 0, n) {
  if (t <= 0 || !Q(e) || e.__v_skip || (n = n || /* @__PURE__ */ new Map(), (n.get(e) || 0) >= t))
    return e;
  if (n.set(e, t), t--, /* @__PURE__ */ oe(e))
    yt(e.value, t, n);
  else if (B(e))
    for (let s = 0; s < e.length; s++)
      yt(e[s], t, n);
  else if (kn(e) || bt(e))
    e.forEach((s) => {
      yt(s, t, n);
    });
  else if (Ui(e)) {
    for (const s in e)
      yt(e[s], t, n);
    for (const s of Object.getOwnPropertySymbols(e))
      Object.prototype.propertyIsEnumerable.call(e, s) && yt(e[s], t, n);
  }
  return e;
}
function Rn(e, t, n, s) {
  try {
    return s ? e(...s) : e();
  } catch (r) {
    ms(r, t, n);
  }
}
function He(e, t, n, s) {
  if (H(e)) {
    const r = Rn(e, t, n, s);
    return r && Li(r) && r.catch((i) => {
      ms(i, t, n);
    }), r;
  }
  if (B(e)) {
    const r = [];
    for (let i = 0; i < e.length; i++)
      r.push(He(e[i], t, n, s));
    return r;
  }
}
function ms(e, t, n, s = !0) {
  const r = t ? t.vnode : null, { errorHandler: i, throwUnhandledErrorInProduction: o } = t && t.appContext.config || ie;
  if (t) {
    let l = t.parent;
    const c = t.proxy, f = `https://vuejs.org/error-reference/#runtime-${n}`;
    for (; l; ) {
      const a = l.ec;
      if (a) {
        for (let d = 0; d < a.length; d++)
          if (a[d](e, c, f) === !1)
            return;
      }
      l = l.parent;
    }
    if (i) {
      lt(), Rn(i, null, 10, [
        e,
        c,
        f
      ]), ct();
      return;
    }
  }
  Sc(e, n, r, s, o);
}
function Sc(e, t, n, s = !0, r = !1) {
  if (r)
    throw e;
  console.error(e);
}
const ve = [];
let Xe = -1;
const Wt = [];
let mt = null, Ht = 0;
const ho = /* @__PURE__ */ Promise.resolve();
let zn = null;
function ys(e) {
  const t = zn || ho;
  return e ? t.then(this ? e.bind(this) : e) : t;
}
function Ec(e) {
  let t = Xe + 1, n = ve.length;
  for (; t < n; ) {
    const s = t + n >>> 1, r = ve[s], i = yn(r);
    i < e || i === e && r.flags & 2 ? t = s + 1 : n = s;
  }
  return t;
}
function dr(e) {
  if (!(e.flags & 1)) {
    const t = yn(e), n = ve[ve.length - 1];
    !n || // fast path when the job id is larger than the tail
    !(e.flags & 2) && t >= yn(n) ? ve.push(e) : ve.splice(Ec(t), 0, e), e.flags |= 1, po();
  }
}
function po() {
  zn || (zn = ho.then(mo));
}
function Oc(e) {
  if (!B(e))
    mt && e.id === -1 ? mt.splice(Ht + 1, 0, e) : e.flags & 1 || (Wt.push(e), e.flags |= 1);
  else
    for (let t = 0; t < e.length; t++)
      Wt.push(e[t]);
  po();
}
function Br(e, t, n = Xe + 1) {
  for (; n < ve.length; n++) {
    const s = ve[n];
    if (s && s.flags & 2) {
      if (e && s.id !== e.uid)
        continue;
      ve.splice(n, 1), n--, s.flags & 4 && (s.flags &= -2), s(), s.flags & 4 || (s.flags &= -2);
    }
  }
}
function go(e) {
  if (Wt.length) {
    const t = [...new Set(Wt)].sort(
      (n, s) => yn(n) - yn(s)
    );
    if (Wt.length = 0, mt) {
      for (let n = 0; n < t.length; n++)
        mt.push(t[n]);
      return;
    }
    for (mt = t, Ht = 0; Ht < mt.length; Ht++) {
      const n = mt[Ht];
      n.flags & 4 && (n.flags &= -2), n.flags & 8 || n(), n.flags &= -2;
    }
    mt = null, Ht = 0;
  }
}
const yn = (e) => e.id == null ? e.flags & 2 ? -1 : 1 / 0 : e.id;
function mo(e) {
  try {
    for (Xe = 0; Xe < ve.length; Xe++) {
      const t = ve[Xe];
      t && !(t.flags & 8) && (t.flags & 4 && (t.flags &= -2), Rn(
        t,
        t.i,
        t.i ? 15 : 14
      ), t.flags & 4 || (t.flags &= -2));
    }
  } finally {
    for (; Xe < ve.length; Xe++) {
      const t = ve[Xe];
      t && (t.flags &= -2);
    }
    Xe = -1, ve.length = 0, go(), zn = null, (ve.length || Wt.length) && mo();
  }
}
let Qe = null, yo = null;
function Kn(e) {
  const t = Qe;
  return Qe = e, yo = e && e.type.__scopeId || null, t;
}
function Rc(e, t = Qe, n) {
  if (!t || e._n)
    return e;
  const s = (...r) => {
    s._d && Gn(-1);
    const i = Kn(t), o = Nt.length;
    let l;
    try {
      l = e(...r);
    } finally {
      for (let c = Nt.length; c > o; c--) Ho();
      Kn(i), s._d && Gn(1);
    }
    return l;
  };
  return s._n = !0, s._c = !0, s._d = !0, s;
}
function Rt(e, t, n, s) {
  const r = e.dirs, i = t && t.dirs;
  for (let o = 0; o < r.length; o++) {
    const l = r[o];
    i && (l.oldValue = i[o].value);
    let c = l.dir[s];
    c && (lt(), He(c, n, 8, [
      e.el,
      l,
      e,
      t
    ]), ct());
  }
}
function xc(e, t) {
  if (Ae) {
    let n = Ae.provides;
    const s = Ae.parent && Ae.parent.provides;
    s === n && (n = Ae.provides = Object.create(s)), n[e] = t;
  }
}
function un(e, t, n = !1) {
  const s = br();
  if (s || Dt) {
    let r = Dt ? Dt._context.provides : s ? s.parent == null || s.ce ? s.vnode.appContext && s.vnode.appContext.provides : s.parent.provides : void 0;
    if (r && e in r)
      return r[e];
    if (arguments.length > 1)
      return n && H(t) ? t.call(s && s.proxy) : t;
  }
}
function vc() {
  return !!(br() || Dt);
}
const Ac = /* @__PURE__ */ Symbol.for("v-scx"), Tc = () => un(Ac);
function Pt(e, t, n) {
  return bo(e, t, n);
}
function bo(e, t, n = ie) {
  const { immediate: s, deep: r, flush: i, once: o } = n, l = _e({}, n), c = t && s || !t && i !== "post";
  let f;
  if (wn) {
    if (i === "sync") {
      const S = Tc();
      f = S.__watcherHandles || (S.__watcherHandles = []);
    } else if (!c) {
      const S = () => {
      };
      return S.stop = et, S.resume = et, S.pause = et, S;
    }
  }
  const a = Ae;
  l.call = (S, N, O) => He(S, a, N, O);
  let d = !1;
  i === "post" ? l.scheduler = (S) => {
    Ce(S, a && a.suspense);
  } : i !== "sync" && (d = !0, l.scheduler = (S, N) => {
    N ? S() : dr(S);
  }), l.augmentJob = (S) => {
    t && (S.flags |= 4), d && (S.flags |= 2, a && (S.id = a.uid, S.i = a));
  };
  const y = wc(e, t, l);
  return wn && (f ? f.push(y) : c && y()), y;
}
function Cc(e, t, n) {
  const s = this.proxy, r = ue(e) ? e.includes(".") ? _o(s, e) : () => s[e] : e.bind(s, s);
  let i;
  H(t) ? i = t : (i = t.handler, n = t);
  const o = xn(this), l = bo(r, i.bind(s), n);
  return o(), l;
}
function _o(e, t) {
  const n = t.split(".");
  return () => {
    let s = e;
    for (let r = 0; r < n.length && s; r++)
      s = s[n[r]];
    return s;
  };
}
const Pc = /* @__PURE__ */ Symbol("_vte"), bs = (e) => e.__isTeleport, Ns = /* @__PURE__ */ Symbol("_leaveCb");
function Dc(e) {
  let t = e[0];
  if (e.length > 1) {
    for (const n of e)
      if (n.type !== ut) {
        t = n;
        break;
      }
  }
  return t;
}
function wo(e) {
  if (!pr(e))
    return bs(e.type) && e.children ? Dc(e.children) : e;
  if (e.component)
    return e.component.subTree;
  const { shapeFlag: t, children: n } = e;
  if (n) {
    if (t & 16)
      return n[0];
    if (t & 32 && H(n.default))
      return n.default();
  }
}
function hr(e, t) {
  if (e.shapeFlag & 6 && e.component) {
    e.transition = t;
    const n = e.component.subTree;
    hr(
      bs(n.type) && wo(n) || n,
      t
    );
  } else e.shapeFlag & 128 ? (e.ssContent.transition = t.clone(e.ssContent), e.ssFallback.transition = t.clone(e.ssFallback)) : e.transition = t;
}
// @__NO_SIDE_EFFECTS__
function Nc(e, t) {
  return H(e) ? (
    // #8236: extend call and options.name access are considered side-effects
    // by Rollup, so we have to wrap it in a pure-annotated IIFE.
    _e({ name: e.name }, t, { setup: e })
  ) : e;
}
function So(e) {
  e.ids = [e.ids[0] + e.ids[2]++ + "-", 0, 0];
}
function $r(e, t) {
  let n;
  return !!((n = Object.getOwnPropertyDescriptor(e, t)) && !n.configurable);
}
const Jn = /* @__PURE__ */ new WeakMap();
function fn(e, t, n, s, r = !1) {
  if (B(e)) {
    e.forEach(
      (O, C) => fn(
        O,
        t && (B(t) ? t[C] : t),
        n,
        s,
        r
      )
    );
    return;
  }
  if (dn(s) && !r) {
    s.shapeFlag & 512 && s.type.__asyncResolved && s.component.subTree.component && fn(e, t, n, s.component.subTree);
    return;
  }
  const i = s.shapeFlag & 4 ? _r(s.component) : s.el, o = r ? null : i, { i: l, r: c } = e, f = t && t.r, a = l.refs === ie ? l.refs = {} : l.refs, d = l.setupState, y = /* @__PURE__ */ J(d), S = d === ie ? Ii : (O) => $r(a, O) ? !1 : Z(y, O), N = (O, C) => !(C && $r(a, C));
  if (f != null && f !== c) {
    if (Hr(t), ue(f))
      a[f] = null, S(f) && (d[f] = null);
    else if (/* @__PURE__ */ oe(f)) {
      const O = t;
      N(f, O.k) && (f.value = null), O.k && (a[O.k] = null);
    }
  }
  if (H(c))
    Rn(c, l, 12, [o, a]);
  else {
    const O = ue(c), C = /* @__PURE__ */ oe(c);
    if (O || C) {
      const g = () => {
        if (e.f) {
          const R = O ? S(c) ? d[c] : a[c] : N() || !e.k ? c.value : a[e.k];
          if (r)
            B(R) && lr(R, i);
          else if (B(R))
            R.includes(i) || R.push(i);
          else if (O)
            a[c] = [i], S(c) && (d[c] = a[c]);
          else {
            const P = [i];
            N(c, e.k) && (c.value = P), e.k && (a[e.k] = P);
          }
        } else O ? (a[c] = o, S(c) && (d[c] = o)) : C && (N(c, e.k) && (c.value = o), e.k && (a[e.k] = o));
      };
      if (o) {
        const R = () => {
          g(), Jn.delete(e);
        };
        R.id = -1, Jn.set(e, R), Ce(R, n);
      } else
        Hr(e), g();
    }
  }
}
function Hr(e) {
  const t = Jn.get(e);
  t && (t.flags |= 8, Jn.delete(e));
}
os().requestIdleCallback;
os().cancelIdleCallback;
const dn = (e) => !!e.type.__asyncLoader, pr = (e) => e.type.__isKeepAlive;
function Fc(e, t) {
  Eo(e, "a", t);
}
function Ic(e, t) {
  Eo(e, "da", t);
}
function Eo(e, t, n = Ae) {
  const s = e.__wdc || (e.__wdc = () => {
    let r = n;
    for (; r; ) {
      if (r.isDeactivated)
        return;
      r = r.parent;
    }
    return e();
  });
  if (_s(t, s, n), n) {
    let r = n.parent;
    for (; r && r.parent; )
      pr(r.parent.vnode) && Lc(s, t, n, r), r = r.parent;
  }
}
function Lc(e, t, n, s) {
  const r = _s(
    t,
    e,
    s,
    !0
    /* prepend */
  );
  Oo(() => {
    lr(s[t], r);
  }, n);
}
function _s(e, t, n = Ae, s = !1) {
  if (n) {
    const r = n[e] || (n[e] = []), i = t.__weh || (t.__weh = (...o) => {
      lt();
      const l = xn(n), c = He(t, n, e, o);
      return l(), ct(), c;
    });
    return s ? r.unshift(i) : r.push(i), i;
  }
}
const ft = (e) => (t, n = Ae) => {
  (!wn || e === "sp") && _s(e, (...s) => t(...s), n);
}, jc = ft("bm"), gr = ft("m"), Uc = ft(
  "bu"
), Mc = ft("u"), Bc = ft(
  "bum"
), Oo = ft("um"), $c = ft(
  "sp"
), Hc = ft("rtg"), kc = ft("rtc");
function qc(e, t = Ae) {
  _s("ec", e, t);
}
const Wc = /* @__PURE__ */ Symbol.for("v-ndc");
function Vc(e, t, n, s) {
  let r;
  const i = n, o = B(e);
  if (o || ue(e)) {
    const l = o && /* @__PURE__ */ tt(e);
    let c = !1, f = !1;
    l && (c = !/* @__PURE__ */ Le(e), f = /* @__PURE__ */ at(e), e = fs(e)), r = new Array(e.length);
    for (let a = 0, d = e.length; a < d; a++)
      r[a] = t(
        c ? f ? Vt($e(e[a])) : $e(e[a]) : e[a],
        a,
        void 0,
        i
      );
  } else if (typeof e == "number") {
    r = new Array(e);
    for (let l = 0; l < e; l++)
      r[l] = t(l + 1, l, void 0, i);
  } else if (Q(e))
    if (e[Symbol.iterator])
      r = Array.from(
        e,
        (l, c) => t(l, c, void 0, i)
      );
    else {
      const l = Object.keys(e);
      r = new Array(l.length);
      for (let c = 0, f = l.length; c < f; c++) {
        const a = l[c];
        r[c] = t(e[a], a, c, i);
      }
    }
  else
    r = [];
  return r;
}
const Gs = (e) => e ? Wo(e) ? _r(e) : Gs(e.parent) : null, hn = (
  // Move PURE marker to new line to workaround compiler discarding it
  // due to type annotation
  /* @__PURE__ */ _e(/* @__PURE__ */ Object.create(null), {
    $: (e) => e,
    $el: (e) => e.vnode.el,
    $data: (e) => e.data,
    $props: (e) => e.props,
    $attrs: (e) => e.attrs,
    $slots: (e) => e.slots,
    $refs: (e) => e.refs,
    $parent: (e) => Gs(e.parent),
    $root: (e) => Gs(e.root),
    $host: (e) => e.ce,
    $emit: (e) => e.emit,
    $options: (e) => xo(e),
    $forceUpdate: (e) => e.f || (e.f = () => {
      dr(e.update);
    }),
    $nextTick: (e) => e.n || (e.n = ys.bind(e.proxy)),
    $watch: (e) => Cc.bind(e)
  })
), Fs = (e, t) => e !== ie && !e.__isScriptSetup && Z(e, t), zc = {
  get({ _: e }, t) {
    if (t === "__v_skip")
      return !0;
    const { ctx: n, setupState: s, data: r, props: i, accessCache: o, type: l, appContext: c } = e;
    if (t[0] !== "$") {
      const y = o[t];
      if (y !== void 0)
        switch (y) {
          case 1:
            return s[t];
          case 2:
            return r[t];
          case 4:
            return n[t];
          case 3:
            return i[t];
        }
      else {
        if (Fs(s, t))
          return o[t] = 1, s[t];
        if (r !== ie && Z(r, t))
          return o[t] = 2, r[t];
        if (Z(i, t))
          return o[t] = 3, i[t];
        if (n !== ie && Z(n, t))
          return o[t] = 4, n[t];
        Ys && (o[t] = 0);
      }
    }
    const f = hn[t];
    let a, d;
    if (f)
      return t === "$attrs" && Oe(e.attrs, "get", ""), f(e);
    if (
      // css module (injected by vue-loader)
      (a = l.__cssModules) && (a = a[t])
    )
      return a;
    if (n !== ie && Z(n, t))
      return o[t] = 4, n[t];
    if (
      // global properties
      d = c.config.globalProperties, Z(d, t)
    )
      return d[t];
  },
  set({ _: e }, t, n) {
    const { data: s, setupState: r, ctx: i } = e;
    return Fs(r, t) ? (r[t] = n, !0) : s !== ie && Z(s, t) ? (s[t] = n, !0) : Z(e.props, t) || t[0] === "$" && t.slice(1) in e ? !1 : (i[t] = n, !0);
  },
  has({
    _: { data: e, setupState: t, accessCache: n, ctx: s, appContext: r, props: i, type: o }
  }, l) {
    let c;
    return !!(n[l] || e !== ie && l[0] !== "$" && Z(e, l) || Fs(t, l) || Z(i, l) || Z(s, l) || Z(hn, l) || Z(r.config.globalProperties, l) || (c = o.__cssModules) && c[l]);
  },
  defineProperty(e, t, n) {
    return n.get != null ? e._.accessCache[t] = 0 : Z(n, "value") && this.set(e, t, n.value, null), Reflect.defineProperty(e, t, n);
  }
};
function kr(e) {
  return B(e) ? e.reduce(
    (t, n) => (t[n] = null, t),
    {}
  ) : e;
}
let Ys = !0;
function Kc(e) {
  const t = xo(e), n = e.proxy, s = e.ctx;
  Ys = !1, t.beforeCreate && qr(t.beforeCreate, e, "bc");
  const {
    // state
    data: r,
    computed: i,
    methods: o,
    watch: l,
    provide: c,
    inject: f,
    // lifecycle
    created: a,
    beforeMount: d,
    mounted: y,
    beforeUpdate: S,
    updated: N,
    activated: O,
    deactivated: C,
    beforeDestroy: g,
    beforeUnmount: R,
    destroyed: P,
    unmounted: v,
    render: j,
    renderTracked: X,
    renderTriggered: W,
    errorCaptured: M,
    serverPrefetch: k,
    // public API
    expose: G,
    inheritAttrs: le,
    // assets
    components: de,
    directives: Te,
    filters: U
  } = t;
  if (f && Jc(f, s, null), o)
    for (const q in o) {
      const Y = o[q];
      H(Y) && (s[q] = Y.bind(n));
    }
  if (r) {
    const q = r.call(n, n);
    Q(q) && (e.data = /* @__PURE__ */ hs(q));
  }
  if (Ys = !0, i)
    for (const q in i) {
      const Y = i[q], nt = H(Y) ? Y.bind(n, n) : H(Y.get) ? Y.get.bind(n, n) : et, St = !H(Y) && H(Y.set) ? Y.set.bind(n) : et, we = _t({
        get: nt,
        set: St
      });
      Object.defineProperty(s, q, {
        enumerable: !0,
        configurable: !0,
        get: () => we.value,
        set: (ee) => we.value = ee
      });
    }
  if (l)
    for (const q in l)
      Ro(l[q], s, n, q);
  if (c) {
    const q = H(c) ? c.call(n) : c;
    Reflect.ownKeys(q).forEach((Y) => {
      xc(Y, q[Y]);
    });
  }
  a && qr(a, e, "c");
  function V(q, Y) {
    B(Y) ? Y.forEach((nt) => q(nt.bind(n))) : Y && q(Y.bind(n));
  }
  if (V(jc, d), V(gr, y), V(Uc, S), V(Mc, N), V(Fc, O), V(Ic, C), V(qc, M), V(kc, X), V(Hc, W), V(Bc, R), V(Oo, v), V($c, k), B(G))
    if (G.length) {
      const q = e.exposed || (e.exposed = {});
      G.forEach((Y) => {
        Object.defineProperty(q, Y, {
          get: () => n[Y],
          set: (nt) => n[Y] = nt,
          enumerable: !0
        });
      });
    } else e.exposed || (e.exposed = {});
  j && e.render === et && (e.render = j), le != null && (e.inheritAttrs = le), de && (e.components = de), Te && (e.directives = Te), k && So(e);
}
function Jc(e, t, n = et) {
  B(e) && (e = Zs(e));
  for (const s in e) {
    const r = e[s];
    let i;
    Q(r) ? "default" in r ? i = un(
      r.from || s,
      r.default,
      !0
    ) : i = un(r.from || s) : i = un(r), /* @__PURE__ */ oe(i) ? Object.defineProperty(t, s, {
      enumerable: !0,
      configurable: !0,
      get: () => i.value,
      set: (o) => i.value = o
    }) : t[s] = i;
  }
}
function qr(e, t, n) {
  He(
    B(e) ? e.map((s) => s.bind(t.proxy)) : e.bind(t.proxy),
    t,
    n
  );
}
function Ro(e, t, n, s) {
  let r = s.includes(".") ? _o(n, s) : () => n[s];
  if (ue(e)) {
    const i = t[e];
    H(i) && Pt(r, i);
  } else if (H(e))
    Pt(r, e.bind(n));
  else if (Q(e))
    if (B(e))
      e.forEach((i) => Ro(i, t, n, s));
    else {
      const i = H(e.handler) ? e.handler.bind(n) : t[e.handler];
      H(i) && Pt(r, i, e);
    }
}
function xo(e) {
  const t = e.type, { mixins: n, extends: s } = t, {
    mixins: r,
    optionsCache: i,
    config: { optionMergeStrategies: o }
  } = e.appContext, l = i.get(t);
  let c;
  return l ? c = l : !r.length && !n && !s ? c = t : (c = {}, r.length && r.forEach(
    (f) => Xn(c, f, o, !0)
  ), Xn(c, t, o)), Q(t) && i.set(t, c), c;
}
function Xn(e, t, n, s = !1) {
  const { mixins: r, extends: i } = t;
  i && Xn(e, i, n, !0), r && r.forEach(
    (o) => Xn(e, o, n, !0)
  );
  for (const o in t)
    if (!(s && o === "expose")) {
      const l = Xc[o] || n && n[o];
      e[o] = l ? l(e[o], t[o]) : t[o];
    }
  return e;
}
const Xc = {
  data: Wr,
  props: Vr,
  emits: Vr,
  // objects
  methods: sn,
  computed: sn,
  // lifecycle
  beforeCreate: xe,
  created: xe,
  beforeMount: xe,
  mounted: xe,
  beforeUpdate: xe,
  updated: xe,
  beforeDestroy: xe,
  beforeUnmount: xe,
  destroyed: xe,
  unmounted: xe,
  activated: xe,
  deactivated: xe,
  errorCaptured: xe,
  serverPrefetch: xe,
  // assets
  components: sn,
  directives: sn,
  // watch
  watch: Yc,
  // provide / inject
  provide: Wr,
  inject: Gc
};
function Wr(e, t) {
  return t ? e ? function() {
    return _e(
      H(e) ? e.call(this, this) : e,
      H(t) ? t.call(this, this) : t
    );
  } : t : e;
}
function Gc(e, t) {
  return sn(Zs(e), Zs(t));
}
function Zs(e) {
  if (B(e)) {
    const t = {};
    for (let n = 0; n < e.length; n++)
      t[e[n]] = e[n];
    return t;
  }
  return e;
}
function xe(e, t) {
  return e ? [...new Set([].concat(e, t))] : t;
}
function sn(e, t) {
  return e ? _e(/* @__PURE__ */ Object.create(null), e, t) : t;
}
function Vr(e, t) {
  return e ? B(e) && B(t) ? [.../* @__PURE__ */ new Set([...e, ...t])] : _e(
    /* @__PURE__ */ Object.create(null),
    kr(e),
    kr(t ?? {})
  ) : t;
}
function Yc(e, t) {
  if (!e) return t;
  if (!t) return e;
  const n = _e(/* @__PURE__ */ Object.create(null), e);
  for (const s in t)
    n[s] = xe(e[s], t[s]);
  return n;
}
function vo() {
  return {
    app: null,
    config: {
      isNativeTag: Ii,
      performance: !1,
      globalProperties: {},
      optionMergeStrategies: {},
      errorHandler: void 0,
      warnHandler: void 0,
      compilerOptions: {}
    },
    mixins: [],
    components: {},
    directives: {},
    provides: /* @__PURE__ */ Object.create(null),
    optionsCache: /* @__PURE__ */ new WeakMap(),
    propsCache: /* @__PURE__ */ new WeakMap(),
    emitsCache: /* @__PURE__ */ new WeakMap()
  };
}
let Zc = 0;
function Qc(e, t) {
  return function(s, r = null) {
    H(s) || (s = _e({}, s)), r != null && !Q(r) && (r = null);
    const i = vo(), o = /* @__PURE__ */ new WeakSet(), l = [];
    let c = !1;
    const f = i.app = {
      _uid: Zc++,
      _component: s,
      _props: r,
      _container: null,
      _context: i,
      _instance: null,
      version: Da,
      get config() {
        return i.config;
      },
      set config(a) {
      },
      use(a, ...d) {
        return o.has(a) || (a && H(a.install) ? (o.add(a), a.install(f, ...d)) : H(a) && (o.add(a), a(f, ...d))), f;
      },
      mixin(a) {
        return i.mixins.includes(a) || i.mixins.push(a), f;
      },
      component(a, d) {
        return d ? (i.components[a] = d, f) : i.components[a];
      },
      directive(a, d) {
        return d ? (i.directives[a] = d, f) : i.directives[a];
      },
      mount(a, d, y) {
        if (!c) {
          const S = f._ceVNode || Ie(s, r);
          return S.appContext = i, y === !0 ? y = "svg" : y === !1 && (y = void 0), e(S, a, y), c = !0, f._container = a, a.__vue_app__ = f, _r(S.component);
        }
      },
      onUnmount(a) {
        l.push(a);
      },
      unmount() {
        c && (He(
          l,
          f._instance,
          16
        ), e(null, f._container), delete f._container.__vue_app__);
      },
      provide(a, d) {
        return i.provides[a] = d, f;
      },
      runWithContext(a) {
        const d = Dt;
        Dt = f;
        try {
          return a();
        } finally {
          Dt = d;
        }
      }
    };
    return f;
  };
}
let Dt = null;
const ea = (e, t) => t === "modelValue" || t === "model-value" ? e.modelModifiers : e[`${t}Modifiers`] || e[`${Me(t)}Modifiers`] || e[`${Ut(t)}Modifiers`];
function ta(e, t, ...n) {
  if (e.isUnmounted) return;
  const s = e.vnode.props || ie;
  let r = n;
  const i = t.startsWith("update:"), o = i && ea(s, t.slice(7));
  o && (o.trim && (r = n.map((a) => ue(a) ? a.trim() : a)), o.number && (r = r.map(Il)));
  let l, c = s[l = vs(t)] || // also try camelCase event handler (#2249)
  s[l = vs(Me(t))];
  !c && i && (c = s[l = vs(Ut(t))]), c && He(
    c,
    e,
    6,
    r
  );
  const f = s[l + "Once"];
  if (f) {
    if (!e.emitted)
      e.emitted = {};
    else if (e.emitted[l])
      return;
    e.emitted[l] = !0, He(
      f,
      e,
      6,
      r
    );
  }
}
const na = /* @__PURE__ */ new WeakMap();
function Ao(e, t, n = !1) {
  const s = n ? na : t.emitsCache, r = s.get(e);
  if (r !== void 0)
    return r;
  const i = e.emits;
  let o = {}, l = !1;
  if (!H(e)) {
    const c = (f) => {
      const a = Ao(f, t, !0);
      a && (l = !0, _e(o, a));
    };
    !n && t.mixins.length && t.mixins.forEach(c), e.extends && c(e.extends), e.mixins && e.mixins.forEach(c);
  }
  return !i && !l ? (Q(e) && s.set(e, null), null) : (B(i) ? i.forEach((c) => o[c] = null) : _e(o, i), Q(e) && s.set(e, o), o);
}
function ws(e, t) {
  return !e || !ns(t) ? !1 : (t = t.slice(2), t = t === "Once" ? t : t.replace(/Once$/, ""), Z(e, t[0].toLowerCase() + t.slice(1)) || Z(e, Ut(t)) || Z(e, t));
}
function zr(e) {
  const {
    type: t,
    vnode: n,
    proxy: s,
    withProxy: r,
    propsOptions: [i],
    slots: o,
    attrs: l,
    emit: c,
    render: f,
    renderCache: a,
    props: d,
    data: y,
    setupState: S,
    ctx: N,
    inheritAttrs: O
  } = e, C = Kn(e);
  let g, R;
  try {
    if (n.shapeFlag & 4) {
      const v = r || s, j = v;
      g = Ye(
        f.call(
          j,
          v,
          a,
          d,
          S,
          y,
          N
        )
      ), R = l;
    } else {
      const v = t;
      g = Ye(
        v.length > 1 ? v(
          d,
          { attrs: l, slots: o, emit: c }
        ) : v(
          d,
          null
        )
      ), R = t.props ? l : sa(l);
    }
  } catch (v) {
    Nt.length = 0, ms(v, e, 1), g = Ie(ut);
  }
  let P = g;
  if (R && O !== !1) {
    const v = Object.keys(R), { shapeFlag: j } = P;
    v.length && j & 7 && (i && v.some(ss) && (R = ra(
      R,
      i
    )), P = Kt(P, R, !1, !0));
  }
  if (n.dirs && (P = Kt(P, null, !1, !0), P.dirs = P.dirs ? P.dirs.concat(n.dirs) : n.dirs), n.transition) {
    const v = bs(P.type) && wo(P) || P;
    hr(v, n.transition);
  }
  return g = P, Kn(C), g;
}
const sa = (e) => {
  let t;
  for (const n in e)
    (n === "class" || n === "style" || ns(n)) && ((t || (t = {}))[n] = e[n]);
  return t;
}, ra = (e, t) => {
  const n = {};
  for (const s in e)
    (!ss(s) || !(s.slice(9) in t)) && (n[s] = e[s]);
  return n;
};
function ia(e, t, n) {
  const { props: s, children: r, component: i } = e, { props: o, children: l, patchFlag: c } = t, f = i.emitsOptions;
  if (t.dirs || t.transition)
    return !0;
  if (n && c >= 0) {
    if (c & 1024)
      return !0;
    if (c & 16)
      return s ? Kr(s, o, f) : !!o;
    if (c & 8) {
      const a = t.dynamicProps;
      for (let d = 0; d < a.length; d++) {
        const y = a[d];
        if (To(o, s, y) && !ws(f, y))
          return !0;
      }
    }
  } else
    return (r || l) && (!l || !l.$stable) ? !0 : s === o ? !1 : s ? o ? Kr(s, o, f) : !0 : !!o;
  return !1;
}
function Kr(e, t, n) {
  const s = Object.keys(t);
  if (s.length !== Object.keys(e).length)
    return !0;
  for (let r = 0; r < s.length; r++) {
    const i = s[r];
    if (To(t, e, i) && !ws(n, i))
      return !0;
  }
  return !1;
}
function To(e, t, n) {
  const s = e[n], r = t[n];
  return n === "style" && Q(s) && Q(r) ? !as(s, r) : s !== r;
}
function oa({ vnode: e, parent: t, suspense: n }, s) {
  for (; t; ) {
    const r = t.subTree;
    if (r.suspense && r.suspense.activeBranch === e && (r.suspense.vnode.el = r.el = s, e = r), r === e)
      (e = t.vnode).el = s, t = t.parent;
    else
      break;
  }
  n && n.activeBranch === e && (n.vnode.el = s);
}
const Co = {}, Po = () => Object.create(Co), Do = (e) => Object.getPrototypeOf(e) === Co;
function la(e, t, n, s = !1) {
  const r = {}, i = Po();
  e.propsDefaults = /* @__PURE__ */ Object.create(null), No(e, t, r, i);
  for (const o in e.propsOptions[0])
    o in r || (r[o] = void 0);
  n ? e.props = s ? r : /* @__PURE__ */ lc(r) : e.type.props ? e.props = r : e.props = i, e.attrs = i;
}
function ca(e, t, n, s) {
  const {
    props: r,
    attrs: i,
    vnode: { patchFlag: o }
  } = e, l = /* @__PURE__ */ J(r), [c] = e.propsOptions;
  let f = !1;
  if (
    // always force full diff in dev
    // - #1942 if hmr is enabled with sfc component
    // - vite#872 non-sfc component used by sfc component
    (s || o > 0) && !(o & 16)
  ) {
    if (o & 8) {
      const a = e.vnode.dynamicProps;
      for (let d = 0; d < a.length; d++) {
        let y = a[d];
        if (ws(e.emitsOptions, y))
          continue;
        const S = t[y];
        if (c)
          if (Z(i, y))
            S !== i[y] && (i[y] = S, f = !0);
          else {
            const N = Me(y);
            r[N] = Qs(
              c,
              l,
              N,
              S,
              e,
              !1
            );
          }
        else
          S !== i[y] && (i[y] = S, f = !0);
      }
    }
  } else {
    No(e, t, r, i) && (f = !0);
    let a;
    for (const d in l)
      (!t || // for camelCase
      !Z(t, d) && // it's possible the original props was passed in as kebab-case
      // and converted to camelCase (#955)
      ((a = Ut(d)) === d || !Z(t, a))) && (c ? n && // for camelCase
      (n[d] !== void 0 || // for kebab-case
      n[a] !== void 0) && (r[d] = Qs(
        c,
        l,
        d,
        void 0,
        e,
        !0
      )) : delete r[d]);
    if (i !== l)
      for (const d in i)
        (!t || !Z(t, d)) && (delete i[d], f = !0);
  }
  f && ot(e.attrs, "set", "");
}
function No(e, t, n, s) {
  const [r, i] = e.propsOptions;
  let o = !1, l;
  if (t)
    for (let c in t) {
      if (ln(c))
        continue;
      const f = t[c];
      let a;
      r && Z(r, a = Me(c)) ? !i || !i.includes(a) ? n[a] = f : (l || (l = {}))[a] = f : ws(e.emitsOptions, c) || (!(c in s) || f !== s[c]) && (s[c] = f, o = !0);
    }
  if (i) {
    const c = /* @__PURE__ */ J(n), f = l || ie;
    for (let a = 0; a < i.length; a++) {
      const d = i[a];
      n[d] = Qs(
        r,
        c,
        d,
        f[d],
        e,
        !Z(f, d)
      );
    }
  }
  return o;
}
function Qs(e, t, n, s, r, i) {
  const o = e[n];
  if (o != null) {
    const l = Z(o, "default");
    if (l && s === void 0) {
      const c = o.default;
      if (o.type !== Function && !o.skipFactory && H(c)) {
        const { propsDefaults: f } = r;
        if (n in f)
          s = f[n];
        else {
          const a = xn(r);
          s = f[n] = c.call(
            null,
            t
          ), a();
        }
      } else
        s = c;
      r.ce && r.ce._setProp(n, s);
    }
    o[
      0
      /* shouldCast */
    ] && (i && !l ? s = !1 : o[
      1
      /* shouldCastTrue */
    ] && (s === "" || s === Ut(n)) && (s = !0));
  }
  return s;
}
const aa = /* @__PURE__ */ new WeakMap();
function Fo(e, t, n = !1) {
  const s = n ? aa : t.propsCache, r = s.get(e);
  if (r)
    return r;
  const i = e.props, o = {}, l = [];
  let c = !1;
  if (!H(e)) {
    const a = (d) => {
      c = !0;
      const [y, S] = Fo(d, t, !0);
      _e(o, y), S && l.push(...S);
    };
    !n && t.mixins.length && t.mixins.forEach(a), e.extends && a(e.extends), e.mixins && e.mixins.forEach(a);
  }
  if (!i && !c)
    return Q(e) && s.set(e, kt), kt;
  if (B(i))
    for (let a = 0; a < i.length; a++) {
      const d = Me(i[a]);
      Jr(d) && (o[d] = ie);
    }
  else if (i)
    for (const a in i) {
      const d = Me(a);
      if (Jr(d)) {
        const y = i[a], S = o[d] = B(y) || H(y) ? { type: y } : _e({}, y), N = S.type;
        let O = !1, C = !0;
        if (B(N))
          for (let g = 0; g < N.length; ++g) {
            const R = N[g], P = H(R) && R.name;
            if (P === "Boolean") {
              O = !0;
              break;
            } else P === "String" && (C = !1);
          }
        else
          O = H(N) && N.name === "Boolean";
        S[
          0
          /* shouldCast */
        ] = O, S[
          1
          /* shouldCastTrue */
        ] = C, (O || Z(S, "default")) && l.push(d);
      }
    }
  const f = [o, l];
  return Q(e) && s.set(e, f), f;
}
function Jr(e) {
  return e[0] !== "$" && !ln(e);
}
const mr = (e) => e === "_" || e === "_ctx" || e === "$stable", yr = (e) => B(e) ? e.map(Ye) : [Ye(e)], ua = (e, t, n) => {
  if (t._n)
    return t;
  const s = Rc((...r) => yr(t(...r)), n);
  return s._c = !1, s;
}, Io = (e, t, n) => {
  const s = e._ctx;
  for (const r in e) {
    if (mr(r)) continue;
    const i = e[r];
    if (H(i))
      t[r] = ua(r, i, s);
    else if (i != null) {
      const o = yr(i);
      t[r] = () => o;
    }
  }
}, Lo = (e, t) => {
  const n = yr(t);
  e.slots.default = () => n;
}, jo = (e, t, n) => {
  for (const s in t)
    (n || !mr(s)) && (e[s] = t[s]);
}, fa = (e, t, n) => {
  const s = e.slots = Po();
  if (e.vnode.shapeFlag & 32) {
    const r = t._;
    r ? (jo(s, t, n), n && Bi(s, "_", r, !0)) : Io(t, s);
  } else t && Lo(e, t);
}, da = (e, t, n) => {
  const { vnode: s, slots: r } = e;
  let i = !0, o = ie;
  if (s.shapeFlag & 32) {
    const l = t._;
    l ? n && l === 1 ? i = !1 : jo(r, t, n) : (i = !t.$stable, Io(t, r)), o = t;
  } else t && (Lo(e, t), o = { default: 1 });
  if (i)
    for (const l in r)
      !mr(l) && o[l] == null && delete r[l];
}, Ce = ya;
function ha(e) {
  return pa(e);
}
function pa(e, t) {
  const n = os();
  n.__VUE__ = !0;
  const {
    insert: s,
    remove: r,
    patchProp: i,
    createElement: o,
    createText: l,
    createComment: c,
    setText: f,
    setElementText: a,
    parentNode: d,
    nextSibling: y,
    setScopeId: S = et,
    insertStaticContent: N
  } = e, O = (u, p, m, x = null, E = null, _ = null, b = void 0, A = null, T = !!p.dynamicChildren) => {
    if (u === p)
      return;
    u && !Zt(u, p) && (x = z(u), ee(u, E, _, !0), u = null), p.patchFlag === -2 && (T = !1, p.dynamicChildren = null);
    const { type: w, ref: L, shapeFlag: F } = p;
    switch (w) {
      case Ss:
        C(u, p, m, x);
        break;
      case ut:
        g(u, p, m, x);
        break;
      case Ls:
        u == null && R(p, m, x, b);
        break;
      case Pe:
        de(
          u,
          p,
          m,
          x,
          E,
          _,
          b,
          A,
          T
        );
        break;
      default:
        F & 1 ? j(
          u,
          p,
          m,
          x,
          E,
          _,
          b,
          A,
          T
        ) : F & 6 ? Te(
          u,
          p,
          m,
          x,
          E,
          _,
          b,
          A,
          T
        ) : (F & 64 || F & 128) && w.process(
          u,
          p,
          m,
          x,
          E,
          _,
          b,
          A,
          T,
          pt
        );
    }
    L != null && E ? fn(L, u && u.ref, _, p || u, !p) : L == null && u && u.ref != null && fn(u.ref, null, _, u, !0);
  }, C = (u, p, m, x) => {
    if (u == null)
      s(
        p.el = l(p.children),
        m,
        x
      );
    else {
      const E = p.el = u.el;
      p.children !== u.children && f(E, p.children);
    }
  }, g = (u, p, m, x) => {
    u == null ? s(
      p.el = c(p.children || ""),
      m,
      x
    ) : p.el = u.el;
  }, R = (u, p, m, x) => {
    [u.el, u.anchor] = N(
      u.children,
      p,
      m,
      x,
      u.el,
      u.anchor
    );
  }, P = ({ el: u, anchor: p }, m, x) => {
    let E;
    for (; u && u !== p; )
      E = y(u), s(u, m, x), u = E;
    s(p, m, x);
  }, v = ({ el: u, anchor: p }) => {
    let m;
    for (; u && u !== p; )
      m = y(u), r(u), u = m;
    r(p);
  }, j = (u, p, m, x, E, _, b, A, T) => {
    if (p.type === "svg" ? b = "svg" : p.type === "math" && (b = "mathml"), u == null)
      X(
        p,
        m,
        x,
        E,
        _,
        b,
        A,
        T
      );
    else {
      const w = u.el && u.el._isVueCE ? u.el : null;
      try {
        w && w._beginPatch(), k(
          u,
          p,
          E,
          _,
          b,
          A,
          T
        );
      } finally {
        w && w._endPatch();
      }
    }
  }, X = (u, p, m, x, E, _, b, A) => {
    let T, w;
    const { props: L, shapeFlag: F, transition: I, dirs: $ } = u;
    if (T = u.el = o(
      u.type,
      _,
      L && L.is,
      L
    ), F & 8 ? a(T, u.children) : F & 16 && M(
      u.children,
      T,
      null,
      x,
      E,
      Is(u, _),
      b,
      A
    ), $ && Rt(u, null, x, "created"), W(T, u, u.scopeId, b, x), L) {
      for (const se in L)
        se !== "value" && !ln(se) && i(T, se, null, L[se], _, x);
      "value" in L && i(T, "value", null, L.value, _), (w = L.onVnodeBeforeMount) && Ke(w, x, u);
    }
    $ && Rt(u, null, x, "beforeMount");
    const K = ga(E, I);
    K && I.beforeEnter(T), s(T, p, m), ((w = L && L.onVnodeMounted) || K || $) && Ce(() => {
      w && Ke(w, x, u), K && I.enter(T), $ && Rt(u, null, x, "mounted");
    }, E);
  }, W = (u, p, m, x, E) => {
    if (m && S(u, m), x)
      for (let _ = 0; _ < x.length; _++)
        S(u, x[_]);
    if (E) {
      let _ = E.subTree;
      if (p === _ || $o(_.type) && (_.ssContent === p || _.ssFallback === p)) {
        const b = E.vnode;
        W(
          u,
          b,
          b.scopeId,
          b.slotScopeIds,
          E.parent
        );
      }
    }
  }, M = (u, p, m, x, E, _, b, A, T = 0) => {
    for (let w = T; w < u.length; w++) {
      const L = u[w] = A ? it(u[w]) : Ye(u[w]);
      O(
        null,
        L,
        p,
        m,
        x,
        E,
        _,
        b,
        A
      );
    }
  }, k = (u, p, m, x, E, _, b) => {
    const A = p.el = u.el;
    let { patchFlag: T, dynamicChildren: w, dirs: L } = p;
    T |= u.patchFlag & 16;
    const F = u.props || ie, I = p.props || ie;
    let $;
    if (m && xt(m, !1), ($ = I.onVnodeBeforeUpdate) && Ke($, m, p, u), L && Rt(p, u, m, "beforeUpdate"), m && xt(m, !0), // #6385 the old vnode may be a user-wrapped non-isomorphic block
    // Force full diff when block metadata is unstable.
    w && (!u.dynamicChildren || u.dynamicChildren.length !== w.length) && (T = 0, b = !1, w = null), (F.innerHTML && I.innerHTML == null || F.textContent && I.textContent == null) && a(A, ""), w ? G(
      u.dynamicChildren,
      w,
      A,
      m,
      x,
      Is(p, E),
      _
    ) : b || Y(
      u,
      p,
      A,
      null,
      m,
      x,
      Is(p, E),
      _,
      !1
    ), T > 0) {
      if (T & 16)
        le(A, F, I, m, E);
      else if (T & 2 && F.class !== I.class && i(A, "class", null, I.class, E), T & 4 && i(A, "style", F.style, I.style, E), T & 8) {
        const K = p.dynamicProps;
        for (let se = 0; se < K.length; se++) {
          const te = K[se], pe = F[te], be = I[te];
          (be !== pe || te === "value") && i(A, te, pe, be, E, m);
        }
      }
      T & 1 && u.children !== p.children && a(A, p.children);
    } else !b && w == null && le(A, F, I, m, E);
    (($ = I.onVnodeUpdated) || L) && Ce(() => {
      $ && Ke($, m, p, u), L && Rt(p, u, m, "updated");
    }, x);
  }, G = (u, p, m, x, E, _, b) => {
    for (let A = 0; A < p.length; A++) {
      const T = u[A], w = p[A], L = (
        // oldVNode may be an errored async setup() component inside Suspense
        // which will not have a mounted element
        T.el && // - In the case of a Fragment, we need to provide the actual parent
        // of the Fragment itself so it can move its children.
        (T.type === Pe || // - In the case of different nodes, there is going to be a replacement
        // which also requires the correct parent container
        !Zt(T, w) || // - In the case of a component, it could contain anything.
        T.shapeFlag & 198) ? d(T.el) : (
          // In other cases, the parent container is not actually used so we
          // just pass the block element here to avoid a DOM parentNode call.
          m
        )
      );
      O(
        T,
        w,
        L,
        null,
        x,
        E,
        _,
        b,
        !0
      );
    }
  }, le = (u, p, m, x, E) => {
    if (p !== m) {
      if (p !== ie)
        for (const _ in p)
          !ln(_) && !(_ in m) && i(
            u,
            _,
            p[_],
            null,
            E,
            x
          );
      for (const _ in m) {
        if (ln(_)) continue;
        const b = m[_], A = p[_];
        b !== A && _ !== "value" && i(u, _, A, b, E, x);
      }
      "value" in m && i(u, "value", p.value, m.value, E);
    }
  }, de = (u, p, m, x, E, _, b, A, T) => {
    const w = p.el = u ? u.el : l(""), L = p.anchor = u ? u.anchor : l("");
    let { patchFlag: F, dynamicChildren: I, slotScopeIds: $ } = p;
    $ && (A = A ? A.concat($) : $), u == null ? (s(w, m, x), s(L, m, x), M(
      // #10007
      // such fragment like `<></>` will be compiled into
      // a fragment which doesn't have a children.
      // In this case fallback to an empty array
      p.children || [],
      m,
      L,
      E,
      _,
      b,
      A,
      T
    )) : F > 0 && F & 64 && I && // #2715 the previous fragment could've been a BAILed one as a result
    // of renderSlot() with no valid children
    u.dynamicChildren && u.dynamicChildren.length === I.length ? (G(
      u.dynamicChildren,
      I,
      m,
      E,
      _,
      b,
      A
    ), // #2080 if the stable fragment has a key, it's a <template v-for> that may
    //  get moved around. Make sure all root level vnodes inherit el.
    // #2134 or if it's a component root, it may also get moved around
    // as the component is being moved.
    (p.key != null || E && p === E.subTree) && Uo(
      u,
      p,
      !0
      /* shallow */
    )) : Y(
      u,
      p,
      m,
      L,
      E,
      _,
      b,
      A,
      T
    );
  }, Te = (u, p, m, x, E, _, b, A, T) => {
    p.slotScopeIds = A, u == null ? p.shapeFlag & 512 ? E.ctx.activate(
      p,
      m,
      x,
      b,
      T
    ) : U(
      p,
      m,
      x,
      E,
      _,
      b,
      T
    ) : ne(u, p, T);
  }, U = (u, p, m, x, E, _, b) => {
    const A = u.component = Ra(
      u,
      x,
      E
    );
    if (pr(u) && (A.ctx.renderer = pt), xa(A, !1, b), A.asyncDep) {
      if (E && E.registerDep(A, V, b), !u.el) {
        const T = A.subTree = Ie(ut);
        g(null, T, p, m), u.placeholder = T.el;
      }
    } else
      V(
        A,
        u,
        p,
        m,
        E,
        _,
        b
      );
  }, ne = (u, p, m) => {
    const x = p.component = u.component;
    if (ia(u, p, m))
      if (x.asyncDep && !x.asyncResolved) {
        q(x, p, m);
        return;
      } else
        x.next = p, x.update();
    else
      p.el = u.el, x.vnode = p;
  }, V = (u, p, m, x, E, _, b) => {
    const A = () => {
      if (u.isMounted) {
        let { next: F, bu: I, u: $, parent: K, vnode: se } = u;
        {
          const We = Mo(u);
          if (We) {
            F && (F.el = se.el, q(u, F, b)), We.asyncDep.then(() => {
              Ce(() => {
                u.isUnmounted || w();
              }, E);
            });
            return;
          }
        }
        let te = F, pe;
        xt(u, !1), F ? (F.el = se.el, q(u, F, b)) : F = se, I && As(I), (pe = F.props && F.props.onVnodeBeforeUpdate) && Ke(pe, K, F, se), xt(u, !0);
        const be = zr(u), qe = u.subTree;
        u.subTree = be, O(
          qe,
          be,
          // parent may have changed if it's in a teleport
          d(qe.el),
          // anchor may have changed if it's in a fragment
          z(qe),
          u,
          E,
          _
        ), F.el = be.el, te === null && oa(u, be.el), $ && Ce($, E), (pe = F.props && F.props.onVnodeUpdated) && Ce(
          () => Ke(pe, K, F, se),
          E
        );
      } else {
        let F;
        const { el: I, props: $ } = p, { bm: K, m: se, parent: te, root: pe, type: be } = u, qe = dn(p);
        xt(u, !1), K && As(K), !qe && (F = $ && $.onVnodeBeforeMount) && Ke(F, te, p), xt(u, !0);
        {
          pe.ce && pe.ce._hasShadowRoot() && pe.ce._injectChildStyle(
            be,
            u.parent ? u.parent.type : void 0
          );
          const We = u.subTree = zr(u);
          O(
            null,
            We,
            m,
            x,
            u,
            E,
            _
          ), p.el = We.el;
        }
        if (se && Ce(se, E), !qe && (F = $ && $.onVnodeMounted)) {
          const We = p;
          Ce(
            () => Ke(F, te, We),
            E
          );
        }
        (p.shapeFlag & 256 || te && dn(te.vnode) && te.vnode.shapeFlag & 256) && u.a && Ce(u.a, E), u.isMounted = !0, p = m = x = null;
      }
    };
    u.scope.on();
    const T = u.effect = new zi(A);
    u.scope.off();
    const w = u.update = T.run.bind(T), L = u.job = T.runIfDirty.bind(T);
    L.i = u, L.id = u.uid, T.scheduler = () => dr(L), xt(u, !0), w();
  }, q = (u, p, m) => {
    p.component = u;
    const x = u.vnode.props;
    u.vnode = p, u.next = null, ca(u, p.props, x, m), da(u, p.children, m), lt(), Br(u), ct();
  }, Y = (u, p, m, x, E, _, b, A, T = !1) => {
    const w = u && u.children, L = u ? u.shapeFlag : 0, F = p.children, { patchFlag: I, shapeFlag: $ } = p;
    if (I > 0) {
      if (I & 128) {
        St(
          w,
          F,
          m,
          x,
          E,
          _,
          b,
          A,
          T
        );
        return;
      } else if (I & 256) {
        nt(
          w,
          F,
          m,
          x,
          E,
          _,
          b,
          A,
          T
        );
        return;
      }
    }
    $ & 8 ? (L & 16 && ht(w, E, _), F !== w && a(m, F)) : L & 16 ? $ & 16 ? St(
      w,
      F,
      m,
      x,
      E,
      _,
      b,
      A,
      T
    ) : ht(w, E, _, !0) : (L & 8 && a(m, ""), $ & 16 && M(
      F,
      m,
      x,
      E,
      _,
      b,
      A,
      T
    ));
  }, nt = (u, p, m, x, E, _, b, A, T) => {
    u = u || kt, p = p || kt;
    const w = u.length, L = p.length, F = Math.min(w, L);
    let I;
    for (I = 0; I < F; I++) {
      const $ = p[I] = T ? it(p[I]) : Ye(p[I]);
      O(
        u[I],
        $,
        m,
        null,
        E,
        _,
        b,
        A,
        T
      );
    }
    w > L ? ht(
      u,
      E,
      _,
      !0,
      !1,
      F
    ) : M(
      p,
      m,
      x,
      E,
      _,
      b,
      A,
      T,
      F
    );
  }, St = (u, p, m, x, E, _, b, A, T) => {
    let w = 0;
    const L = p.length;
    let F = u.length - 1, I = L - 1;
    for (; w <= F && w <= I; ) {
      const $ = u[w], K = p[w] = T ? it(p[w]) : Ye(p[w]);
      if (Zt($, K))
        O(
          $,
          K,
          m,
          null,
          E,
          _,
          b,
          A,
          T
        );
      else
        break;
      w++;
    }
    for (; w <= F && w <= I; ) {
      const $ = u[F], K = p[I] = T ? it(p[I]) : Ye(p[I]);
      if (Zt($, K))
        O(
          $,
          K,
          m,
          null,
          E,
          _,
          b,
          A,
          T
        );
      else
        break;
      F--, I--;
    }
    if (w > F) {
      if (w <= I) {
        const $ = I + 1, K = $ < L ? p[$].el : x;
        for (; w <= I; )
          O(
            null,
            p[w] = T ? it(p[w]) : Ye(p[w]),
            m,
            K,
            E,
            _,
            b,
            A,
            T
          ), w++;
      }
    } else if (w > I)
      for (; w <= F; )
        ee(u[w], E, _, !0), w++;
    else {
      const $ = w, K = w, se = /* @__PURE__ */ new Map();
      for (w = K; w <= I; w++) {
        const Ne = p[w] = T ? it(p[w]) : Ye(p[w]);
        Ne.key != null && se.set(Ne.key, w);
      }
      let te, pe = 0;
      const be = I - K + 1;
      let qe = !1, We = 0;
      const Gt = new Array(be);
      for (w = 0; w < be; w++) Gt[w] = 0;
      for (w = $; w <= F; w++) {
        const Ne = u[w];
        if (pe >= be) {
          ee(Ne, E, _, !0);
          continue;
        }
        let Ve;
        if (Ne.key != null)
          Ve = se.get(Ne.key);
        else
          for (te = K; te <= I; te++)
            if (Gt[te - K] === 0 && Zt(Ne, p[te])) {
              Ve = te;
              break;
            }
        Ve === void 0 ? ee(Ne, E, _, !0) : (Gt[Ve - K] = w + 1, Ve >= We ? We = Ve : qe = !0, O(
          Ne,
          p[Ve],
          m,
          null,
          E,
          _,
          b,
          A,
          T
        ), pe++);
      }
      const Dr = qe ? ma(Gt) : kt;
      for (te = Dr.length - 1, w = be - 1; w >= 0; w--) {
        const Ne = K + w, Ve = p[Ne], Nr = p[Ne + 1], Fr = Ne + 1 < L ? (
          // #13559, #14173 fallback to el placeholder for unresolved async component
          Nr.el || Bo(Nr)
        ) : x;
        Gt[w] === 0 ? O(
          null,
          Ve,
          m,
          Fr,
          E,
          _,
          b,
          A,
          T
        ) : qe && (te < 0 || w !== Dr[te] ? we(Ve, m, Fr, 2) : te--);
      }
    }
  }, we = (u, p, m, x, E = null) => {
    const { el: _, type: b, transition: A, children: T, shapeFlag: w } = u;
    if (w & 6) {
      we(u.component.subTree, p, m, x);
      return;
    }
    if (w & 128) {
      u.suspense.move(p, m, x);
      return;
    }
    if (w & 64) {
      b.move(u, p, m, pt);
      return;
    }
    if (b === Pe) {
      s(_, p, m);
      for (let F = 0; F < T.length; F++)
        we(T[F], p, m, x);
      s(u.anchor, p, m);
      return;
    }
    if (b === Ls) {
      P(u, p, m);
      return;
    }
    if (x !== 2 && w & 1 && A)
      if (x === 0)
        A.persisted && !_[Ns] ? s(_, p, m) : (A.beforeEnter(_), s(_, p, m), Ce(() => A.enter(_), E));
      else {
        const { leave: F, delayLeave: I, afterLeave: $ } = A, K = () => {
          u.ctx.isUnmounted ? r(_) : s(_, p, m);
        }, se = () => {
          const te = _._isLeaving || !!_[Ns];
          _._isLeaving && _[Ns](
            !0
            /* cancelled */
          ), A.persisted && !te ? K() : F(_, () => {
            K(), $ && $();
          });
        };
        I ? I(_, K, se) : se();
      }
    else
      s(_, p, m);
  }, ee = (u, p, m, x = !1, E = !1) => {
    const {
      type: _,
      props: b,
      ref: A,
      children: T,
      dynamicChildren: w,
      shapeFlag: L,
      patchFlag: F,
      dirs: I,
      cacheIndex: $,
      memo: K
    } = u;
    if (F === -2 && (E = !1), A != null && (lt(), fn(A, null, m, u, !0), ct()), $ != null && (p.renderCache[$] = void 0), L & 256) {
      p.ctx.deactivate(u);
      return;
    }
    const se = L & 1 && I, te = !dn(u);
    let pe;
    if (te && (pe = b && b.onVnodeBeforeUnmount) && Ke(pe, p, u), L & 6)
      Et(u.component, m, x);
    else {
      if (L & 128) {
        u.suspense.unmount(m, x);
        return;
      }
      se && Rt(u, null, p, "beforeUnmount"), L & 64 ? u.type.remove(
        u,
        p,
        m,
        pt,
        x
      ) : w && // #5154
      // when v-once is used inside a block, setBlockTracking(-1) marks the
      // parent block with hasOnce: true
      // so that it doesn't take the fast path during unmount - otherwise
      // components nested in v-once are never unmounted.
      !w.hasOnce && // #1153: fast path should not be taken for non-stable (v-for) fragments
      (_ !== Pe || F > 0 && F & 64) ? ht(
        w,
        p,
        m,
        !1,
        !0
      ) : (_ === Pe && F & 384 || !E && L & 16) && ht(T, p, m), x && ke(u);
    }
    const be = K != null && $ == null;
    (te && (pe = b && b.onVnodeUnmounted) || se || be) && Ce(() => {
      pe && Ke(pe, p, u), se && Rt(u, null, p, "unmounted"), be && (u.el = null);
    }, m);
  }, ke = (u) => {
    const { type: p, el: m, anchor: x, transition: E } = u;
    if (p === Pe) {
      dt(m, x);
      return;
    }
    if (p === Ls) {
      v(u);
      return;
    }
    const _ = () => {
      r(m), E && !E.persisted && E.afterLeave && E.afterLeave();
    };
    if (u.shapeFlag & 1 && E && !E.persisted) {
      const { leave: b, delayLeave: A } = E, T = () => b(m, _);
      A ? A(u.el, _, T) : T();
    } else
      _();
  }, dt = (u, p) => {
    let m;
    for (; u !== p; )
      m = y(u), r(u), u = m;
    r(p);
  }, Et = (u, p, m) => {
    const { bum: x, scope: E, job: _, subTree: b, um: A, m: T, a: w } = u;
    Xr(T), Xr(w), x && As(x), E.stop(), _ && (_.flags |= 8, ee(b, u, p, m)), A && Ce(A, p), Ce(() => {
      u.isUnmounted = !0;
    }, p);
  }, ht = (u, p, m, x = !1, E = !1, _ = 0) => {
    for (let b = _; b < u.length; b++)
      ee(u[b], p, m, x, E);
  }, z = (u) => {
    if (u.shapeFlag & 6)
      return z(u.component.subTree);
    if (u.shapeFlag & 128)
      return u.suspense.next();
    const p = y(u.anchor || u.el), m = p && p[Pc];
    return m ? y(m) : p;
  };
  let Se = !1;
  const Ot = (u, p, m) => {
    let x;
    u == null ? p._vnode && (ee(p._vnode, null, null, !0), x = p._vnode.component) : O(
      p._vnode || null,
      u,
      p,
      null,
      null,
      null,
      m
    ), p._vnode = u, Se || (Se = !0, Br(x), go(), Se = !1);
  }, pt = {
    p: O,
    um: ee,
    m: we,
    r: ke,
    mt: U,
    mc: M,
    pc: Y,
    pbc: G,
    n: z,
    o: e
  };
  return {
    render: Ot,
    hydrate: void 0,
    createApp: Qc(Ot)
  };
}
function Is({ type: e, props: t }, n) {
  return n === "svg" && e === "foreignObject" || n === "mathml" && e === "annotation-xml" && t && t.encoding && t.encoding.includes("html") ? void 0 : n;
}
function xt({ effect: e, job: t }, n) {
  n ? (e.flags |= 32, t.flags |= 4) : (e.flags &= -33, t.flags &= -5);
}
function ga(e, t) {
  return (!e || e && !e.pendingBranch) && t && !t.persisted;
}
function Uo(e, t, n = !1) {
  const s = e.children, r = t.children;
  if (B(s) && B(r))
    for (let i = 0; i < s.length; i++) {
      const o = s[i];
      let l = r[i];
      l.shapeFlag & 1 && !l.dynamicChildren && ((l.patchFlag <= 0 || l.patchFlag === 32) && (l = r[i] = it(r[i]), l.el = o.el), !n && l.patchFlag !== -2 && Uo(o, l)), l.type === Ss && (l.patchFlag === -1 && (l = r[i] = it(l)), l.el = o.el), l.type === ut && !l.el && (l.el = o.el);
    }
}
function ma(e) {
  const t = e.slice(), n = [0];
  let s, r, i, o, l;
  const c = e.length;
  for (s = 0; s < c; s++) {
    const f = e[s];
    if (f !== 0) {
      if (r = n[n.length - 1], e[r] < f) {
        t[s] = r, n.push(s);
        continue;
      }
      for (i = 0, o = n.length - 1; i < o; )
        l = i + o >> 1, e[n[l]] < f ? i = l + 1 : o = l;
      f < e[n[i]] && (i > 0 && (t[s] = n[i - 1]), n[i] = s);
    }
  }
  for (i = n.length, o = n[i - 1]; i-- > 0; )
    n[i] = o, o = t[o];
  return n;
}
function Mo(e) {
  const t = e.subTree.component;
  if (t)
    return t.asyncDep && !t.asyncResolved ? t : Mo(t);
}
function Xr(e) {
  if (e)
    for (let t = 0; t < e.length; t++)
      e[t].flags |= 8;
}
function Bo(e) {
  if (e.placeholder)
    return e.placeholder;
  const t = e.component;
  return t ? Bo(t.subTree) : null;
}
const $o = (e) => e.__isSuspense;
function ya(e, t) {
  t && t.pendingBranch ? B(e) ? t.effects.push(...e) : t.effects.push(e) : Oc(e);
}
const Pe = /* @__PURE__ */ Symbol.for("v-fgt"), Ss = /* @__PURE__ */ Symbol.for("v-txt"), ut = /* @__PURE__ */ Symbol.for("v-cmt"), Ls = /* @__PURE__ */ Symbol.for("v-stc"), Nt = [];
let Fe = null;
function ae(e = !1) {
  Nt.push(Fe = e ? null : []);
}
function Ho() {
  Nt.pop(), Fe = Nt[Nt.length - 1] || null;
}
let bn = 1;
function Gn(e, t = !1) {
  bn += e, e < 0 && Fe && t && (Fe.hasOnce = !0);
}
function ko(e) {
  return e.dynamicChildren = bn > 0 ? Fe || kt : null, Ho(), bn > 0 && Fe && Fe.push(e), e;
}
function he(e, t, n, s, r, i) {
  return ko(
    ce(
      e,
      t,
      n,
      s,
      r,
      i,
      !0
    )
  );
}
function ba(e, t, n, s, r) {
  return ko(
    Ie(
      e,
      t,
      n,
      s,
      r,
      !0
    )
  );
}
function Yn(e) {
  return e ? e.__v_isVNode === !0 : !1;
}
function Zt(e, t) {
  return e.type === t.type && e.key === t.key;
}
const qo = ({ key: e }) => e ?? null, Un = ({
  ref: e,
  ref_key: t,
  ref_for: n
}) => (typeof e == "number" && (e = "" + e), e != null ? ue(e) || /* @__PURE__ */ oe(e) || H(e) ? { i: Qe, r: e, k: t, f: !!n } : e : null);
function ce(e, t = null, n = null, s = 0, r = null, i = e === Pe ? 0 : 1, o = !1, l = !1) {
  const c = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e,
    props: t,
    key: t && qo(t),
    ref: t && Un(t),
    scopeId: yo,
    slotScopeIds: null,
    children: n,
    component: null,
    suspense: null,
    ssContent: null,
    ssFallback: null,
    dirs: null,
    transition: null,
    el: null,
    anchor: null,
    target: null,
    targetStart: null,
    targetAnchor: null,
    staticCount: 0,
    shapeFlag: i,
    patchFlag: s,
    dynamicProps: r,
    dynamicChildren: null,
    appContext: null,
    ctx: Qe
  };
  return l ? (Zn(c, n), i & 128 && e.normalize(c)) : n && (c.shapeFlag |= ue(n) ? 8 : 16), bn > 0 && // avoid a block node from tracking itself
  !o && // has current parent block
  Fe && // presence of a patch flag indicates this node needs patching on updates.
  // component nodes also should always be patched, because even if the
  // component doesn't need to update, it needs to persist the instance on to
  // the next vnode so that it can be properly unmounted later.
  (c.patchFlag > 0 || i & 6) && // the EVENTS flag is only for hydration and if it is the only flag, the
  // vnode should not be considered dynamic due to handler caching.
  c.patchFlag !== 32 && Fe.push(c), c;
}
const Ie = _a;
function _a(e, t = null, n = null, s = 0, r = null, i = !1) {
  if ((!e || e === Wc) && (e = ut), Yn(e)) {
    const l = Kt(
      e,
      t,
      !0
      /* mergeRef: true */
    );
    return n && Zn(l, n), bn > 0 && !i && Fe && (l.shapeFlag & 6 ? Fe[Fe.indexOf(e)] = l : Fe.push(l)), l.patchFlag = -2, l;
  }
  if (Ca(e) && (e = e.__vccOpts), t) {
    t = wa(t);
    let { class: l, style: c } = t;
    l && !ue(l) && (t.class = cs(l)), Q(c) && (/* @__PURE__ */ gs(c) && !B(c) && (c = _e({}, c)), t.style = ls(c));
  }
  const o = ue(e) ? 1 : $o(e) ? 128 : bs(e) ? 64 : Q(e) ? 4 : H(e) ? 2 : 0;
  return ce(
    e,
    t,
    n,
    s,
    r,
    o,
    i,
    !0
  );
}
function wa(e) {
  return e ? /* @__PURE__ */ gs(e) || Do(e) ? _e({}, e) : e : null;
}
function Kt(e, t, n = !1, s = !1) {
  const { props: r, ref: i, patchFlag: o, children: l, transition: c } = e, f = t ? Sa(r || {}, t) : r, a = {
    __v_isVNode: !0,
    __v_skip: !0,
    type: e.type,
    props: f,
    key: f && qo(f),
    ref: t && t.ref ? (
      // #2078 in the case of <component :is="vnode" ref="extra"/>
      // if the vnode itself already has a ref, cloneVNode will need to merge
      // the refs so the single vnode can be set on multiple refs
      n && i ? B(i) ? i.concat(Un(t)) : [i, Un(t)] : Un(t)
    ) : i,
    scopeId: e.scopeId,
    slotScopeIds: e.slotScopeIds,
    children: l,
    target: e.target,
    targetStart: e.targetStart,
    targetAnchor: e.targetAnchor,
    staticCount: e.staticCount,
    shapeFlag: e.shapeFlag,
    // if the vnode is cloned with extra props, we can no longer assume its
    // existing patch flag to be reliable and need to add the FULL_PROPS flag.
    // note: preserve flag for fragments since they use the flag for children
    // fast paths only.
    patchFlag: t && e.type !== Pe ? o === -1 ? 16 : o | 16 : o,
    dynamicProps: e.dynamicProps,
    dynamicChildren: e.dynamicChildren,
    appContext: e.appContext,
    dirs: e.dirs,
    transition: c,
    // These should technically only be non-null on mounted VNodes. However,
    // they *should* be copied for kept-alive vnodes. So we just always copy
    // them since them being non-null during a mount doesn't affect the logic as
    // they will simply be overwritten.
    component: e.component,
    suspense: e.suspense,
    ssContent: e.ssContent && Kt(e.ssContent),
    ssFallback: e.ssFallback && Kt(e.ssFallback),
    placeholder: e.placeholder,
    el: e.el,
    anchor: e.anchor,
    ctx: e.ctx,
    ce: e.ce
  };
  return c && s && hr(
    a,
    c.clone(a)
  ), a;
}
function Je(e = " ", t = 0) {
  return Ie(Ss, null, e, t);
}
function ze(e = "", t = !1) {
  return t ? (ae(), ba(ut, null, e)) : Ie(ut, null, e);
}
function Ye(e) {
  return e == null || typeof e == "boolean" ? Ie(ut) : B(e) ? Ie(
    Pe,
    null,
    // #3666, avoid reference pollution when reusing vnode
    e.slice()
  ) : Yn(e) ? it(e) : Ie(Ss, null, String(e));
}
function it(e) {
  return e.el === null && e.patchFlag !== -1 || e.memo ? e : Kt(e);
}
function Zn(e, t) {
  let n = 0;
  const { shapeFlag: s } = e;
  if (t == null)
    t = null;
  else if (B(t))
    n = 16;
  else if (typeof t == "object")
    if (s & 65) {
      const r = t.default;
      r && (r._c && (r._d = !1), Zn(e, r()), r._c && (r._d = !0));
      return;
    } else {
      n = 32;
      const r = t._;
      !r && !Do(t) ? t._ctx = Qe : r === 3 && Qe && (Qe.slots._ === 1 ? t._ = 1 : (t._ = 2, e.patchFlag |= 1024));
    }
  else if (H(t)) {
    if (s & 65) {
      Zn(e, { default: t });
      return;
    }
    t = { default: t, _ctx: Qe }, n = 32;
  } else
    t = String(t), s & 64 ? (n = 16, t = [Je(t)]) : n = 8;
  e.children = t, e.shapeFlag |= n;
}
function Sa(...e) {
  const t = {};
  for (let n = 0; n < e.length; n++) {
    const s = e[n];
    for (const r in s)
      if (r === "class")
        t.class !== s.class && (t.class = cs([t.class, s.class]));
      else if (r === "style")
        t.style = ls([t.style, s.style]);
      else if (ns(r)) {
        const i = t[r], o = s[r];
        o && i !== o && !(B(i) && i.includes(o)) ? t[r] = i ? [].concat(i, o) : o : o == null && i == null && // mergeProps({ 'onUpdate:modelValue': undefined }) should not retain
        // the model listener.
        !ss(r) && (t[r] = o);
      } else r !== "" && (t[r] = s[r]);
  }
  return t;
}
function Ke(e, t, n, s = null) {
  He(e, t, 7, [
    n,
    s
  ]);
}
const Ea = vo();
let Oa = 0;
function Ra(e, t, n) {
  const s = e.type, r = (t ? t.appContext : e.appContext) || Ea, i = {
    uid: Oa++,
    vnode: e,
    type: s,
    parent: t,
    appContext: r,
    root: null,
    // to be immediately set
    next: null,
    subTree: null,
    // will be set synchronously right after creation
    effect: null,
    update: null,
    // will be set synchronously right after creation
    job: null,
    scope: new qi(
      !0
      /* detached */
    ),
    render: null,
    proxy: null,
    exposed: null,
    exposeProxy: null,
    withProxy: null,
    provides: t ? t.provides : Object.create(r.provides),
    ids: t ? t.ids : ["", 0, 0],
    accessCache: null,
    renderCache: [],
    // local resolved assets
    components: null,
    directives: null,
    // resolved props and emits options
    propsOptions: Fo(s, r),
    emitsOptions: Ao(s, r),
    // emit
    emit: null,
    // to be set immediately
    emitted: null,
    // props default value
    propsDefaults: ie,
    // inheritAttrs
    inheritAttrs: s.inheritAttrs,
    // state
    ctx: ie,
    data: ie,
    props: ie,
    attrs: ie,
    slots: ie,
    refs: ie,
    setupState: ie,
    setupContext: null,
    // suspense related
    suspense: n,
    suspenseId: n ? n.pendingId : 0,
    asyncDep: null,
    asyncResolved: !1,
    // lifecycle hooks
    // not using enums here because it results in computed properties
    isMounted: !1,
    isUnmounted: !1,
    isDeactivated: !1,
    bc: null,
    c: null,
    bm: null,
    m: null,
    bu: null,
    u: null,
    um: null,
    bum: null,
    da: null,
    a: null,
    rtg: null,
    rtc: null,
    ec: null,
    sp: null
  };
  return i.ctx = { _: i }, i.root = t ? t.root : i, i.emit = ta.bind(null, i), e.ce && e.ce(i), i;
}
let Ae = null;
const br = () => Ae || Qe;
let Qn, _n;
{
  const e = os(), t = (n, s) => {
    let r;
    return (r = e[n]) || (r = e[n] = []), r.push(s), (i) => {
      r.length > 1 ? r.forEach((o) => o(i)) : r[0](i);
    };
  };
  Qn = t(
    "__VUE_INSTANCE_SETTERS__",
    (n) => Ae = n
  ), _n = t(
    "__VUE_SSR_SETTERS__",
    (n) => wn = n
  );
}
const xn = (e) => {
  const t = Ae;
  return Qn(e), e.scope.on(), () => {
    e.scope.off(), Qn(t);
  };
}, Gr = () => {
  Ae && Ae.scope.off(), Qn(null);
};
function Wo(e) {
  return e.vnode.shapeFlag & 4;
}
let wn = !1;
function xa(e, t = !1, n = !1) {
  t && _n(t);
  const { props: s, children: r } = e.vnode, i = Wo(e);
  la(e, s, i, t), fa(e, r, n || t);
  const o = i ? va(e, t) : void 0;
  return t && _n(!1), o;
}
function va(e, t) {
  const n = e.type;
  e.accessCache = /* @__PURE__ */ Object.create(null), e.proxy = new Proxy(e.ctx, zc);
  const { setup: s } = n;
  if (s) {
    lt();
    const r = e.setupContext = s.length > 1 ? Ta(e) : null, i = xn(e), o = Rn(
      s,
      e,
      0,
      [
        e.props,
        r
      ]
    ), l = Li(o);
    if (ct(), i(), (l || e.sp) && !dn(e) && So(e), l) {
      if (o.then(Gr, Gr), t)
        return o.then((c) => {
          _n(!0);
          try {
            Yr(e, c, t);
          } finally {
            _n(!1);
          }
        }).catch((c) => {
          ms(c, e, 0);
        });
      e.asyncDep = o;
    } else
      Yr(e, o);
  } else
    Vo(e);
}
function Yr(e, t, n) {
  H(t) ? e.type.__ssrInlineRender ? e.ssrRender = t : e.render = t : Q(t) && (e.setupState = ao(t)), Vo(e);
}
function Vo(e, t, n) {
  const s = e.type;
  e.render || (e.render = s.render || et);
  {
    const r = xn(e);
    lt();
    try {
      Kc(e);
    } finally {
      ct(), r();
    }
  }
}
const Aa = {
  get(e, t) {
    return Oe(e, "get", ""), e[t];
  }
};
function Ta(e) {
  const t = (n) => {
    e.exposed = n || {};
  };
  return {
    attrs: new Proxy(e.attrs, Aa),
    slots: e.slots,
    emit: e.emit,
    expose: t
  };
}
function _r(e) {
  return e.exposed ? e.exposeProxy || (e.exposeProxy = new Proxy(ao(fr(e.exposed)), {
    get(t, n) {
      if (n in t)
        return t[n];
      if (n in hn)
        return hn[n](e);
    },
    has(t, n) {
      return n in t || n in hn;
    }
  })) : e.proxy;
}
function Ca(e) {
  return H(e) && "__vccOpts" in e;
}
const _t = (e, t) => /* @__PURE__ */ bc(e, t, wn);
function Pa(e, t, n) {
  try {
    Gn(-1);
    const s = arguments.length;
    return s === 2 ? Q(t) && !B(t) ? Yn(t) ? Ie(e, null, [t]) : Ie(e, t) : Ie(e, null, t) : (s > 3 ? n = Array.prototype.slice.call(arguments, 2) : s === 3 && Yn(n) && (n = [n]), Ie(e, t, n));
  } finally {
    Gn(1);
  }
}
const Da = "3.5.42";
let er;
const Zr = typeof window < "u" && window.trustedTypes;
if (Zr)
  try {
    er = /* @__PURE__ */ Zr.createPolicy("vue", {
      createHTML: (e) => e
    });
  } catch {
  }
const zo = er ? (e) => er.createHTML(e) : (e) => e, Na = "http://www.w3.org/2000/svg", Fa = "http://www.w3.org/1998/Math/MathML", rt = typeof document < "u" ? document : null, Qr = rt && /* @__PURE__ */ rt.createElement("template"), Ia = {
  insert: (e, t, n) => {
    t.insertBefore(e, n || null);
  },
  remove: (e) => {
    const t = e.parentNode;
    t && t.removeChild(e);
  },
  createElement: (e, t, n, s) => {
    const r = t === "svg" ? rt.createElementNS(Na, e) : t === "mathml" ? rt.createElementNS(Fa, e) : n ? rt.createElement(e, { is: n }) : rt.createElement(e);
    return e === "select" && s && s.multiple != null && r.setAttribute("multiple", s.multiple), r;
  },
  createText: (e) => rt.createTextNode(e),
  createComment: (e) => rt.createComment(e),
  setText: (e, t) => {
    e.nodeValue = t;
  },
  setElementText: (e, t) => {
    e.textContent = t;
  },
  parentNode: (e) => e.parentNode,
  nextSibling: (e) => e.nextSibling,
  querySelector: (e) => rt.querySelector(e),
  setScopeId(e, t) {
    e.setAttribute(t, "");
  },
  // __UNSAFE__
  // Reason: innerHTML.
  // Static content here can only come from compiled templates.
  // As long as the user only uses trusted templates, this is safe.
  insertStaticContent(e, t, n, s, r, i) {
    const o = n ? n.previousSibling : t.lastChild;
    if (r && (r === i || r.nextSibling))
      for (; t.insertBefore(r.cloneNode(!0), n), !(r === i || !(r = r.nextSibling)); )
        ;
    else {
      Qr.innerHTML = zo(
        s === "svg" ? `<svg>${e}</svg>` : s === "mathml" ? `<math>${e}</math>` : e
      );
      const l = Qr.content;
      if (s === "svg" || s === "mathml") {
        const c = l.firstChild;
        for (; c.firstChild; )
          l.appendChild(c.firstChild);
        l.removeChild(c);
      }
      t.insertBefore(l, n);
    }
    return [
      // first
      o ? o.nextSibling : t.firstChild,
      // last
      n ? n.previousSibling : t.lastChild
    ];
  }
}, La = /* @__PURE__ */ Symbol("_vtc");
function ja(e, t, n) {
  const s = e[La];
  s && (t = (t ? [t, ...s] : [...s]).join(" ")), t == null ? e.removeAttribute("class") : n ? e.setAttribute("class", t) : e.className = t;
}
const ei = /* @__PURE__ */ Symbol("_vod"), Ua = /* @__PURE__ */ Symbol("_vsh"), Ma = /* @__PURE__ */ Symbol(""), Ba = /(?:^|;)\s*display\s*:/;
function $a(e, t, n) {
  const s = e.style, r = ue(n);
  let i = !1;
  if (n && !r) {
    if (t)
      if (ue(t))
        for (const o of t.split(";")) {
          const l = o.slice(0, o.indexOf(":")).trim();
          n[l] == null && rn(s, l, "");
        }
      else
        for (const o in t)
          n[o] == null && rn(s, o, "");
    for (const o in n) {
      o === "display" && (i = !0);
      const l = n[o];
      l != null ? ka(
        e,
        o,
        !ue(t) && t ? t[o] : void 0,
        l
      ) || rn(s, o, l) : rn(s, o, "");
    }
  } else if (r) {
    if (t !== n) {
      const o = s[Ma];
      o && (n += ";" + o), s.cssText = n, i = Ba.test(n);
    }
  } else t && e.removeAttribute("style");
  ei in e && (e[ei] = i ? s.display : "", e[Ua] && (s.display = "none"));
}
const Fn = /\s*!important$/;
function rn(e, t, n) {
  if (B(n))
    n.forEach((s) => rn(e, t, s));
  else if (n == null && (n = ""), t.startsWith("--"))
    Fn.test(n) ? e.setProperty(t, n.replace(Fn, ""), "important") : e.setProperty(t, n);
  else {
    const s = Ha(e, t);
    Fn.test(n) ? e.setProperty(
      Ut(s),
      n.replace(Fn, ""),
      "important"
    ) : e[s] = n;
  }
}
const ti = ["Webkit", "Moz", "ms"], js = {};
function Ha(e, t) {
  const n = js[t];
  if (n)
    return n;
  let s = Me(t);
  if (s !== "filter" && s in e)
    return js[t] = s;
  s = Mi(s);
  for (let r = 0; r < ti.length; r++) {
    const i = ti[r] + s;
    if (i in e)
      return js[t] = i;
  }
  return t;
}
function ka(e, t, n, s) {
  return e.tagName === "TEXTAREA" && (t === "width" || t === "height") && ue(s) && n === s;
}
const ni = "http://www.w3.org/1999/xlink";
function si(e, t, n, s, r, i = $l(t)) {
  s && t.startsWith("xlink:") ? n == null ? e.removeAttributeNS(ni, t.slice(6, t.length)) : e.setAttributeNS(ni, t, n) : n == null || i && !$i(n) ? e.removeAttribute(t) : e.setAttribute(
    t,
    i ? "" : je(n) ? String(n) : n
  );
}
function ri(e, t, n, s, r) {
  if (t === "innerHTML" || t === "textContent") {
    n != null && (e[t] = t === "innerHTML" ? zo(n) : n);
    return;
  }
  const i = e.tagName;
  if (t === "value" && i !== "PROGRESS" && // custom elements may use _value internally
  !i.includes("-")) {
    const l = i === "OPTION" ? e.getAttribute("value") || "" : e.value, c = n == null ? (
      // #11647: value should be set as empty string for null and undefined,
      // but <input type="checkbox"> should be set as 'on'.
      e.type === "checkbox" ? "on" : ""
    ) : String(n);
    (l !== c || !("_value" in e)) && (e.value = c), n == null && e.removeAttribute(t), e._value = n;
    return;
  }
  let o = !1;
  if (n === "" || n == null) {
    const l = typeof e[t];
    l === "boolean" ? n = $i(n) : n == null && l === "string" ? (n = "", o = !0) : l === "number" && (n = 0, o = !0);
  }
  try {
    e[t] = n;
  } catch {
  }
  o && e.removeAttribute(r || t);
}
function qa(e, t, n, s) {
  e.addEventListener(t, n, s);
}
function Wa(e, t, n, s) {
  e.removeEventListener(t, n, s);
}
const ii = /* @__PURE__ */ Symbol("_vei");
function Va(e, t, n, s, r = null) {
  const i = e[ii] || (e[ii] = {}), o = i[t];
  if (s && o)
    o.value = s;
  else {
    const [l, c] = Ja(t);
    if (s) {
      const f = i[t] = Ya(
        s,
        r
      );
      qa(e, l, f, c);
    } else o && (Wa(e, l, o, c), i[t] = void 0);
  }
}
const za = /(Once|Passive|Capture)$/, Ka = /^on:?(?:Once|Passive|Capture)$/;
function Ja(e) {
  let t, n;
  for (; (n = e.match(za)) && !Ka.test(e); )
    t || (t = {}), e = e.slice(0, e.length - n[1].length), t[n[1].toLowerCase()] = !0;
  return [e[2] === ":" ? e.slice(3) : Ut(e.slice(2)), t];
}
let Us = 0;
const Xa = /* @__PURE__ */ Promise.resolve(), Ga = () => Us || (Xa.then(() => Us = 0), Us = Date.now());
function Ya(e, t) {
  const n = (s) => {
    if (!s._vts)
      s._vts = Date.now();
    else if (s._vts <= n.attached)
      return;
    const r = n.value;
    if (B(r)) {
      const i = s.stopImmediatePropagation;
      s.stopImmediatePropagation = () => {
        i.call(s), s._stopped = !0;
      };
      const o = r.slice(), l = [s];
      for (let c = 0; c < o.length && !s._stopped; c++) {
        const f = o[c];
        f && He(
          f,
          t,
          5,
          l
        );
      }
    } else
      He(
        r,
        t,
        5,
        [s]
      );
  };
  return n.value = e, n.attached = Ga(), n;
}
const oi = (e) => e.charCodeAt(0) === 111 && e.charCodeAt(1) === 110 && // lowercase letter
e.charCodeAt(2) > 96 && e.charCodeAt(2) < 123, Za = (e, t, n, s, r, i) => {
  const o = r === "svg";
  t === "class" ? ja(e, s, o) : t === "style" ? $a(e, n, s) : ns(t) ? ss(t) || Va(e, t, n, s, i) : (t[0] === "." ? (t = t.slice(1), !0) : t[0] === "^" ? (t = t.slice(1), !1) : Qa(e, t, s, o)) ? (ri(e, t, s), !e.tagName.includes("-") && (t === "value" || t === "checked" || t === "selected") && si(e, t, s, o, i, t !== "value")) : /* #11081 force set props for possible async custom element */ e._isVueCE && // #12408 check if it's declared prop or it's async custom element
  (eu(e, t) || // @ts-expect-error _def is private
  e._def.__asyncLoader && (/[A-Z]/.test(t) || !ue(s))) ? ri(e, Me(t), s, i, t) : (t === "true-value" ? e._trueValue = s : t === "false-value" && (e._falseValue = s), si(e, t, s, o));
};
function Qa(e, t, n, s) {
  if (s)
    return !!(t === "innerHTML" || t === "textContent" || t in e && oi(t) && H(n));
  if (t === "spellcheck" || t === "draggable" || t === "translate" || t === "autocorrect" || t === "sandbox" && e.tagName === "IFRAME" || t === "form" || t === "list" && e.tagName === "INPUT" || t === "type" && e.tagName === "TEXTAREA")
    return !1;
  if (t === "width" || t === "height") {
    const r = e.tagName;
    if (r === "IMG" || r === "VIDEO" || r === "CANVAS" || r === "SOURCE")
      return !1;
  }
  return oi(t) && ue(n) ? !1 : t in e;
}
function eu(e, t) {
  const n = (
    // @ts-expect-error _def is private
    e._def.props
  );
  if (!n)
    return !1;
  const s = Me(t);
  return Array.isArray(n) ? n.some((r) => Me(r) === s) : Object.keys(n).some((r) => Me(r) === s);
}
const tu = /* @__PURE__ */ _e({ patchProp: Za }, Ia);
let li;
function nu() {
  return li || (li = ha(tu));
}
const su = ((...e) => {
  const t = nu().createApp(...e), { mount: n } = t;
  return t.mount = (s) => {
    const r = iu(s);
    if (!r) return;
    const i = t._component;
    !H(i) && !i.render && !i.template && (i.template = r.innerHTML), r.nodeType === 1 && (r.textContent = "");
    const o = n(r, !1, ru(r));
    return r instanceof Element && (r.removeAttribute("v-cloak"), r.setAttribute("data-v-app", "")), o;
  }, t;
});
function ru(e) {
  if (e instanceof SVGElement)
    return "svg";
  if (typeof MathMLElement == "function" && e instanceof MathMLElement)
    return "mathml";
}
function iu(e) {
  return ue(e) ? document.querySelector(e) : e;
}
let Ko;
const Es = (e) => Ko = e, Jo = (
  /* istanbul ignore next */
  /* @__PURE__ */ Symbol()
);
function tr(e) {
  return e && typeof e == "object" && Object.prototype.toString.call(e) === "[object Object]" && typeof e.toJSON != "function";
}
var pn;
(function(e) {
  e.direct = "direct", e.patchObject = "patch object", e.patchFunction = "patch function";
})(pn || (pn = {}));
function ou() {
  const e = Wi(!0), t = e.run(() => /* @__PURE__ */ Ct({}));
  let n = [], s = [];
  const r = fr({
    install(i) {
      Es(r), r._a = i, i.provide(Jo, r), i.config.globalProperties.$pinia = r, s.forEach((o) => n.push(o)), s = [];
    },
    use(i) {
      return this._a ? n.push(i) : s.push(i), this;
    },
    _p: n,
    // it's actually undefined here
    // @ts-expect-error
    _a: null,
    _e: e,
    _s: /* @__PURE__ */ new Map(),
    state: t
  });
  return r;
}
const Xo = () => {
};
function ci(e, t, n, s = Xo) {
  e.add(t);
  const r = () => {
    e.delete(t) && s();
  };
  return !n && Vi() && kl(r), r;
}
function Bt(e, ...t) {
  e.forEach((n) => {
    n(...t);
  });
}
const lu = (e) => e(), ai = /* @__PURE__ */ Symbol(), Ms = /* @__PURE__ */ Symbol();
function nr(e, t) {
  e instanceof Map && t instanceof Map ? t.forEach((n, s) => e.set(s, n)) : e instanceof Set && t instanceof Set && t.forEach(e.add, e);
  for (const n in t) {
    if (!t.hasOwnProperty(n))
      continue;
    const s = t[n], r = e[n];
    tr(r) && tr(s) && e.hasOwnProperty(n) && !/* @__PURE__ */ oe(s) && !/* @__PURE__ */ tt(s) ? e[n] = nr(r, s) : e[n] = s;
  }
  return e;
}
const cu = (
  /* istanbul ignore next */
  /* @__PURE__ */ Symbol()
);
function au(e) {
  return !tr(e) || !Object.prototype.hasOwnProperty.call(e, cu);
}
const { assign: gt } = Object;
function uu(e) {
  return !!(/* @__PURE__ */ oe(e) && e.effect);
}
function fu(e, t, n, s) {
  const { state: r, actions: i, getters: o } = t, l = n.state.value[e];
  let c;
  function f() {
    l || (n.state.value[e] = r ? r() : {});
    const a = /* @__PURE__ */ pc(n.state.value[e]);
    return gt(a, i, Object.keys(o || {}).reduce((d, y) => (d[y] = fr(_t(() => {
      Es(n);
      const S = n._s.get(e);
      return o[y].call(S, S);
    })), d), {}));
  }
  return c = Go(e, f, t, n, s, !0), c;
}
function Go(e, t, n = {}, s, r, i) {
  let o;
  const l = gt({ actions: {} }, n), c = { deep: !0 };
  let f, a, d = /* @__PURE__ */ new Set(), y = /* @__PURE__ */ new Set(), S;
  const N = s.state.value[e];
  !i && !N && (s.state.value[e] = {});
  let O;
  function C(M) {
    let k;
    f = a = !1, typeof M == "function" ? (M(s.state.value[e]), k = {
      type: pn.patchFunction,
      storeId: e,
      events: S
    }) : (nr(s.state.value[e], M), k = {
      type: pn.patchObject,
      payload: M,
      storeId: e,
      events: S
    });
    const G = O = /* @__PURE__ */ Symbol();
    ys().then(() => {
      O === G && (f = !0);
    }), a = !0, Bt(d, k, s.state.value[e]);
  }
  const g = i ? function() {
    const { state: k } = n, G = k ? k() : {};
    this.$patch((le) => {
      gt(le, G);
    });
  } : (
    /* istanbul ignore next */
    Xo
  );
  function R() {
    o.stop(), d.clear(), y.clear(), s._s.delete(e);
  }
  const P = (M, k = "") => {
    if (ai in M)
      return M[Ms] = k, M;
    const G = function() {
      Es(s);
      const le = Array.from(arguments), de = /* @__PURE__ */ new Set(), Te = /* @__PURE__ */ new Set();
      function U(q) {
        de.add(q);
      }
      function ne(q) {
        Te.add(q);
      }
      Bt(y, {
        args: le,
        name: G[Ms],
        store: j,
        after: U,
        onError: ne
      });
      let V;
      try {
        V = M.apply(this && this.$id === e ? this : j, le);
      } catch (q) {
        throw Bt(Te, q), q;
      }
      return V instanceof Promise ? V.then((q) => (Bt(de, q), q)).catch((q) => (Bt(Te, q), Promise.reject(q))) : (Bt(de, V), V);
    };
    return G[ai] = !0, G[Ms] = k, G;
  }, v = {
    _p: s,
    // _s: scope,
    $id: e,
    $onAction: ci.bind(null, y),
    $patch: C,
    $reset: g,
    $subscribe(M, k = {}) {
      const G = ci(d, M, k.detached, () => le()), le = o.run(() => Pt(() => s.state.value[e], (de) => {
        (k.flush === "sync" ? a : f) && M({
          storeId: e,
          type: pn.direct,
          events: S
        }, de);
      }, gt({}, c, k)));
      return G;
    },
    $dispose: R
  }, j = /* @__PURE__ */ hs(v);
  s._s.set(e, j);
  const W = (s._a && s._a.runWithContext || lu)(() => s._e.run(() => (o = Wi()).run(() => t({ action: P }))));
  for (const M in W) {
    const k = W[M];
    if (/* @__PURE__ */ oe(k) && !uu(k) || /* @__PURE__ */ tt(k))
      i || (N && au(k) && (/* @__PURE__ */ oe(k) ? k.value = N[M] : nr(k, N[M])), s.state.value[e][M] = k);
    else if (typeof k == "function") {
      const G = P(k, M);
      W[M] = G, l.actions[M] = k;
    }
  }
  return gt(j, W), gt(/* @__PURE__ */ J(j), W), Object.defineProperty(j, "$state", {
    get: () => s.state.value[e],
    set: (M) => {
      C((k) => {
        gt(k, M);
      });
    }
  }), s._p.forEach((M) => {
    gt(j, o.run(() => M({
      store: j,
      app: s._a,
      pinia: s,
      options: l
    })));
  }), N && i && n.hydrate && n.hydrate(j.$state, N), f = !0, a = !0, j;
}
// @__NO_SIDE_EFFECTS__
function du(e, t, n) {
  let s;
  const r = typeof t == "function";
  s = r ? n : t;
  function i(o, l) {
    const c = vc();
    return o = // in test mode, ignore the argument provided as we can always retrieve a
    // pinia instance with getActivePinia()
    o || (c ? un(Jo, null) : null), o && Es(o), o = Ko, o._s.has(e) || (r ? Go(e, t, s, o) : fu(e, s, o)), o._s.get(e);
  }
  return i.$id = e, i;
}
function hu(e) {
  const t = /* @__PURE__ */ J(e), n = {};
  for (const s in t) {
    const r = t[s];
    r.effect ? n[s] = // ...
    _t({
      get: () => e[s],
      set(i) {
        e[s] = i;
      }
    }) : (/* @__PURE__ */ oe(r) || /* @__PURE__ */ tt(r)) && (n[s] = // ---
    /* @__PURE__ */ uo(e, s));
  }
  return n;
}
const pu = typeof window < "u" && typeof document < "u";
typeof WorkerGlobalScope < "u" && globalThis instanceof WorkerGlobalScope;
const gu = Object.prototype.toString, mu = (e) => gu.call(e) === "[object Object]", yu = () => {
};
function bu(...e) {
  if (e.length !== 1) return /* @__PURE__ */ uo(...e);
  const t = e[0];
  return typeof t == "function" ? /* @__PURE__ */ Wn(hc(() => ({
    get: t,
    set: yu
  }))) : /* @__PURE__ */ Ct(t);
}
function _u(e, t) {
  function n(...s) {
    return new Promise((r, i) => {
      Promise.resolve(e(() => t.apply(this, s), {
        fn: t,
        thisArg: this,
        args: s
      })).then(r).catch(i);
    });
  }
  return "cancel" in e && Object.assign(n, {
    cancel: e.cancel,
    flush: e.flush,
    isPending: e.isPending
  }), n;
}
const Yo = (e) => e();
function wu(e = Yo, t = {}) {
  const { initialState: n = "active" } = t, s = bu(n === "active");
  function r() {
    s.value = !1;
  }
  function i() {
    s.value = !0;
  }
  return {
    isActive: /* @__PURE__ */ cc(s),
    pause: r,
    resume: i,
    eventFilter: (...l) => {
      s.value && e(...l);
    }
  };
}
function Bs(e) {
  return Array.isArray(e) ? e : [e];
}
function Su(e) {
  return br();
}
function Eu(e, t, n = {}) {
  const { eventFilter: s = Yo, ...r } = n;
  return Pt(e, _u(s, t), r);
}
function Ou(e, t, n = {}) {
  const { eventFilter: s, initialState: r = "active", ...i } = n, { eventFilter: o, pause: l, resume: c, isActive: f } = wu(s, { initialState: r });
  return {
    stop: Eu(e, t, {
      ...i,
      eventFilter: o
    }),
    pause: l,
    resume: c,
    isActive: f
  };
}
function Ru(e, t = !0, n) {
  Su() ? gr(e, n) : t ? e() : ys(e);
}
function xu(e, t, n) {
  return Pt(e, t, {
    ...n,
    immediate: !0
  });
}
const on = pu ? window : void 0;
function vu(e) {
  var t;
  const n = qt(e);
  return (t = n?.$el) !== null && t !== void 0 ? t : n;
}
function ui(...e) {
  const t = (s, r, i, o) => (s.addEventListener(r, i, o), () => s.removeEventListener(r, i, o)), n = _t(() => {
    const s = Bs(qt(e[0])).filter((r) => r != null);
    return s.every((r) => typeof r != "string") ? s : void 0;
  });
  return xu(() => {
    var s, r;
    return [
      (s = (r = n.value) === null || r === void 0 ? void 0 : r.map((i) => vu(i))) !== null && s !== void 0 ? s : [on].filter((i) => i != null),
      Bs(qt(n.value ? e[1] : e[0])),
      Bs(zt(n.value ? e[2] : e[1])),
      qt(n.value ? e[3] : e[2])
    ];
  }, ([s, r, i, o], l, c) => {
    if (!s?.length || !r?.length || !i?.length) return;
    const f = mu(o) ? { ...o } : o, a = s.flatMap((d) => r.flatMap((y) => i.map((S) => t(d, y, S, f))));
    c(() => {
      a.forEach((d) => d());
    });
  }, { flush: "post" });
}
const In = typeof globalThis < "u" ? globalThis : typeof window < "u" ? window : typeof global < "u" ? global : typeof self < "u" ? self : {}, Ln = "__vueuse_ssr_handlers__", Au = /* @__PURE__ */ Tu();
function Tu() {
  return Ln in In || (In[Ln] = In[Ln] || {}), In[Ln];
}
function Cu(e, t) {
  return Au[e] || t;
}
function Pu(e) {
  return e == null ? "any" : e instanceof Set ? "set" : e instanceof Map ? "map" : e instanceof Date ? "date" : typeof e == "boolean" ? "boolean" : typeof e == "string" ? "string" : typeof e == "object" ? "object" : Number.isNaN(e) ? "any" : "number";
}
const Du = {
  boolean: {
    read: (e) => e === "true",
    write: (e) => String(e)
  },
  object: {
    read: (e) => JSON.parse(e),
    write: (e) => JSON.stringify(e)
  },
  number: {
    read: (e) => Number.parseFloat(e),
    write: (e) => String(e)
  },
  any: {
    read: (e) => e,
    write: (e) => String(e)
  },
  string: {
    read: (e) => e,
    write: (e) => String(e)
  },
  map: {
    read: (e) => new Map(JSON.parse(e)),
    write: (e) => JSON.stringify(Array.from(e.entries()))
  },
  set: {
    read: (e) => new Set(JSON.parse(e)),
    write: (e) => JSON.stringify(Array.from(e))
  },
  date: {
    read: (e) => new Date(e),
    write: (e) => e.toISOString()
  }
}, fi = "vueuse-storage";
function wr(e, t, n, s = {}) {
  var r;
  const { flush: i = "pre", deep: o = !0, listenToStorageChanges: l = !0, writeDefaults: c = !0, mergeDefaults: f = !1, shallow: a, window: d = on, eventFilter: y, onError: S = (U) => {
    console.error(U);
  }, initOnMounted: N } = s, O = (a ? ac : Ct)(t), C = _t(() => qt(e));
  if (!n) try {
    n = Cu("getDefaultStorage", () => on?.localStorage)();
  } catch (U) {
    S(U);
  }
  if (!n) return O;
  const g = qt(t), R = Pu(g), P = (r = s.serializer) !== null && r !== void 0 ? r : Du[R], { pause: v, resume: j } = Ou(O, (U) => G(U), {
    flush: i,
    deep: o,
    eventFilter: y
  });
  Pt(C, () => de(), { flush: i });
  let X = !1;
  const W = (U) => {
    N && !X || de(U);
  }, M = (U) => {
    N && !X || Te(U);
  };
  d && l && (n instanceof Storage ? ui(d, "storage", W, { passive: !0 }) : ui(d, fi, M)), N ? Ru(() => {
    X = !0, de();
  }) : de();
  function k(U, ne) {
    if (d) {
      const V = {
        key: C.value,
        oldValue: U,
        newValue: ne,
        storageArea: n
      };
      d.dispatchEvent(n instanceof Storage ? new StorageEvent("storage", V) : new CustomEvent(fi, { detail: V }));
    }
  }
  function G(U) {
    try {
      const ne = n.getItem(C.value);
      if (U == null)
        k(ne, null), n.removeItem(C.value);
      else {
        const V = P.write(U);
        ne !== V && (n.setItem(C.value, V), k(ne, V));
      }
    } catch (ne) {
      S(ne);
    }
  }
  function le(U) {
    const ne = U ? U.newValue : n.getItem(C.value);
    if (ne == null)
      return c && g != null && n.setItem(C.value, P.write(g)), g;
    if (!U && f) {
      const V = P.read(ne);
      return typeof f == "function" ? f(V, g) : R === "object" && !Array.isArray(V) ? {
        ...g,
        ...V
      } : V;
    } else return typeof ne != "string" ? ne : P.read(ne);
  }
  function de(U) {
    if (!(U && U.storageArea !== n)) {
      if (U && U.key == null) {
        O.value = g;
        return;
      }
      if (!(U && U.key !== C.value)) {
        v();
        try {
          const ne = P.write(O.value);
          (U === void 0 || U?.newValue !== ne) && (O.value = le(U));
        } catch (ne) {
          S(ne);
        } finally {
          U ? ys(j) : j();
        }
      }
    }
  }
  function Te(U) {
    de(U.detail);
  }
  return O;
}
function Zo(e, t) {
  return function() {
    return e.apply(t, arguments);
  };
}
const { toString: Nu } = Object.prototype, { getPrototypeOf: wt } = Object, { iterator: vn, toStringTag: Qo } = Symbol, Sn = (({ hasOwnProperty: e }) => (t, n) => e.call(t, n))(Object.prototype), el = (e) => typeof e == "string" && (e === "__proto__" || e === "constructor" || e === "prototype"), tl = (e, t, n) => e === Object.prototype || !n && t === null, Fu = (e) => {
  if (!Object.isExtensible(e))
    return !1;
  const t = Object.getOwnPropertyNames(e);
  return Object.getOwnPropertySymbols && t.push(...Object.getOwnPropertySymbols(e)), t.every((n) => {
    if (el(n))
      return !1;
    const s = Object.getOwnPropertyDescriptor(e, n);
    return !!s && s.configurable && s.writable === !0;
  });
}, En = (e, t) => {
  let n = e;
  const s = [];
  for (; n != null; ) {
    if (s.indexOf(n) !== -1)
      return !1;
    s.push(n);
    const r = wt(n);
    if (tl(n, r, n === e))
      return !1;
    if (Sn(n, t))
      return !0;
    n = r;
  }
  return !1;
}, Iu = (e, t) => e != null && En(e, t) ? e[t] : void 0, Lu = (e) => {
  if (e == null || typeof e != "object" && typeof e != "function")
    return e;
  const t = wt(e);
  if (t === null && Fu(e))
    return e;
  const n = /* @__PURE__ */ Object.create(null), s = /* @__PURE__ */ Object.create(null), r = [];
  let i = e;
  for (; i != null && r.indexOf(i) === -1; ) {
    r.push(i);
    const o = i === e ? t : wt(i);
    if (tl(i, o, i === e))
      break;
    const l = Object.getOwnPropertyNames(i);
    Object.getOwnPropertySymbols && l.push(...Object.getOwnPropertySymbols(i));
    for (const c of l)
      el(c) || Sn(s, c) || (n[c] = e[c], s[c] = !0);
    i = o;
  }
  return n;
}, Sr = /* @__PURE__ */ ((e) => (t) => {
  const n = Nu.call(t);
  return e[n] || (e[n] = n.slice(8, -1).toLowerCase());
})(/* @__PURE__ */ Object.create(null)), Ue = (e) => (e = e.toLowerCase(), (t) => Sr(t) === e), Os = (e) => (t) => typeof t === e, { isArray: It } = Array, Lt = Os("undefined");
function Jt(e) {
  return e !== null && !Lt(e) && e.constructor !== null && !Lt(e.constructor) && De(e.constructor.isBuffer) && e.constructor.isBuffer(e);
}
const nl = Ue("ArrayBuffer");
function ju(e) {
  let t;
  return typeof ArrayBuffer < "u" && ArrayBuffer.isView ? t = ArrayBuffer.isView(e) : t = e && e.buffer && nl(e.buffer), t;
}
const Uu = Os("string"), De = Os("function"), sl = Os("number"), Xt = (e) => e !== null && typeof e == "object", Mu = (e) => e === !0 || e === !1, Mn = (e) => {
  if (!Xt(e))
    return !1;
  const t = wt(e);
  return (t === null || t === Object.prototype || wt(t) === null) && // Treat safe own/inherited Symbol.toStringTag or Symbol.iterator members as
  // evidence the value is tagged/iterable, while ignoring members reachable
  // only through shared or terminal prototype boundaries.
  !En(e, Qo) && !En(e, vn);
}, Bu = (e) => {
  if (!Xt(e) || Jt(e))
    return !1;
  try {
    return Object.keys(e).length === 0 && Object.getPrototypeOf(e) === Object.prototype;
  } catch {
    return !1;
  }
}, $u = Ue("Date"), Hu = Ue("File"), ku = (e) => !!(e && typeof e.uri < "u"), qu = (e) => e && typeof e.getParts < "u", Wu = Ue("Blob"), Vu = Ue("FileList"), zu = Ue("Set"), Ku = (e) => Xt(e) && De(e.pipe);
function Ju() {
  return typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : typeof global < "u" ? global : {};
}
const di = Ju(), hi = typeof di.FormData < "u" ? di.FormData : void 0, Xu = (e) => {
  if (!e) return !1;
  if (hi && e instanceof hi) return !0;
  const t = wt(e);
  if (!t || t === Object.prototype || !De(e.append)) return !1;
  const n = Sr(e);
  return n === "formdata" || // detect form-data instance
  n === "object" && De(e.toString) && e.toString() === "[object FormData]";
}, Gu = Ue("URLSearchParams"), [Yu, Zu, Qu, ef] = [
  "ReadableStream",
  "Request",
  "Response",
  "Headers"
].map(Ue), tf = (e) => e.trim ? e.trim() : e.replace(/^[\s\uFEFF\xA0]+|[\s\uFEFF\xA0]+$/g, "");
function An(e, t, { allOwnKeys: n = !1 } = {}) {
  if (e === null || typeof e > "u")
    return;
  let s, r;
  if (typeof e != "object" && (e = [e]), It(e))
    for (s = 0, r = e.length; s < r; s++)
      t.call(null, e[s], s, e);
  else {
    if (Jt(e))
      return;
    const i = n ? Object.getOwnPropertyNames(e) : Object.keys(e), o = i.length;
    let l;
    for (s = 0; s < o; s++)
      l = i[s], t.call(null, e[l], l, e);
  }
}
function rl(e, t) {
  if (Jt(e))
    return null;
  t = t.toLowerCase();
  const n = Object.keys(e);
  let s = n.length, r;
  for (; s-- > 0; )
    if (r = n[s], t === r.toLowerCase())
      return r;
  return null;
}
const At = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : typeof window < "u" ? window : global, il = (e) => !Lt(e) && e !== At;
function sr(...e) {
  const { caseless: t, skipUndefined: n } = il(this) && this || {}, s = {}, r = (i, o) => {
    if (o === "__proto__" || o === "constructor" || o === "prototype")
      return;
    const l = t && typeof o == "string" && rl(s, o) || o, c = Sn(s, l) ? s[l] : void 0;
    Mn(c) && Mn(i) ? s[l] = sr(c, i) : Mn(i) ? s[l] = sr({}, i) : It(i) ? s[l] = i.slice() : (!n || !Lt(i)) && (s[l] = i);
  };
  for (let i = 0, o = e.length; i < o; i++) {
    const l = e[i];
    if (!l || Jt(l) || (An(l, r), typeof l != "object" || It(l)))
      continue;
    const c = Object.getOwnPropertySymbols(l);
    for (let f = 0; f < c.length; f++) {
      const a = c[f];
      pf.call(l, a) && r(l[a], a);
    }
  }
  return s;
}
const nf = (e, t, n, { allOwnKeys: s } = {}) => (An(
  t,
  (r, i) => {
    n && De(r) ? Object.defineProperty(e, i, {
      // Null-proto descriptor so a polluted Object.prototype.get cannot
      // hijack defineProperty's accessor-vs-data resolution.
      __proto__: null,
      value: Zo(r, n),
      writable: !0,
      enumerable: !0,
      configurable: !0
    }) : Object.defineProperty(e, i, {
      __proto__: null,
      value: r,
      writable: !0,
      enumerable: !0,
      configurable: !0
    });
  },
  { allOwnKeys: s }
), e), sf = (e) => (e.charCodeAt(0) === 65279 && (e = e.slice(1)), e), rf = (e, t, n, s) => {
  e.prototype = Object.create(t.prototype, s), Object.defineProperty(e.prototype, "constructor", {
    __proto__: null,
    value: e,
    writable: !0,
    enumerable: !1,
    configurable: !0
  }), Object.defineProperty(e, "super", {
    __proto__: null,
    value: t.prototype
  }), n && Object.assign(e.prototype, n);
}, of = (e, t, n, s) => {
  let r, i, o;
  const l = {};
  if (t = t || {}, e == null) return t;
  do {
    for (r = Object.getOwnPropertyNames(e), i = r.length; i-- > 0; )
      o = r[i], (!s || s(o, e, t)) && !l[o] && (t[o] = e[o], l[o] = !0);
    e = n !== !1 && wt(e);
  } while (e && (!n || n(e, t)) && e !== Object.prototype);
  return t;
}, lf = (e, t, n) => {
  e = String(e), (n === void 0 || n > e.length) && (n = e.length), n -= t.length;
  const s = e.indexOf(t, n);
  return s !== -1 && s === n;
}, cf = (e) => {
  if (!e) return null;
  if (It(e)) return e;
  let t = e.length;
  if (!sl(t)) return null;
  const n = new Array(t);
  for (; t-- > 0; )
    n[t] = e[t];
  return n;
}, af = /* @__PURE__ */ ((e) => (t) => e && t instanceof e)(typeof Uint8Array < "u" && wt(Uint8Array)), uf = (e, t) => {
  const s = (e && e[vn]).call(e);
  let r;
  for (; (r = s.next()) && !r.done; ) {
    const i = r.value;
    t.call(e, i[0], i[1]);
  }
}, ff = (e, t) => {
  let n;
  const s = [];
  for (; (n = e.exec(t)) !== null; )
    s.push(n);
  return s;
}, df = Ue("HTMLFormElement"), hf = (e) => e.toLowerCase().replace(/[-_\s]([a-z\d])(\w*)/g, function(n, s, r) {
  return s.toUpperCase() + r;
}), { propertyIsEnumerable: pf } = Object.prototype, gf = Ue("RegExp"), ol = (e, t) => {
  const n = Object.getOwnPropertyDescriptors(e), s = {};
  An(n, (r, i) => {
    let o;
    (o = t(r, i, e)) !== !1 && (s[i] = o || r);
  }), Object.defineProperties(e, s);
}, mf = (e) => {
  ol(e, (t, n) => {
    if (De(e) && ["arguments", "caller", "callee"].includes(n))
      return !1;
    const s = e[n];
    if (De(s)) {
      if (t.enumerable = !1, "writable" in t) {
        t.writable = !1;
        return;
      }
      t.set || (t.set = () => {
        throw Error("Can not rewrite read-only method '" + n + "'");
      });
    }
  });
}, yf = (e, t) => {
  const n = {}, s = (r) => {
    r.forEach((i) => {
      n[i] = !0;
    });
  };
  return It(e) ? s(e) : s(String(e).split(t)), n;
}, bf = () => {
}, _f = (e, t) => e != null && Number.isFinite(e = +e) ? e : t;
function wf(e) {
  return !!(e && De(e.append) && e[Qo] === "FormData" && e[vn]);
}
const Sf = (e) => {
  const t = /* @__PURE__ */ new WeakSet(), n = (s) => {
    if (Xt(s)) {
      if (t.has(s))
        return;
      if (Jt(s))
        return s;
      if (!("toJSON" in s)) {
        t.add(s);
        let r;
        if (zu(s)) {
          r = [];
          for (const i of s) {
            const o = n(i);
            !Lt(o) && r.push(o);
          }
        } else
          r = It(s) ? [] : {}, An(s, (i, o) => {
            const l = n(i);
            !Lt(l) && (r[o] = l);
          });
        return t.delete(s), r;
      }
    }
    return s;
  };
  return n(e);
}, Ef = Ue("AsyncFunction"), Of = (e) => e && (Xt(e) || De(e)) && De(e.then) && De(e.catch), ll = ((e, t) => e ? setImmediate : t ? ((n, s) => (At.addEventListener(
  "message",
  ({ source: r, data: i }) => {
    r === At && i === n && s.length && s.shift()();
  },
  !1
), (r) => {
  s.push(r), At.postMessage(n, "*");
}))(`axios@${Math.random()}`, []) : (n) => setTimeout(n))(typeof setImmediate == "function", De(At.postMessage)), Rf = typeof queueMicrotask < "u" ? queueMicrotask.bind(At) : typeof process < "u" && process.nextTick || ll, cl = (e) => e != null && De(e[vn]), xf = (e) => e != null && En(e, vn) && cl(e), h = {
  isArray: It,
  isArrayBuffer: nl,
  isBuffer: Jt,
  isFormData: Xu,
  isArrayBufferView: ju,
  isString: Uu,
  isNumber: sl,
  isBoolean: Mu,
  isObject: Xt,
  isPlainObject: Mn,
  isEmptyObject: Bu,
  isReadableStream: Yu,
  isRequest: Zu,
  isResponse: Qu,
  isHeaders: ef,
  isUndefined: Lt,
  isDate: $u,
  isFile: Hu,
  isReactNativeBlob: ku,
  isReactNative: qu,
  isBlob: Wu,
  isRegExp: gf,
  isFunction: De,
  isStream: Ku,
  isURLSearchParams: Gu,
  isTypedArray: af,
  isFileList: Vu,
  forEach: An,
  merge: sr,
  extend: nf,
  trim: tf,
  stripBOM: sf,
  inherits: rf,
  toFlatObject: of,
  kindOf: Sr,
  kindOfTest: Ue,
  endsWith: lf,
  toArray: cf,
  forEachEntry: uf,
  matchAll: ff,
  isHTMLForm: df,
  hasOwnProperty: Sn,
  hasOwnProp: Sn,
  // an alias to avoid ESLint no-prototype-builtins detection
  hasOwnInPrototypeChain: En,
  getSafeProp: Iu,
  toSafeFlatObject: Lu,
  reduceDescriptors: ol,
  freezeMethods: mf,
  toObjectSet: yf,
  toCamelCase: hf,
  noop: bf,
  toFiniteNumber: _f,
  findKey: rl,
  global: At,
  isContextDefined: il,
  isSpecCompliantForm: wf,
  toJSONObject: Sf,
  isAsyncFn: Ef,
  isThenable: Of,
  setImmediate: ll,
  asap: Rf,
  isIterable: cl,
  isSafeIterable: xf
}, vf = h.toObjectSet([
  "age",
  "authorization",
  "content-length",
  "content-type",
  "etag",
  "expires",
  "from",
  "host",
  "if-modified-since",
  "if-unmodified-since",
  "last-modified",
  "location",
  "max-forwards",
  "proxy-authorization",
  "referer",
  "retry-after",
  "user-agent"
]), Af = (e) => {
  const t = {};
  let n, s, r;
  return e && e.split(`
`).forEach(function(o) {
    r = o.indexOf(":"), n = o.substring(0, r).trim().toLowerCase(), s = o.substring(r + 1).trim();
    const l = h.hasOwnProp(t, n);
    !n || l && h.hasOwnProp(vf, n) || (n === "set-cookie" ? l ? t[n].push(s) : t[n] = [s] : t[n] = l ? t[n] + ", " + s : s);
  }), t;
};
function Tf(e) {
  let t = 0, n = e.length;
  for (; t < n; ) {
    const s = e.charCodeAt(t);
    if (s !== 9 && s !== 32)
      break;
    t += 1;
  }
  for (; n > t; ) {
    const s = e.charCodeAt(n - 1);
    if (s !== 9 && s !== 32)
      break;
    n -= 1;
  }
  return t === 0 && n === e.length ? e : e.slice(t, n);
}
const Cf = new RegExp("[\\u0000-\\u0008\\u000a-\\u001f\\u007f]+", "g"), Pf = new RegExp("[^\\u0009\\u0020-\\u007e\\u0080-\\u00ff]+", "g");
function Er(e, t) {
  return h.isArray(e) ? e.map((n) => Er(n, t)) : Tf(String(e).replace(t, ""));
}
const Df = (e) => Er(e, Cf), Nf = (e) => Er(e, Pf);
function al(e) {
  const t = /* @__PURE__ */ Object.create(null);
  return h.forEach(e.toJSON(), (n, s) => {
    t[s] = Nf(n);
  }), t;
}
const pi = /* @__PURE__ */ Symbol("internals");
function Qt(e) {
  return e && String(e).trim().toLowerCase();
}
function Bn(e) {
  return e === !1 || e == null ? e : h.isArray(e) ? e.map(Bn) : Df(String(e));
}
function Ff(e) {
  const t = /* @__PURE__ */ Object.create(null), n = /([^\s,;=]+)\s*(?:=\s*([^,;]+))?/g;
  let s;
  for (; s = n.exec(e); )
    t[s[1]] = s[2];
  return t;
}
const If = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
function $s(e) {
  let t = 0, n = e.length;
  for (; t < n; ) {
    const s = e.charCodeAt(t);
    if (s !== 9 && s !== 32)
      break;
    t += 1;
  }
  for (; n > t; ) {
    const s = e.charCodeAt(n - 1);
    if (s !== 9 && s !== 32)
      break;
    n -= 1;
  }
  return t === 0 && n === e.length ? e : e.slice(t, n);
}
function Lf(e) {
  const t = e.length - 1;
  if (t < 1 || e.charCodeAt(0) !== 34 || e.charCodeAt(t) !== 34)
    return e;
  let n = "";
  for (let s = 1; s < t; s++) {
    const r = e.charCodeAt(s);
    if (r === 34 || r === 92 && (s += 1, s >= t))
      return e;
    n += e[s];
  }
  return n;
}
function jf(e) {
  const t = /* @__PURE__ */ Object.create(null), n = String(e);
  let s = 0, r = !1, i = !1;
  function o(l) {
    const c = $s(n.slice(s, l)), f = c.indexOf("=");
    if (f < 1)
      return;
    const a = $s(c.slice(0, f));
    if (!If.test(a))
      return;
    const d = a.toLowerCase();
    if (d === "__proto__" || d === "constructor" || d === "prototype")
      return;
    const y = $s(c.slice(f + 1));
    t[d] = Lf(y);
  }
  for (let l = 0; l < n.length; l++) {
    const c = n.charCodeAt(l);
    r ? i ? i = !1 : c === 92 ? i = !0 : c === 34 && (r = !1) : c === 34 ? r = !0 : (c === 44 || c === 59) && (o(l), s = l + 1);
  }
  return o(n.length), t;
}
const Uf = (e) => /^[-_a-zA-Z0-9^`|~,!#$%&'*+.]+$/.test(e.trim());
function Hs(e, t, n, s, r) {
  if (h.isFunction(s))
    return s.call(this, t, n);
  if (r && (t = n), !!h.isString(t)) {
    if (h.isString(s))
      return t.indexOf(s) !== -1;
    if (h.isRegExp(s))
      return s.test(t);
  }
}
function Mf(e) {
  return e.trim().toLowerCase().replace(/([a-z\d])(\w*)/g, (t, n, s) => n.toUpperCase() + s);
}
function Bf(e, t) {
  const n = h.toCamelCase(" " + t);
  ["get", "set", "has"].forEach((s) => {
    Object.defineProperty(e, s + n, {
      // Null-proto descriptor so a polluted Object.prototype.get cannot turn
      // this data descriptor into an accessor descriptor on the way in.
      __proto__: null,
      value: function(r, i, o) {
        return this[s].call(this, t, r, i, o);
      },
      configurable: !0
    });
  });
}
let Re = class {
  constructor(t) {
    t && this.set(t);
  }
  set(t, n, s) {
    const r = this;
    function i(l, c, f) {
      const a = Qt(c);
      if (!a)
        return;
      const d = h.findKey(r, a);
      (!d || r[d] === void 0 || f === !0 || f === void 0 && r[d] !== !1) && (r[d || c] = Bn(l));
    }
    const o = (l, c) => h.forEach(l, (f, a) => i(f, a, c));
    if (h.isPlainObject(t) || t instanceof this.constructor)
      o(t, n);
    else if (h.isString(t) && (t = t.trim()) && !Uf(t))
      o(Af(t), n);
    else if (h.isObject(t) && h.isSafeIterable(t)) {
      let l = /* @__PURE__ */ Object.create(null), c, f;
      for (const a of t) {
        if (!h.isArray(a))
          throw new TypeError("Object iterator must return a key-value pair");
        f = a[0], h.hasOwnProp(l, f) ? (c = l[f], l[f] = h.isArray(c) ? [...c, a[1]] : [c, a[1]]) : l[f] = a[1];
      }
      o(l, n);
    } else
      t != null && i(n, t, s);
    return this;
  }
  get(t, n) {
    if (t = Qt(t), t) {
      const s = h.findKey(this, t);
      if (s) {
        const r = this[s];
        if (!n)
          return r;
        if (n === !0)
          return Ff(r);
        if (h.isFunction(n))
          return n.call(this, r, s);
        if (h.isRegExp(n))
          return n.exec(r);
        throw new TypeError("parser must be boolean|regexp|function");
      }
    }
  }
  has(t, n) {
    if (t = Qt(t), t) {
      const s = h.findKey(this, t);
      return !!(s && this[s] !== void 0 && (!n || Hs(this, this[s], s, n)));
    }
    return !1;
  }
  delete(t, n) {
    const s = this;
    let r = !1;
    function i(o) {
      if (o = Qt(o), o) {
        const l = h.findKey(s, o);
        l && (!n || Hs(s, s[l], l, n)) && (delete s[l], r = !0);
      }
    }
    return h.isArray(t) ? t.forEach(i) : i(t), r;
  }
  clear(t) {
    const n = Object.keys(this);
    let s = n.length, r = !1;
    for (; s--; ) {
      const i = n[s];
      (!t || Hs(this, this[i], i, t, !0)) && (delete this[i], r = !0);
    }
    return r;
  }
  normalize(t) {
    const n = this, s = {};
    return h.forEach(this, (r, i) => {
      const o = h.findKey(s, i);
      if (o) {
        n[o] = Bn(r), delete n[i];
        return;
      }
      const l = t ? Mf(i) : String(i).trim();
      l !== i && delete n[i], n[l] = Bn(r), s[l] = !0;
    }), this;
  }
  concat(...t) {
    return this.constructor.concat(this, ...t);
  }
  toJSON(t) {
    const n = /* @__PURE__ */ Object.create(null);
    return h.forEach(this, (s, r) => {
      s != null && s !== !1 && (n[r] = t && h.isArray(s) ? s.join(", ") : s);
    }), n;
  }
  [Symbol.iterator]() {
    return Object.entries(this.toJSON())[Symbol.iterator]();
  }
  toString() {
    return Object.entries(this.toJSON()).map(([t, n]) => t + ": " + n).join(`
`);
  }
  getSetCookie() {
    const t = this.get("set-cookie");
    return h.isArray(t) ? t : t == null || t === !1 ? [] : [t];
  }
  get [Symbol.toStringTag]() {
    return "AxiosHeaders";
  }
  static from(t) {
    return t instanceof this ? t : new this(t);
  }
  static parseParameters(t) {
    return jf(t);
  }
  static concat(t, ...n) {
    const s = new this(t);
    return n.forEach((r) => s.set(r)), s;
  }
  static accessor(t) {
    const s = (this[pi] = this[pi] = {
      accessors: {}
    }).accessors, r = this.prototype;
    function i(o) {
      const l = Qt(o);
      s[l] || (Bf(r, o), s[l] = !0);
    }
    return h.isArray(t) ? t.forEach(i) : i(t), this;
  }
};
Re.accessor([
  "Content-Type",
  "Content-Length",
  "Accept",
  "Accept-Encoding",
  "User-Agent",
  "Authorization"
]);
h.reduceDescriptors(Re.prototype, ({ value: e }, t) => {
  let n = t[0].toUpperCase() + t.slice(1);
  return {
    get: () => e,
    set(s) {
      this[n] = s;
    }
  };
});
h.freezeMethods(Re);
const es = "[REDACTED ****]";
function $f(e) {
  if (h.hasOwnProp(e, "toJSON"))
    return !0;
  let t = Object.getPrototypeOf(e);
  for (; t && t !== Object.prototype; ) {
    if (h.hasOwnProp(t, "toJSON"))
      return !0;
    t = Object.getPrototypeOf(t);
  }
  return !1;
}
function Hf(e, t) {
  const n = new Set(t.map((i) => String(i).toLowerCase())), s = [], r = (i) => {
    if (i === null || typeof i != "object" || h.isBuffer(i)) return i;
    if (s.indexOf(i) !== -1) return;
    i instanceof Re && (i = i.toJSON()), s.push(i);
    let o;
    if (h.isArray(i))
      o = [], i.forEach((l, c) => {
        const f = r(l);
        h.isUndefined(f) || (o[c] = f);
      });
    else {
      if (!h.isPlainObject(i) && $f(i))
        return s.pop(), i;
      o = /* @__PURE__ */ Object.create(null);
      for (const [l, c] of Object.entries(i)) {
        const f = n.has(l.toLowerCase()) ? es : r(c);
        h.isUndefined(f) || (o[l] = f);
      }
    }
    return s.pop(), o;
  };
  return r(e);
}
function gi(e) {
  try {
    return String(e);
  } catch {
    return "";
  }
}
function kf(e) {
  return e.errors.map((n) => {
    try {
      return n && n.message ? gi(n.message) : gi(n);
    } catch {
      return "";
    }
  }).filter(Boolean).join("; ") || e.name || "AggregateError";
}
let D = class ul extends Error {
  static from(t, n, s, r, i, o) {
    let l = t.message;
    !l && h.isArray(t.errors) && t.errors.length && (l = kf(t));
    const c = new ul(l, n || t.code, s, r, i);
    return Object.defineProperty(c, "cause", {
      __proto__: null,
      value: t,
      writable: !0,
      enumerable: !1,
      configurable: !0
    }), c.name = t.name, t.status != null && c.status == null && (c.status = t.status), o && Object.assign(c, o), c;
  }
  /**
   * Create an Error with the specified message, config, error code, request and response.
   *
   * @param {string} message The error message.
   * @param {string} [code] The error code (for example, 'ECONNABORTED').
   * @param {Object} [config] The config.
   * @param {Object} [request] The request.
   * @param {Object} [response] The response.
   *
   * @returns {Error} The created error.
   */
  constructor(t, n, s, r, i) {
    super(t), Object.defineProperty(this, "message", {
      // Null-proto descriptor so a polluted Object.prototype.get cannot turn
      // this data descriptor into an accessor descriptor on the way in.
      __proto__: null,
      value: t,
      enumerable: !0,
      writable: !0,
      configurable: !0
    }), this.name = "AxiosError", this.isAxiosError = !0, n && (this.code = n), s && (this.config = s), r && (this.request = r), i && (this.response = i, this.status = i.status);
  }
  toJSON() {
    const t = this.config, n = t && h.hasOwnProp(t, "redact") ? t.redact : void 0, s = h.isArray(n) && n.length > 0 ? Hf(t, n) : h.toJSONObject(t);
    return {
      // Standard
      message: this.message,
      name: this.name,
      // Microsoft
      description: this.description,
      number: this.number,
      // Mozilla
      fileName: this.fileName,
      lineNumber: this.lineNumber,
      columnNumber: this.columnNumber,
      stack: this.stack,
      // Axios
      config: s,
      code: this.code,
      status: this.status
    };
  }
};
D.ERR_BAD_OPTION_VALUE = "ERR_BAD_OPTION_VALUE";
D.ERR_BAD_OPTION = "ERR_BAD_OPTION";
D.ECONNABORTED = "ECONNABORTED";
D.ETIMEDOUT = "ETIMEDOUT";
D.ECONNREFUSED = "ECONNREFUSED";
D.ERR_NETWORK = "ERR_NETWORK";
D.ERR_FR_TOO_MANY_REDIRECTS = "ERR_FR_TOO_MANY_REDIRECTS";
D.ERR_DEPRECATED = "ERR_DEPRECATED";
D.ERR_BAD_RESPONSE = "ERR_BAD_RESPONSE";
D.ERR_BAD_REQUEST = "ERR_BAD_REQUEST";
D.ERR_CANCELED = "ERR_CANCELED";
D.ERR_NOT_SUPPORT = "ERR_NOT_SUPPORT";
D.ERR_INVALID_URL = "ERR_INVALID_URL";
D.ERR_FORM_DATA_DEPTH_EXCEEDED = "ERR_FORM_DATA_DEPTH_EXCEEDED";
const qf = null, fl = 100;
function rr(e) {
  return h.isPlainObject(e) || h.isArray(e);
}
function dl(e) {
  return h.endsWith(e, "[]") ? e.slice(0, -2) : e;
}
function ks(e, t, n) {
  return e ? e.concat(t).map(function(r, i) {
    return r = dl(r), !n && i ? "[" + r + "]" : r;
  }).join(n ? "." : "") : t;
}
function Wf(e) {
  return h.isArray(e) && !e.some(rr);
}
const Vf = h.toFlatObject(h, {}, null, function(t) {
  return /^is[A-Z]/.test(t);
});
function Rs(e, t, n) {
  if (!h.isObject(e))
    throw new TypeError("target must be an object");
  t = t || new FormData();
  const s = (R, P) => {
    const v = h.getSafeProp(n, R);
    return h.isUndefined(v) ? P : v;
  }, r = s("metaTokens", !0), i = s("visitor") || O, o = s("dots", !1), l = s("indexes", !1), c = s("Blob") || typeof Blob < "u" && Blob, f = s("maxDepth", fl), a = c && h.isSpecCompliantForm(t), d = [];
  if (!h.isFunction(i))
    throw new TypeError("visitor must be a function");
  function y(R) {
    if (R === null) return "";
    if (h.isDate(R))
      return R.toISOString();
    if (h.isBoolean(R))
      return R.toString();
    if (!a && h.isBlob(R))
      throw new D("Blob is not supported. Use a Buffer instead.");
    if (h.isArrayBuffer(R) || h.isTypedArray(R)) {
      if (a && typeof c == "function")
        return new c([R]);
      throw new D(
        "Blob is not supported. Use a Buffer instead.",
        D.ERR_NOT_SUPPORT
      );
    }
    return R;
  }
  function S(R) {
    if (R > f)
      throw new D(
        "Object is too deeply nested (" + R + " levels). Max depth: " + f,
        D.ERR_FORM_DATA_DEPTH_EXCEEDED
      );
  }
  function N(R, P) {
    if (f === 1 / 0)
      return JSON.stringify(R);
    const v = [];
    return JSON.stringify(R, function(X, W) {
      if (!h.isObject(W))
        return W;
      for (; v.length && v[v.length - 1] !== this; )
        v.pop();
      return v.push(W), S(P + v.length - 1), W;
    });
  }
  function O(R, P, v) {
    let j = R;
    if (h.isReactNative(t) && h.isReactNativeBlob(R))
      return t.append(ks(v, P, o), y(R)), !1;
    if (R && !v && typeof R == "object") {
      if (h.endsWith(P, "{}"))
        P = r ? P : P.slice(0, -2), R = N(R, 1);
      else if (h.isArray(R) && Wf(R) || (h.isFileList(R) || h.endsWith(P, "[]")) && (j = h.toArray(R)))
        return P = dl(P), j.forEach(function(W, M) {
          !(h.isUndefined(W) || W === null) && t.append(
            // eslint-disable-next-line no-nested-ternary
            l === !0 ? ks([P], M, o) : l === null ? P : P + "[]",
            y(W)
          );
        }), !1;
    }
    return rr(R) ? !0 : (t.append(ks(v, P, o), y(R)), !1);
  }
  const C = Object.assign(Vf, {
    defaultVisitor: O,
    convertValue: y,
    isVisitable: rr
  });
  function g(R, P, v = 0) {
    if (!h.isUndefined(R)) {
      if (S(v), d.indexOf(R) !== -1)
        throw new Error("Circular reference detected in " + P.join("."));
      d.push(R), h.forEach(R, function(X, W) {
        (!(h.isUndefined(X) || X === null) && i.call(t, X, h.isString(W) ? W.trim() : W, P, C)) === !0 && g(X, P ? P.concat(W) : [W], v + 1);
      }), d.pop();
    }
  }
  if (!h.isObject(e))
    throw new TypeError("data must be an object");
  return g(e), t;
}
function mi(e) {
  const t = {
    "!": "%21",
    "'": "%27",
    "(": "%28",
    ")": "%29",
    "~": "%7E",
    "%20": "+"
  };
  return encodeURIComponent(e).replace(/[!'()~]|%20/g, function(s) {
    return t[s];
  });
}
function Or(e, t) {
  this._pairs = [], e && Rs(e, this, t);
}
const hl = Or.prototype;
hl.append = function(t, n) {
  this._pairs.push([t, n]);
};
hl.toString = function(t) {
  const n = t ? (s) => t.call(this, s, mi) : mi;
  return this._pairs.map(function(r) {
    return n(r[0]) + "=" + n(r[1]);
  }, "").join("&");
};
function zf(e) {
  return encodeURIComponent(e).replace(/%3A/gi, ":").replace(/%24/g, "$").replace(/%2C/gi, ",").replace(/%20/g, "+");
}
function pl(e, t, n) {
  if (!t)
    return e;
  e = e || "";
  const s = h.isFunction(n) ? {
    serialize: n
  } : n, r = h.getSafeProp(s, "encode") || zf, i = h.getSafeProp(s, "serialize");
  let o;
  if (i ? o = i(t, s) : o = h.isURLSearchParams(t) ? t.toString() : new Or(t, s).toString(r), o) {
    const l = e.indexOf("#");
    l !== -1 && (e = e.slice(0, l)), e += (e.indexOf("?") === -1 ? "?" : "&") + o;
  }
  return e;
}
const en = /* @__PURE__ */ Symbol("internals");
function gl(e) {
  return e ? e.length : 0;
}
function yi(e) {
  if (e)
    for (; e.length && e[e.length - 1] === null; )
      e.pop();
}
function tn(e, t) {
  const n = e.handlers, s = gl(n);
  n !== t.handlersRef ? (t.handlersRef = n, t.handlerEntries.clear()) : s !== t.handlersLength && (s ? t.handlerEntries.forEach(function(i, o) {
    n[i.index] !== i.handler && t.handlerEntries.delete(o);
  }) : t.handlerEntries.clear()), t.handlersLength = s;
}
class bi {
  constructor() {
    this.handlers = [], this[en] = {
      handlersRef: this.handlers,
      handlersLength: this.handlers.length,
      handlerEntries: /* @__PURE__ */ new Map(),
      iterationDepth: 0,
      nextId: 0
    };
  }
  /**
   * Add a new interceptor to the stack
   *
   * @param {Function} fulfilled The function to handle `then` for a `Promise`
   * @param {Function} rejected The function to handle `reject` for a `Promise`
   * @param {Object} options The options for the interceptor, synchronous and runWhen
   *
   * @return {Number} An ID used to remove interceptor later
   */
  use(t, n, s) {
    const r = {
      fulfilled: t,
      rejected: n,
      synchronous: s ? s.synchronous : !1,
      runWhen: s ? s.runWhen : null
    }, i = this[en];
    this.handlers == null && (this.handlers = []), tn(this, i);
    const o = i.nextId++;
    return this.handlers.push(r), i.handlerEntries.set(o, {
      handler: r,
      index: this.handlers.length - 1
    }), i.handlersLength = this.handlers.length, o;
  }
  /**
   * Remove an interceptor from the stack
   *
   * @param {Number} id The ID that was returned by `use`
   *
   * @returns {void}
   */
  eject(t) {
    const n = this[en];
    tn(this, n);
    const s = n.handlerEntries.get(t);
    if (s) {
      if (n.handlerEntries.delete(t), this.handlers[s.index] !== s.handler)
        return;
      this.handlers[s.index] = null, n.iterationDepth || (yi(this.handlers), n.handlersLength = this.handlers.length);
    }
  }
  /**
   * Clear all interceptors from the stack
   *
   * @returns {void}
   */
  clear() {
    this.handlers && (this.handlers = [], tn(this, this[en]));
  }
  /**
   * Iterate over all the registered interceptors
   *
   * This method is particularly useful for skipping over any
   * interceptors that may have become `null` calling `eject`.
   *
   * @param {Function} fn The function to call for each interceptor
   *
   * @returns {void}
   */
  forEach(t) {
    const n = this[en];
    tn(this, n), n.iterationDepth++;
    try {
      h.forEach(this.handlers, function(r) {
        r !== null && t(r);
      });
    } finally {
      --n.iterationDepth || (tn(this, n), yi(this.handlers), n.handlersLength = gl(this.handlers));
    }
  }
}
const Rr = {
  silentJSONParsing: !0,
  forcedJSONParsing: !0,
  clarifyTimeoutError: !1,
  legacyInterceptorReqResOrdering: !0,
  advertiseZstdAcceptEncoding: !1,
  validateStatusUndefinedResolves: !0
}, Kf = typeof URLSearchParams < "u" ? URLSearchParams : Or, Jf = typeof FormData < "u" ? FormData : null, Xf = typeof Blob < "u" ? Blob : null, Gf = {
  isBrowser: !0,
  classes: {
    URLSearchParams: Kf,
    FormData: Jf,
    Blob: Xf
  },
  protocols: ["http", "https", "file", "blob", "url", "data"]
}, xr = typeof window < "u" && typeof document < "u", ir = typeof navigator == "object" && navigator || void 0, Yf = xr && (!ir || ["ReactNative", "NativeScript", "NS"].indexOf(ir.product) < 0), Zf = typeof WorkerGlobalScope < "u" && // eslint-disable-next-line no-undef
self instanceof WorkerGlobalScope && typeof self.importScripts == "function", Qf = xr && window.location.href || "http://localhost", ed = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  hasBrowserEnv: xr,
  hasStandardBrowserEnv: Yf,
  hasStandardBrowserWebWorkerEnv: Zf,
  navigator: ir,
  origin: Qf
}, Symbol.toStringTag, { value: "Module" })), ye = {
  ...ed,
  ...Gf
};
function td(e, t) {
  return Rs(e, new ye.classes.URLSearchParams(), {
    visitor: function(n, s, r, i) {
      return ye.isNode && h.isBuffer(n) ? (this.append(s, n.toString("base64")), !1) : i.defaultVisitor.apply(this, arguments);
    },
    ...t
  });
}
const _i = fl;
function ml(e) {
  if (e > _i)
    throw new D(
      "FormData field is too deeply nested (" + e + " levels). Max depth: " + _i,
      D.ERR_FORM_DATA_DEPTH_EXCEEDED
    );
}
function nd(e) {
  const t = [], n = /[^.[\]]+|\[([^.[\]]*)]/g;
  let s;
  for (; (s = n.exec(e)) !== null; )
    ml(t.length), t.push(s[0] === "[]" ? "" : s[1] || s[0]);
  return t;
}
function sd(e) {
  const t = {}, n = Object.keys(e);
  let s;
  const r = n.length;
  let i;
  for (s = 0; s < r; s++)
    i = n[s], t[i] = e[i];
  return t;
}
function yl(e) {
  function t(n, s, r, i) {
    ml(i);
    let o = n[i++];
    if (o === "__proto__") return !0;
    const l = Number.isFinite(+o), c = i >= n.length;
    return o = !o && h.isArray(r) ? r.length : o, c ? (h.hasOwnProp(r, o) ? r[o] = h.isArray(r[o]) ? r[o].concat(s) : [r[o], s] : r[o] = s, !l) : ((!h.hasOwnProp(r, o) || !h.isObject(r[o])) && (r[o] = []), t(n, s, r[o], i) && h.isArray(r[o]) && (r[o] = sd(r[o])), !l);
  }
  if (h.isFormData(e) && h.isFunction(e.entries)) {
    const n = {};
    return h.forEachEntry(e, (s, r) => {
      t(nd(s), r, n, 0);
    }), n;
  }
  return null;
}
const bl = Object.freeze([
  "get",
  "delete",
  "head",
  "options",
  "post",
  "put",
  "patch",
  "purge",
  "link",
  "unlink",
  "query"
]), $t = (e, t) => e != null && h.hasOwnProp(e, t) ? e[t] : void 0;
function rd(e, t, n) {
  if (h.isString(e))
    try {
      return (t || JSON.parse)(e), h.trim(e);
    } catch (s) {
      if (s.name !== "SyntaxError")
        throw s;
    }
  return (n || JSON.stringify)(e);
}
const Tn = {
  transitional: Rr,
  adapter: ["xhr", "http", "fetch"],
  transformRequest: [
    function(t, n) {
      const s = n.getContentType() || "", r = s.indexOf("application/json") > -1, i = h.isObject(t);
      if (i && h.isHTMLForm(t) && (t = new FormData(t)), h.isFormData(t))
        return r ? JSON.stringify(yl(t)) : t;
      if (h.isArrayBuffer(t) || h.isBuffer(t) || h.isStream(t) || h.isFile(t) || h.isBlob(t) || h.isReadableStream(t))
        return t;
      if (h.isArrayBufferView(t))
        return t.buffer;
      if (h.isURLSearchParams(t))
        return n.setContentType("application/x-www-form-urlencoded;charset=utf-8", !1), t.toString();
      let l;
      if (i) {
        const c = $t(this, "formSerializer");
        if (s.indexOf("application/x-www-form-urlencoded") > -1)
          return td(t, c).toString();
        if ((l = h.isFileList(t)) || s.indexOf("multipart/form-data") > -1) {
          const f = $t(this, "env"), a = f && f.FormData;
          return Rs(
            l ? { "files[]": t } : t,
            a && new a(),
            c
          );
        }
      }
      return i || r ? (n.setContentType("application/json", !1), rd(t)) : t;
    }
  ],
  transformResponse: [
    function(t) {
      const n = $t(this, "transitional") || Tn.transitional, s = n && n.forcedJSONParsing, r = $t(this, "responseType"), i = r === "json";
      if (h.isResponse(t) || h.isReadableStream(t))
        return t;
      if (t && h.isString(t) && (s && !r || i)) {
        const l = !(n && n.silentJSONParsing) && i;
        try {
          return JSON.parse(t, $t(this, "parseReviver"));
        } catch (c) {
          if (l)
            throw c.name === "SyntaxError" ? D.from(c, D.ERR_BAD_RESPONSE, this, null, $t(this, "response")) : c;
        }
      }
      return t;
    }
  ],
  /**
   * A timeout in milliseconds to abort a request. If set to 0 (default) a
   * timeout is not created.
   */
  timeout: 0,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN",
  maxContentLength: -1,
  maxBodyLength: -1,
  env: {
    FormData: ye.classes.FormData,
    Blob: ye.classes.Blob
  },
  validateStatus: function(t) {
    return t >= 200 && t < 300;
  },
  headers: {
    common: {
      Accept: "application/json, text/plain, */*",
      "Content-Type": void 0
    }
  }
};
h.forEach(bl, (e) => {
  Tn.headers[e] = {};
});
function qs(e, t) {
  const n = this || Tn, s = t || n, r = Re.from(s.headers);
  let i = s.data;
  return h.forEach(e, function(l) {
    i = l.call(n, i, r.normalize(), t ? t.status : void 0);
  }), r.normalize(), i;
}
function _l(e) {
  return !!(e && e.__CANCEL__);
}
let Cn = class extends D {
  /**
   * A `CanceledError` is an object that is thrown when an operation is canceled.
   *
   * @param {string=} message The message.
   * @param {Object=} config The config.
   * @param {Object=} request The request.
   *
   * @returns {CanceledError} The created error.
   */
  constructor(t, n, s) {
    super(t ?? "canceled", D.ERR_CANCELED, n, s), this.name = "CanceledError", this.__CANCEL__ = !0;
  }
};
function wl(e, t, n) {
  const s = n.config.validateStatus;
  !n.status || !s || s(n.status) ? e(n) : t(new D(
    "Request failed with status code " + n.status,
    n.status >= 400 && n.status < 500 ? D.ERR_BAD_REQUEST : D.ERR_BAD_RESPONSE,
    n.config,
    n.request,
    n
  ));
}
const id = /[\t\n\r]/g;
function Sl(e) {
  if (typeof e != "string")
    return e;
  let t = 0;
  for (; t < e.length && e.charCodeAt(t) <= 32; )
    t++;
  return e.slice(t).replace(id, "");
}
function Ws(e) {
  const t = /^([-+\w]{1,25}):(?:\/\/)?/.exec(e);
  return t && t[1] || "";
}
function od(e, t) {
  e = e || 10;
  const n = new Array(e), s = new Array(e);
  let r = 0, i = 0, o;
  return t = t !== void 0 ? t : 1e3, function(c) {
    const f = Date.now(), a = s[i];
    o || (o = f), n[r] = c, s[r] = f;
    let d = i, y = 0;
    for (; d !== r; )
      y += n[d++], d = d % e;
    if (r = (r + 1) % e, r === i && (i = (i + 1) % e), f - o < t)
      return;
    const S = a && f - a;
    return S ? Math.round(y * 1e3 / S) : void 0;
  };
}
function ld(e, t) {
  let n = 0, s = 1e3 / t, r, i;
  const o = (a, d = Date.now()) => {
    n = d, r = null, i && (clearTimeout(i), i = null), e(...a);
  };
  return [(...a) => {
    const d = Date.now(), y = d - n;
    y >= s ? o(a, d) : (r = a, i || (i = setTimeout(() => {
      i = null, o(r);
    }, s - y)));
  }, () => r && o(r), (...a) => o(a)];
}
const ts = (e, t, n = 3) => {
  let s = 0;
  const r = od(50, 250);
  return ld((i) => {
    if (!i || !h.isNumber(i.loaded))
      return;
    const o = i.loaded, l = i.lengthComputable ? i.total : void 0, c = Math.max(0, l != null ? Math.min(o, l) : o), f = Math.max(0, c - s), a = r(f);
    s = Math.max(s, c);
    const d = {
      loaded: c,
      total: l,
      progress: l ? c / l : void 0,
      bytes: f,
      rate: a || void 0,
      estimated: a && l ? (l - c) / a : void 0,
      event: i,
      lengthComputable: l != null,
      [t ? "download" : "upload"]: !0
    };
    e(d);
  }, n);
}, wi = (e, t) => {
  const n = e != null;
  return [
    (s) => t[0]({
      lengthComputable: n,
      total: e,
      loaded: s
    }),
    t[1]
  ];
}, Si = (e, t = h.asap) => (...n) => t(() => e(...n)), cd = ye.hasStandardBrowserEnv ? /* @__PURE__ */ ((e, t) => (n) => (n = new URL(n, ye.origin), e.protocol === n.protocol && e.host === n.host && (t || e.port === n.port)))(
  new URL(ye.origin),
  ye.navigator && /(msie|trident)/i.test(ye.navigator.userAgent)
) : () => !0, ad = ye.hasStandardBrowserEnv ? (
  // Standard browser envs support document.cookie
  {
    write(e, t, n, s, r, i, o) {
      if (typeof document > "u") return;
      const l = [`${e}=${encodeURIComponent(t)}`];
      h.isNumber(n) && l.push(`expires=${new Date(n).toUTCString()}`), h.isString(s) && l.push(`path=${s}`), h.isString(r) && l.push(`domain=${r}`), i === !0 && l.push("secure"), h.isString(o) && l.push(`SameSite=${o}`), document.cookie = l.join("; ");
    },
    read(e) {
      if (typeof document > "u") return null;
      const t = document.cookie.split(";");
      for (let n = 0; n < t.length; n++) {
        const s = t[n].replace(/^\s+/, ""), r = s.indexOf("=");
        if (r !== -1 && s.slice(0, r) === e)
          try {
            return decodeURIComponent(s.slice(r + 1));
          } catch {
            return s.slice(r + 1);
          }
      }
      return null;
    },
    remove(e) {
      this.write(e, "", Date.now() - 864e5, "/");
    }
  }
) : (
  // Non-standard browser env (web workers, react-native) lack needed support.
  {
    write() {
    },
    read() {
      return null;
    },
    remove() {
    }
  }
);
function ud(e) {
  return typeof e != "string" ? !1 : /^([a-z][a-z\d+\-.]*:)?\/\//i.test(e);
}
function fd(e, t) {
  if (!t)
    return e;
  let n = e.length;
  for (; n > 0 && e.charCodeAt(n - 1) === 47; )
    n--;
  return e.slice(0, n) + "/" + t.replace(/^\/+/, "");
}
const dd = /^https?:(?!\/\/)/i;
function hd(e) {
  return e && e.replace(/(^|&)([^=&]*=)?[^&]+/g, (t, n, s = "") => `${n}${s}${es}`);
}
function pd(e) {
  const t = e.replace(/^(https?:\/{0,2})[^/?#]*@/i, `$1${es}@`), n = t.indexOf("#"), r = (n === -1 ? t : t.slice(0, n)).replace(
    /([?&][^=&#]*=)[^&#]*/g,
    `$1${es}`
  );
  return n === -1 ? r : `${r}#${hd(t.slice(n + 1))}`;
}
function Ei(e, t) {
  if (typeof e == "string") {
    const n = Sl(e);
    if (dd.test(n))
      throw new D(
        `Invalid URL ${JSON.stringify(pd(n))}: missing "//" after protocol`,
        D.ERR_INVALID_URL,
        t
      );
  }
}
function El(e, t, n, s) {
  Ei(t, s);
  let r = !ud(t);
  return e && (r || n === !1) ? (Ei(e, s), fd(e, t)) : t;
}
const Oi = (e) => e instanceof Re ? { ...e } : e, gd = (e) => Object.getOwnPropertySymbols && Object.getOwnPropertyDescriptor ? Object.keys(e).concat(
  Object.getOwnPropertySymbols(e).filter(
    (t) => Object.getOwnPropertyDescriptor(e, t).enumerable
  )
) : Object.keys(e);
function jt(e, t) {
  e = e || {}, t = t || {};
  const n = /* @__PURE__ */ Object.create(null);
  Object.defineProperty(n, "hasOwnProperty", {
    // Null-proto descriptor so a polluted Object.prototype.get cannot turn
    // this data descriptor into an accessor descriptor on the way in.
    __proto__: null,
    value: Object.prototype.hasOwnProperty,
    enumerable: !1,
    writable: !0,
    configurable: !0
  });
  function s(a, d, y, S) {
    return h.isPlainObject(a) && h.isPlainObject(d) ? h.merge.call({ caseless: S }, a, d) : h.isPlainObject(d) ? h.merge({}, d) : h.isArray(d) ? d.slice() : d;
  }
  function r(a, d, y, S) {
    if (h.isUndefined(d)) {
      if (!h.isUndefined(a))
        return s(void 0, a, y, S);
    } else return s(a, d, y, S);
  }
  function i(a, d) {
    if (!h.isUndefined(d))
      return s(void 0, d);
  }
  function o(a, d) {
    if (h.isUndefined(d)) {
      if (!h.isUndefined(a))
        return s(void 0, a);
    } else return s(void 0, d);
  }
  function l(a) {
    const d = h.hasOwnProp(t, "transitional") ? t.transitional : void 0;
    if (!h.isUndefined(d))
      if (h.isPlainObject(d)) {
        if (h.hasOwnProp(d, a))
          return d[a];
      } else
        return;
    const y = h.hasOwnProp(e, "transitional") ? e.transitional : void 0;
    if (h.isPlainObject(y) && h.hasOwnProp(y, a))
      return y[a];
  }
  function c(a, d, y) {
    if (h.hasOwnProp(t, y))
      return s(a, d);
    if (h.hasOwnProp(e, y))
      return s(void 0, a);
  }
  const f = {
    url: i,
    method: i,
    data: i,
    baseURL: o,
    transformRequest: o,
    transformResponse: o,
    paramsSerializer: o,
    timeout: o,
    timeoutErrorMessage: o,
    withCredentials: o,
    withXSRFToken: o,
    adapter: o,
    responseType: o,
    xsrfCookieName: o,
    xsrfHeaderName: o,
    onUploadProgress: o,
    onDownloadProgress: o,
    decompress: o,
    maxContentLength: o,
    maxBodyLength: o,
    beforeRedirect: o,
    transport: o,
    httpAgent: o,
    httpsAgent: o,
    cancelToken: o,
    socketPath: o,
    allowedSocketPaths: o,
    responseEncoding: o,
    validateStatus: c,
    headers: (a, d, y) => r(Oi(a), Oi(d), y, !0)
  };
  return h.forEach(gd({ ...e, ...t }), function(d) {
    if (d === "__proto__" || d === "constructor" || d === "prototype") return;
    const y = h.hasOwnProp(f, d) ? f[d] : r, S = h.hasOwnProp(e, d) ? e[d] : void 0, N = h.hasOwnProp(t, d) ? t[d] : void 0, O = y(S, N, d);
    h.isUndefined(O) && y !== c || (n[d] = O);
  }), h.hasOwnProp(t, "validateStatus") && h.isUndefined(t.validateStatus) && l("validateStatusUndefinedResolves") === !1 && (h.hasOwnProp(e, "validateStatus") ? n.validateStatus = s(void 0, e.validateStatus) : delete n.validateStatus), n;
}
const md = ["content-type", "content-length"];
function yd(e, t, n) {
  if (n !== "content-only") {
    e.set(t);
    return;
  }
  Object.entries(t || {}).forEach(([s, r]) => {
    md.includes(s.toLowerCase()) && e.set(s, r);
  });
}
const bd = (e) => encodeURIComponent(e).replace(
  /%([0-9A-F]{2})/gi,
  (t, n) => String.fromCharCode(parseInt(n, 16))
);
function Ol(e) {
  const t = jt({}, e), n = (y) => h.hasOwnProp(t, y) ? t[y] : void 0, s = n("data");
  let r = n("withXSRFToken");
  const i = n("xsrfHeaderName"), o = n("xsrfCookieName");
  let l = n("headers");
  const c = n("auth"), f = n("baseURL"), a = n("allowAbsoluteUrls"), d = n("url");
  if (t.headers = l = Re.from(l), t.url = pl(
    El(f, d, a, t),
    n("params"),
    n("paramsSerializer")
  ), c) {
    const y = h.getSafeProp(c, "username") || "", S = h.getSafeProp(c, "password") || "";
    try {
      l.set(
        "Authorization",
        "Basic " + btoa(y + ":" + (S ? bd(S) : ""))
      );
    } catch (N) {
      throw D.from(N, D.ERR_BAD_OPTION_VALUE, e);
    }
  }
  if (h.isFormData(s)) {
    const y = h.getSafeProp(s, "getHeaders");
    ye.hasStandardBrowserEnv || ye.hasStandardBrowserWebWorkerEnv || h.isReactNative(s) ? l.setContentType(void 0) : h.isFunction(y) && yd(l, y.call(s), n("formDataHeaderPolicy"));
  }
  if (ye.hasStandardBrowserEnv && (h.isFunction(r) && (r = r(t)), r === !0 || r == null && cd(t.url))) {
    const S = i && o && ad.read(o);
    S && l.set(i, S);
  }
  return t;
}
const _d = typeof XMLHttpRequest < "u", wd = _d && function(e) {
  return new Promise(function(n, s) {
    const r = Ol(e);
    let i = r.data;
    const o = Re.from(r.headers).normalize();
    let { responseType: l, onUploadProgress: c, onDownloadProgress: f } = r, a, d, y, S, N, O;
    function C() {
      S && S(), N && N(), r.cancelToken && r.cancelToken.unsubscribe(a), r.signal && r.signal.removeEventListener("abort", a);
    }
    let g = new XMLHttpRequest();
    g.open(r.method.toUpperCase(), r.url, !0), g.timeout = r.timeout;
    function R(v) {
      if (!g)
        return;
      if (g.status === 0 && (Ws(Sl(r.url)) || Ws(ye.origin)) !== "file" && !(g.responseURL && g.responseURL.startsWith("file:"))) {
        s(new D("Request aborted", D.ECONNABORTED, e, g)), C(), g = null;
        return;
      }
      try {
        v ? O && O(v) : N && N();
      } catch (M) {
        setTimeout(() => {
          throw M;
        });
      }
      if (!g)
        return;
      const j = Re.from(
        "getAllResponseHeaders" in g && g.getAllResponseHeaders()
      ), W = {
        data: !l || l === "text" || l === "json" ? g.responseText : g.response,
        status: g.status,
        statusText: g.statusText,
        headers: j,
        config: e,
        request: g
      };
      wl(
        function(k) {
          n(k), C();
        },
        function(k) {
          s(k), C();
        },
        W
      ), g = null;
    }
    "onloadend" in g ? g.onloadend = R : g.onreadystatechange = function() {
      !g || g.readyState !== 4 || g.status === 0 && !(g.responseURL && g.responseURL.startsWith("file:")) || setTimeout(R);
    }, g.onabort = function() {
      g && (s(new D("Request aborted", D.ECONNABORTED, e, g)), C(), g = null);
    }, g.onerror = function(j) {
      const X = j && j.message ? j.message : "Network Error", W = new D(X, D.ERR_NETWORK, e, g);
      W.event = j || null, s(W), C(), g = null;
    }, g.ontimeout = function() {
      let j = r.timeout ? "timeout of " + r.timeout + "ms exceeded" : "timeout exceeded";
      const X = r.transitional || Rr;
      r.timeoutErrorMessage && (j = r.timeoutErrorMessage), s(
        new D(
          j,
          X.clarifyTimeoutError ? D.ETIMEDOUT : D.ECONNABORTED,
          e,
          g
        )
      ), C(), g = null;
    }, i === void 0 && o.setContentType(null), "setRequestHeader" in g && h.forEach(al(o), function(j, X) {
      g.setRequestHeader(X, j);
    }), h.isUndefined(r.withCredentials) || (g.withCredentials = !!r.withCredentials), l && l !== "json" && (g.responseType = r.responseType), f && ([y, N, O] = ts(
      f,
      !0
    ), g.addEventListener("progress", y)), c && g.upload && ([d, S] = ts(c), g.upload.addEventListener("progress", d), g.upload.addEventListener("loadend", S)), (r.cancelToken || r.signal) && (a = (v) => {
      g && (s(!v || v.type ? new Cn(null, e, g) : v), g.abort(), C(), g = null);
    }, r.cancelToken && r.cancelToken.subscribe(a), r.signal && (r.signal.aborted ? a() : r.signal.addEventListener("abort", a)));
    const P = Ws(r.url);
    if (P && !ye.protocols.includes(P)) {
      s(
        new D(
          "Unsupported protocol " + P + ":",
          D.ERR_BAD_REQUEST,
          e
        )
      ), C();
      return;
    }
    g.send(i || null);
  });
}, Sd = (e, t) => {
  if (e = e ? e.filter(Boolean) : [], !t && !e.length)
    return;
  const n = new AbortController();
  let s = !1;
  const r = function(c) {
    if (!s) {
      s = !0, o();
      const f = c instanceof Error ? c : this.reason;
      n.abort(
        f instanceof D ? f : new Cn(f instanceof Error ? f.message : f)
      );
    }
  };
  let i = t && setTimeout(() => {
    i = null, r(new D(`timeout of ${t}ms exceeded`, D.ETIMEDOUT));
  }, t);
  const o = () => {
    e && (i && clearTimeout(i), i = null, e.forEach((c) => {
      c.unsubscribe ? c.unsubscribe(r) : c.removeEventListener("abort", r);
    }), e = null);
  };
  e.forEach((c) => {
    if (!s) {
      if (c.aborted) {
        r.call(c);
        return;
      }
      c.addEventListener("abort", r, { once: !0 });
    }
  });
  const { signal: l } = n;
  return l.unsubscribe = () => h.asap(o), l;
}, Ed = function* (e, t) {
  let n = e.byteLength;
  if (n < t) {
    yield e;
    return;
  }
  let s = 0, r;
  for (; s < n; )
    r = s + t, yield e.slice(s, r), s = r;
}, Od = async function* (e, t) {
  for await (const n of Rd(e))
    yield* Ed(n, t);
}, Rd = async function* (e) {
  if (e[Symbol.asyncIterator]) {
    yield* e;
    return;
  }
  const t = e.getReader();
  try {
    for (; ; ) {
      const { done: n, value: s } = await t.read();
      if (n)
        break;
      yield s;
    }
  } finally {
    await t.cancel();
  }
}, Ri = (e, t, n, s) => {
  const r = Od(e, t);
  let i = 0, o, l = (c) => {
    o || (o = !0, s && s(c));
  };
  return new ReadableStream(
    {
      async pull(c) {
        try {
          const { done: f, value: a } = await r.next();
          if (f) {
            l(), c.close();
            return;
          }
          let d = a.byteLength;
          if (n) {
            let y = i += d;
            n(y);
          }
          c.enqueue(new Uint8Array(a));
        } catch (f) {
          throw l(f), f;
        }
      },
      cancel(c) {
        return l(c), r.return();
      }
    },
    {
      highWaterMark: 2
    }
  );
}, xi = (e) => e >= 48 && e <= 57 || e >= 65 && e <= 70 || e >= 97 && e <= 102, Rl = (e, t, n) => t + 2 < n && xi(e.charCodeAt(t + 1)) && xi(e.charCodeAt(t + 2)), vi = (e) => e <= 57 ? e - 48 : (e & 223) - 55, xd = (e) => e >= 65 && e <= 90 || // A-Z
e >= 97 && e <= 122 || // a-z
e >= 48 && e <= 57 || // 0-9
e === 43 || // +
e === 47 || // /
e === 45 || // - (base64url)
e === 95, vd = (e) => e === 9 || e === 10 || e === 12 || e === 13 || e === 32, Ad = (e) => {
  const t = Math.floor(e / 4), n = e % 4;
  return t * 3 + (n === 2 ? 1 : n === 3 ? 2 : 0);
}, Td = (e) => {
  const t = e.length;
  let n = 0;
  return t > 0 && e.charCodeAt(t - 1) === 61 && (n++, t > 1 && e.charCodeAt(t - 2) === 61 && n++), Math.floor((t - n) * 3 / 4);
}, Cd = (e) => {
  const t = e.length;
  let n = 0, s = 0, r = !1;
  for (let i = 0; i < t; i++) {
    let o = e.charCodeAt(i);
    if (o === 37 && Rl(e, i, t) && (o = vi(e.charCodeAt(i + 1)) * 16 + vi(e.charCodeAt(i + 2)), i += 2), !vd(o)) {
      if (o === 61) {
        s++;
        continue;
      }
      if (!xd(o) || s > 0) {
        r = !0;
        continue;
      }
      n++;
    }
  }
  return r || s > 2 || s > 0 && (n + s) % 4 !== 0 || n % 4 === 1 ? Td(e) : Ad(n);
}, Pd = (e, t) => {
  if (!e || typeof e != "string" || !e.startsWith("data:")) return 0;
  const n = e.indexOf(",");
  if (n < 0) return 0;
  const s = e.slice(5, n), r = e.slice(n + 1);
  if (/;base64/i.test(s))
    return t(r);
  let o = 0;
  for (let l = 0, c = r.length; l < c; l++) {
    const f = r.charCodeAt(l);
    if (f === 37 && Rl(r, l, c))
      o += 1, l += 2;
    else if (f < 128)
      o += 1;
    else if (f < 2048)
      o += 2;
    else if (f >= 55296 && f <= 56319 && l + 1 < c) {
      const a = r.charCodeAt(l + 1);
      a >= 56320 && a <= 57343 ? (o += 4, l++) : o += 3;
    } else
      o += 3;
  }
  return o;
};
function Dd(e) {
  const t = typeof e == "string" ? e.indexOf("#") : -1;
  return Pd(
    t === -1 ? e : e.slice(0, t),
    Cd
  );
}
const vr = "1.20.0", Ai = 64 * 1024, Nd = {
  cache: "default",
  redirect: "follow",
  referrer: "about:client",
  referrerPolicy: "",
  mode: "cors",
  integrity: "",
  keepalive: !1,
  priority: "auto",
  window: null
}, { isFunction: jn } = h, Fd = (e) => encodeURIComponent(e).replace(
  /%([0-9A-F]{2})/gi,
  (t, n) => String.fromCharCode(parseInt(n, 16))
), Ti = (e) => {
  if (!h.isString(e))
    return e;
  try {
    return decodeURIComponent(e);
  } catch {
    return e;
  }
}, Ci = (e, ...t) => {
  try {
    return !!e(...t);
  } catch {
    return !1;
  }
}, Id = (e) => {
  const t = e.indexOf("://");
  let n = e;
  return t !== -1 && (n = n.slice(t + 3)), n.includes("@") || n.includes(":");
}, Ld = (e) => {
  const t = h.global !== void 0 && h.global !== null ? h.global : globalThis, { ReadableStream: n, TextEncoder: s } = t;
  e = h.merge.call(
    {
      skipUndefined: !0
    },
    {
      Request: t.Request,
      Response: t.Response
    },
    e
  );
  const { fetch: r, Request: i, Response: o } = e, l = r ? jn(r) : typeof fetch == "function", c = jn(i), f = jn(o);
  if (!l)
    return !1;
  const a = l && jn(n), d = l && (typeof s == "function" ? /* @__PURE__ */ ((g) => (R) => g.encode(R))(new s()) : async (g) => new Uint8Array(await new i(g).arrayBuffer())), y = c && a && Ci(() => {
    let g = !1;
    const R = new i(ye.origin, {
      body: new n(),
      method: "POST",
      get duplex() {
        return g = !0, "half";
      }
    }), P = R.headers.has("Content-Type");
    return R.body != null && R.body.cancel(), g && !P;
  }), S = f && a && Ci(() => h.isReadableStream(new o("").body)), N = {
    stream: S && ((g) => g.body)
  };
  l && ["text", "arrayBuffer", "blob", "formData", "stream"].forEach((g) => {
    !N[g] && (N[g] = (R, P) => {
      let v = R && R[g];
      if (v)
        return v.call(R);
      throw new D(
        `Response type '${g}' is not supported`,
        D.ERR_NOT_SUPPORT,
        P
      );
    });
  });
  const O = async (g) => {
    if (g == null)
      return 0;
    if (h.isBlob(g))
      return g.size;
    if (h.isSpecCompliantForm(g))
      return (await new i(ye.origin, {
        method: "POST",
        body: g
      }).arrayBuffer()).byteLength;
    if (h.isArrayBufferView(g) || h.isArrayBuffer(g))
      return g.byteLength;
    if (h.isURLSearchParams(g) && (g = g + ""), h.isString(g))
      return (await d(g)).byteLength;
  }, C = async (g, R) => {
    const P = h.toFiniteNumber(g.getContentLength());
    return P ?? O(R);
  };
  return async (g) => {
    let {
      url: R,
      method: P,
      data: v,
      signal: j,
      cancelToken: X,
      timeout: W,
      onDownloadProgress: M,
      onUploadProgress: k,
      responseType: G,
      headers: le,
      withCredentials: de = "same-origin",
      fetchOptions: Te,
      maxContentLength: U,
      maxBodyLength: ne,
      maxRedirects: V
    } = Ol(g);
    const q = h.isNumber(U) && U > -1, Y = h.isNumber(ne) && ne > -1, nt = (z) => h.hasOwnProp(g, z) ? g[z] : void 0;
    let St = r || fetch;
    G = G ? (G + "").toLowerCase() : "text";
    let we = Sd(
      [j, X && X.toAbortSignal()],
      W
    ), ee = null;
    const ke = we && we.unsubscribe && (() => {
      we.unsubscribe();
    });
    let dt, Et = null;
    const ht = () => new D(
      "Request body larger than maxBodyLength limit",
      D.ERR_BAD_REQUEST,
      g,
      ee
    );
    try {
      let z;
      const Se = nt("auth");
      if (Se) {
        const b = h.getSafeProp(Se, "username") || "", A = h.getSafeProp(Se, "password") || "";
        z = {
          username: b,
          password: A
        };
      }
      if (Id(R)) {
        const b = new URL(R, ye.origin);
        if (!z && (b.username || b.password)) {
          const A = Ti(b.username), T = Ti(b.password);
          z = {
            username: A,
            password: T
          };
        }
        (b.username || b.password) && (b.username = "", b.password = "", R = b.href);
      }
      if (z && (le.delete("authorization"), le.set(
        "Authorization",
        "Basic " + btoa(Fd((z.username || "") + ":" + (z.password || "")))
      )), q && typeof R == "string" && R.startsWith("data:") && Dd(R) > U)
        throw new D(
          "maxContentLength size of " + U + " exceeded",
          D.ERR_BAD_RESPONSE,
          g,
          ee
        );
      if (Y && P !== "get" && P !== "head") {
        const b = await O(v);
        if (typeof b == "number" && isFinite(b) && (dt = b, b > ne))
          throw ht();
      }
      const Ot = Y && (h.isReadableStream(v) || h.isStream(v)), pt = (b, A, T) => Ri(
        b,
        Ai,
        (w) => {
          if (Y && w > ne)
            throw Et = ht();
          A && A(w);
        },
        T
      );
      if (y && P !== "get" && P !== "head" && (k || Ot)) {
        if (dt = dt ?? await C(le, v), dt !== 0 || Ot) {
          let b = new i(R, {
            method: "POST",
            body: v,
            duplex: "half"
          }), A;
          if (h.isFormData(v) && (A = b.headers.get("content-type")) && le.setContentType(A), b.body) {
            const [T, w] = k && wi(
              dt,
              ts(Si(k))
            ) || [];
            v = pt(b.body, T, w);
          }
        }
      } else if (Ot && !c && a && P !== "get" && P !== "head")
        v = pt(v);
      else if (Ot && c && !y && P !== "get" && P !== "head")
        throw new D(
          "Stream request bodies are not supported by the current fetch implementation",
          D.ERR_NOT_SUPPORT,
          g,
          ee
        );
      h.isString(de) || (de = de ? "include" : "omit");
      const Pr = c && "credentials" in i.prototype;
      if (h.isFormData(v)) {
        const b = le.getContentType();
        b && /^multipart\/form-data/i.test(b) && !/boundary=/i.test(b) && le.delete("content-type");
      }
      le.set("User-Agent", "axios/" + vr, !1);
      const u = Te == null ? Te : Object.assign(/* @__PURE__ */ Object.create(null), Te);
      u && (delete u.body, delete u.headers, delete u.method, delete u.signal, delete u.duplex, delete u.credentials);
      const p = Object.assign(/* @__PURE__ */ Object.create(null), u, {
        signal: we,
        method: P.toUpperCase(),
        headers: al(le.normalize()),
        body: v,
        duplex: "half",
        credentials: Pr ? de : void 0
      });
      c && (h.forEach(Nd, (b, A) => {
        p[A] === void 0 && (p[A] = b);
      }), p.signal === void 0 && (p.signal = null), p.body === void 0 && (p.body = null)), V === 0 && (p.redirect = "manual", u && (u.redirect = "manual")), ee = c && new i(R, p);
      let m = await (c ? St(ee, u) : St(R, p));
      const x = Re.from(m.headers);
      if (q) {
        const b = h.toFiniteNumber(x.getContentLength());
        if (b != null && b > U)
          throw new D(
            "maxContentLength size of " + U + " exceeded",
            D.ERR_BAD_RESPONSE,
            g,
            ee
          );
      }
      const E = S && (G === "stream" || G === "response");
      if (S && m.body && (M || q || E && ke)) {
        const b = {};
        ["status", "statusText", "headers"].forEach((I) => {
          b[I] = m[I];
        });
        const A = h.toFiniteNumber(x.getContentLength()), [T, w] = M && wi(
          A,
          ts(Si(M), !0)
        ) || [];
        let L = 0;
        const F = (I) => {
          if (q && (L = I, L > U))
            throw new D(
              "maxContentLength size of " + U + " exceeded",
              D.ERR_BAD_RESPONSE,
              g,
              ee
            );
          T && T(I);
        };
        m = new o(
          Ri(m.body, Ai, F, () => {
            w && w(), ke && ke();
          }),
          b
        );
      }
      G = G || "text";
      let _ = await N[h.findKey(N, G) || "text"](
        m,
        g
      );
      if (q && !S && !E) {
        let b;
        if (_ != null && (typeof _.byteLength == "number" ? b = _.byteLength : typeof _.size == "number" ? b = _.size : typeof _ == "string" && (b = typeof s == "function" ? new s().encode(_).byteLength : _.length)), typeof b == "number" && b > U)
          throw new D(
            "maxContentLength size of " + U + " exceeded",
            D.ERR_BAD_RESPONSE,
            g,
            ee
          );
      }
      return !E && ke && ke(), await new Promise((b, A) => {
        wl(b, A, {
          data: _,
          headers: Re.from(m.headers),
          status: m.status,
          statusText: m.statusText,
          config: g,
          request: ee
        });
      });
    } catch (z) {
      if (ke && ke(), we && we.aborted && we.reason instanceof D) {
        const Se = we.reason;
        throw Se.config = g, ee && (Se.request = ee), z !== Se && Object.defineProperty(Se, "cause", {
          __proto__: null,
          value: z,
          writable: !0,
          enumerable: !1,
          configurable: !0
        }), Se;
      }
      if (Et)
        throw ee && !Et.request && (Et.request = ee), Et;
      if (z instanceof D)
        throw ee && !z.request && (z.request = ee), z;
      if (z && z.name === "TypeError" && /Load failed|fetch/i.test(z.message)) {
        const Se = new D(
          "Network Error",
          D.ERR_NETWORK,
          g,
          ee,
          z && z.response
        );
        throw Object.defineProperty(Se, "cause", {
          __proto__: null,
          value: z.cause || z,
          writable: !0,
          enumerable: !1,
          configurable: !0
        }), Se;
      }
      throw D.from(z, z && z.code, g, ee, z && z.response);
    }
  };
}, jd = /* @__PURE__ */ new Map(), xl = (e) => {
  let t = e && e.env || {};
  const { fetch: n, Request: s, Response: r } = t, i = [s, r, n];
  let o = i.length, l = o, c, f, a = jd;
  for (; l--; )
    c = i[l], f = a.get(c), f === void 0 && a.set(c, f = l ? /* @__PURE__ */ new Map() : Ld(t)), a = f;
  return f;
};
xl();
const Ar = {
  http: qf,
  xhr: wd,
  fetch: {
    get: xl
  }
};
h.forEach(Ar, (e, t) => {
  if (e) {
    try {
      Object.defineProperty(e, "name", { __proto__: null, value: t });
    } catch {
    }
    Object.defineProperty(e, "adapterName", { __proto__: null, value: t });
  }
});
const Pi = (e) => `- ${e}`, Ud = (e) => h.isFunction(e) || e === null || e === !1;
function Md(e, t) {
  e = h.isArray(e) ? e : [e];
  const { length: n } = e;
  let s, r;
  const i = {};
  for (let o = 0; o < n; o++) {
    s = e[o];
    let l;
    if (r = s, !Ud(s) && (r = Ar[(l = String(s)).toLowerCase()], r === void 0))
      throw new D(`Unknown adapter '${l}'`);
    if (r && (h.isFunction(r) || (r = r.get(t))))
      break;
    i[l || "#" + o] = r;
  }
  if (!r) {
    const o = Object.entries(i).map(
      ([c, f]) => `adapter ${c} ` + (f === !1 ? "is not supported by the environment" : "is not available in the build")
    );
    let l = n ? o.length > 1 ? `since :
` + o.map(Pi).join(`
`) : " " + Pi(o[0]) : "as no adapter specified";
    throw new D(
      "There is no suitable adapter to dispatch the request " + l,
      D.ERR_NOT_SUPPORT
    );
  }
  return r;
}
const vl = {
  /**
   * Resolve an adapter from a list of adapter names or functions.
   * @type {Function}
   */
  getAdapter: Md,
  /**
   * Exposes all known adapters
   * @type {Object<string, Function|Object>}
   */
  adapters: Ar
};
function Vs(e) {
  if (e.cancelToken && e.cancelToken.throwIfRequested(), e.signal && e.signal.aborted)
    throw new Cn(null, e);
}
function zs(e) {
  const t = h.toSafeFlatObject(e);
  return Vs(t), t.headers = Re.from(h.getSafeProp(t, "headers")), t.data = qs.call(t, t.transformRequest), ["post", "put", "patch"].indexOf(t.method) !== -1 && t.headers.setContentType("application/x-www-form-urlencoded", !1), vl.getAdapter(t.adapter || Tn.adapter, t)(t).then(
    function(r) {
      Vs(t), t.response = r;
      try {
        r.data = qs.call(t, t.transformResponse, r);
      } finally {
        delete t.response;
      }
      return r.headers = Re.from(r.headers), r;
    },
    function(r) {
      if (!_l(r) && (Vs(t), r && r.response)) {
        t.response = r.response;
        try {
          r.response.data = qs.call(
            t,
            t.transformResponse,
            r.response
          );
        } finally {
          delete t.response;
        }
        r.response.headers = Re.from(r.response.headers);
      }
      return Promise.reject(r);
    }
  );
}
const xs = {};
["object", "boolean", "number", "function", "string", "symbol"].forEach((e, t) => {
  xs[e] = function(s) {
    return typeof s === e || "a" + (t < 1 ? "n " : " ") + e;
  };
});
const Di = {};
xs.transitional = function(t, n, s) {
  function r(i, o) {
    return "[Axios v" + vr + "] Transitional option '" + i + "'" + o + (s ? ". " + s : "");
  }
  return (i, o, l) => {
    if (t === !1)
      throw new D(
        r(o, " has been removed" + (n ? " in " + n : "")),
        D.ERR_DEPRECATED
      );
    return n && !Di[o] && (Di[o] = !0, console.warn(
      r(
        o,
        " has been deprecated since v" + n + " and will be removed in the near future"
      )
    )), t ? t(i, o, l) : !0;
  };
};
xs.spelling = function(t) {
  return (n, s) => (console.warn(`${s} is likely a misspelling of ${t}`), !0);
};
function Bd(e, t, n) {
  if (typeof e != "object" || e === null)
    throw new D("options must be an object", D.ERR_BAD_OPTION_VALUE);
  const s = Object.keys(e);
  let r = s.length;
  for (; r-- > 0; ) {
    const i = s[r], o = Object.prototype.hasOwnProperty.call(t, i) ? t[i] : void 0;
    if (o) {
      const l = e[i], c = l === void 0 || o(l, i, e);
      if (c !== !0)
        throw new D(
          "option " + i + " must be " + c,
          D.ERR_BAD_OPTION_VALUE
        );
      continue;
    }
    if (n !== !0)
      throw new D("Unknown option " + i, D.ERR_BAD_OPTION);
  }
}
const $n = {
  assertOptions: Bd,
  validators: xs
}, Ee = $n.validators;
let Ft = class {
  constructor(t) {
    this.defaults = t || {}, this.interceptors = {
      request: new bi(),
      response: new bi()
    };
  }
  /**
   * Dispatch a request
   *
   * @param {String|Object} configOrUrl The config specific for this request (merged with this.defaults)
   * @param {?Object} config
   *
   * @returns {Promise} The Promise to be fulfilled
   */
  async request(t, n) {
    try {
      return await this._request(t, n);
    } catch (s) {
      if (s instanceof Error)
        try {
          let r = {};
          Error.captureStackTrace ? Error.captureStackTrace(r) : r = new Error();
          const i = r.stack;
          let o = "";
          if (typeof i == "string") {
            const l = i.indexOf(`
`);
            o = l === -1 ? "" : i.slice(l + 1);
          }
          if (!s.stack)
            s.stack = o;
          else if (o) {
            const l = o.indexOf(`
`), c = l === -1 ? -1 : o.indexOf(`
`, l + 1), f = c === -1 ? "" : o.slice(c + 1);
            String(s.stack).endsWith(f) || (s.stack += `
` + o);
          }
        } catch {
        }
      throw s;
    }
  }
  _request(t, n) {
    typeof t == "string" ? (n = n || {}, n.url = t) : n = t || {}, n = jt(this.defaults, n);
    const { transitional: s, paramsSerializer: r, headers: i } = n;
    s !== void 0 && $n.assertOptions(
      s,
      {
        silentJSONParsing: Ee.transitional(Ee.boolean),
        forcedJSONParsing: Ee.transitional(Ee.boolean),
        clarifyTimeoutError: Ee.transitional(Ee.boolean),
        legacyInterceptorReqResOrdering: Ee.transitional(Ee.boolean),
        advertiseZstdAcceptEncoding: Ee.transitional(Ee.boolean),
        validateStatusUndefinedResolves: Ee.transitional(Ee.boolean)
      },
      !1
    ), r != null && (h.isFunction(r) ? n.paramsSerializer = {
      serialize: r
    } : $n.assertOptions(
      r,
      {
        encode: Ee.function,
        serialize: Ee.function
      },
      !0
    )), n.allowAbsoluteUrls !== void 0 || (this.defaults.allowAbsoluteUrls !== void 0 ? n.allowAbsoluteUrls = this.defaults.allowAbsoluteUrls : n.allowAbsoluteUrls = !0), $n.assertOptions(
      n,
      {
        baseUrl: Ee.spelling("baseURL"),
        withXsrfToken: Ee.spelling("withXSRFToken")
      },
      !0
    ), n.method = (h.getSafeProp(n, "method") || h.getSafeProp(this.defaults, "method") || "get").toLowerCase();
    let o = i && h.merge(i.common, i[n.method]);
    i && h.forEach(bl.concat("common"), (N) => {
      delete i[N];
    }), n.headers = Re.concat(o, i);
    const l = [];
    let c = !0;
    this.interceptors.request.forEach(function(O) {
      if (typeof O.runWhen == "function" && O.runWhen(n) === !1)
        return;
      c = c && O.synchronous;
      const C = n.transitional || Rr;
      C && C.legacyInterceptorReqResOrdering ? l.unshift(O.fulfilled, O.rejected) : l.push(O.fulfilled, O.rejected);
    });
    const f = [];
    this.interceptors.response.forEach(function(O) {
      f.push(O.fulfilled, O.rejected);
    });
    let a, d = 0, y;
    if (!c) {
      const N = [zs.bind(this), void 0];
      for (N.unshift(...l), N.push(...f), y = N.length, a = Promise.resolve(n); d < y; )
        a = a.then(N[d++], N[d++]);
      return a;
    }
    y = l.length;
    let S = n;
    for (; d < y; ) {
      const N = l[d++], O = l[d++];
      try {
        S = N ? N(S) : S;
      } catch (C) {
        if (!O) {
          a = Promise.reject(C);
          break;
        }
        try {
          const g = O.call(this, C);
          h.isThenable(g) && (a = Promise.resolve(g).then(
            () => zs.call(this, S)
          ));
        } catch (g) {
          a = Promise.reject(g);
        }
        break;
      }
    }
    if (!a)
      try {
        a = zs.call(this, S);
      } catch (N) {
        a = Promise.reject(N);
      }
    for (d = 0, y = f.length; d < y; )
      a = a.then(f[d++], f[d++]);
    return a;
  }
  getUri(t) {
    t = jt(this.defaults, t);
    const n = El(t.baseURL, t.url, t.allowAbsoluteUrls, t);
    return pl(n, t.params, t.paramsSerializer);
  }
};
h.forEach(["delete", "get", "head", "options"], function(t) {
  Ft.prototype[t] = function(n, s) {
    return this.request(
      jt(s || {}, {
        method: t,
        url: n,
        data: s && h.hasOwnProp(s, "data") ? s.data : void 0
      })
    );
  };
});
h.forEach(["post", "put", "patch", "query"], function(t) {
  function n(s) {
    return function(i, o, l) {
      return this.request(
        jt(l || {}, {
          method: t,
          headers: s ? {
            "Content-Type": "multipart/form-data"
          } : {},
          url: i,
          data: o
        })
      );
    };
  }
  Ft.prototype[t] = n(), t !== "query" && (Ft.prototype[t + "Form"] = n(!0));
});
let $d = class Al {
  constructor(t) {
    if (typeof t != "function")
      throw new TypeError("executor must be a function.");
    let n;
    this.promise = new Promise(function(i) {
      n = i;
    });
    const s = this;
    this.promise.then((r) => {
      if (!s._listeners) return;
      let i = s._listeners.length;
      for (; i-- > 0; )
        s._listeners[i](r);
      s._listeners = null;
    }), this.promise.then = (r) => {
      let i;
      const o = new Promise((l) => {
        s.subscribe(l), i = l;
      }).then(r);
      return o.cancel = function() {
        s.unsubscribe(i);
      }, o;
    }, t(function(i, o, l) {
      s.reason || (s.reason = new Cn(i, o, l), n(s.reason));
    });
  }
  /**
   * Throws a `CanceledError` if cancellation has been requested.
   */
  throwIfRequested() {
    if (this.reason)
      throw this.reason;
  }
  /**
   * Subscribe to the cancel signal
   */
  subscribe(t) {
    if (this.reason) {
      t(this.reason);
      return;
    }
    this._listeners ? this._listeners.push(t) : this._listeners = [t];
  }
  /**
   * Unsubscribe from the cancel signal
   */
  unsubscribe(t) {
    if (!this._listeners)
      return;
    const n = this._listeners.indexOf(t);
    n !== -1 && this._listeners.splice(n, 1);
  }
  toAbortSignal() {
    const t = new AbortController(), n = (s) => {
      t.abort(s);
    };
    return this.subscribe(n), t.signal.unsubscribe = () => this.unsubscribe(n), t.signal;
  }
  /**
   * Returns an object that contains a new `CancelToken` and a function that, when called,
   * cancels the `CancelToken`.
   */
  static source() {
    let t;
    return {
      token: new Al(function(r) {
        t = r;
      }),
      cancel: t
    };
  }
};
function Hd(e) {
  return function(n) {
    return e.apply(null, n);
  };
}
function kd(e) {
  return h.isObject(e) && e.isAxiosError === !0;
}
const Hn = {
  Continue: 100,
  SwitchingProtocols: 101,
  Processing: 102,
  EarlyHints: 103,
  Ok: 200,
  Created: 201,
  Accepted: 202,
  NonAuthoritativeInformation: 203,
  NoContent: 204,
  ResetContent: 205,
  PartialContent: 206,
  MultiStatus: 207,
  AlreadyReported: 208,
  ImUsed: 226,
  MultipleChoices: 300,
  MovedPermanently: 301,
  Found: 302,
  SeeOther: 303,
  NotModified: 304,
  UseProxy: 305,
  Unused: 306,
  TemporaryRedirect: 307,
  PermanentRedirect: 308,
  BadRequest: 400,
  Unauthorized: 401,
  PaymentRequired: 402,
  Forbidden: 403,
  NotFound: 404,
  MethodNotAllowed: 405,
  NotAcceptable: 406,
  ProxyAuthenticationRequired: 407,
  RequestTimeout: 408,
  Conflict: 409,
  Gone: 410,
  LengthRequired: 411,
  PreconditionFailed: 412,
  /**
   * @deprecated Use `ContentTooLarge` instead.
   */
  PayloadTooLarge: 413,
  ContentTooLarge: 413,
  UriTooLong: 414,
  UnsupportedMediaType: 415,
  RangeNotSatisfiable: 416,
  ExpectationFailed: 417,
  ImATeapot: 418,
  MisdirectedRequest: 421,
  /**
   * @deprecated Use `UnprocessableContent` instead.
   */
  UnprocessableEntity: 422,
  UnprocessableContent: 422,
  Locked: 423,
  FailedDependency: 424,
  TooEarly: 425,
  UpgradeRequired: 426,
  PreconditionRequired: 428,
  TooManyRequests: 429,
  RequestHeaderFieldsTooLarge: 431,
  UnavailableForLegalReasons: 451,
  InternalServerError: 500,
  NotImplemented: 501,
  BadGateway: 502,
  ServiceUnavailable: 503,
  GatewayTimeout: 504,
  HttpVersionNotSupported: 505,
  VariantAlsoNegotiates: 506,
  InsufficientStorage: 507,
  LoopDetected: 508,
  NotExtended: 510,
  NetworkAuthenticationRequired: 511,
  WebServerReturnsAnUnknownError: 520,
  WebServerIsDown: 521,
  ConnectionTimedOut: 522,
  OriginIsUnreachable: 523,
  TimeoutOccurred: 524,
  SslHandshakeFailed: 525,
  InvalidSslCertificate: 526
};
Object.entries(Hn).forEach(([e, t]) => {
  Hn[t] === void 0 && (Hn[t] = e);
});
function Tl(e) {
  const t = new Ft(e), n = Zo(Ft.prototype.request, t);
  return h.extend(n, Ft.prototype, t, { allOwnKeys: !0 }), h.extend(n, t, null, { allOwnKeys: !0 }), n.create = function(r) {
    return Tl(jt(e, r));
  }, n;
}
const fe = Tl(Tn);
fe.Axios = Ft;
fe.CanceledError = Cn;
fe.CancelToken = $d;
fe.isCancel = _l;
fe.VERSION = vr;
fe.toFormData = Rs;
fe.AxiosError = D;
fe.Cancel = fe.CanceledError;
fe.all = function(t) {
  return Promise.all(t);
};
fe.spread = Hd;
fe.isAxiosError = kd;
fe.mergeConfig = jt;
fe.AxiosHeaders = Re;
fe.formToJSON = (e) => yl(h.isHTMLForm(e) ? new FormData(e) : e);
fe.getAdapter = vl.getAdapter;
fe.HttpStatusCode = Hn;
fe.default = fe;
const {
  Axios: Rh,
  AxiosError: xh,
  CanceledError: vh,
  isCancel: Ah,
  CancelToken: Th,
  VERSION: Ch,
  all: Ph,
  Cancel: Dh,
  isAxiosError: Nh,
  spread: Fh,
  toFormData: Ih,
  AxiosHeaders: Lh,
  HttpStatusCode: jh,
  formToJSON: Uh,
  getAdapter: Mh,
  mergeConfig: Bh,
  create: $h
} = fe;
function nn(e, t) {
  window.dispatchEvent(new CustomEvent("farmbot:plugin-toast", { detail: { message: e, type: t } }));
}
const Tr = () => ({
  success: (e) => nn(e, "success"),
  error: (e) => nn(e, "error"),
  warning: (e) => nn(e, "warning"),
  info: (e) => nn(e, "info"),
  add: (e, t = "info") => nn(e, t),
  remove: (e) => {
  }
}), Cl = wr("admin_token", ""), qd = wr("current_account_id", ""), Cr = fe.create({
  baseURL: "/",
  timeout: 2e4
});
let Ni = 0;
function Fi(e) {
  const t = Date.now();
  t - Ni < 5e3 || (Ni = t, Tr().error(e));
}
Cr.interceptors.request.use((e) => {
  const t = Cl.value;
  t && (e.headers["x-admin-token"] = t);
  const n = qd.value;
  return n && (e.headers["x-account-id"] = n), e;
}, (e) => Promise.reject(e));
Cr.interceptors.response.use((e) => e, (e) => {
  if (fe.isCancel(e) || e?.code === "ERR_CANCELED" || e?.config?.skipErrorToast === !0)
    return Promise.reject(e);
  const t = Tr();
  if (e.response)
    if (e.response.status === 401)
      window.location.pathname.includes("/login") || (Cl.value = "", window.location.href = "/login", t.warning("登录已过期，请重新登录"));
    else if (e.response.status >= 500) {
      const n = String(e.response.data?.error || e.response.data?.message || "");
      if (n === "账号未运行" || n === "API Timeout" || n === "Request Timeout")
        return Promise.reject(e);
      t.error(`服务器错误 ${e.response.status} ${e.response.statusText}`);
    } else
      t.error("请求失败，请联系管理员");
  else e.request ? e.code === "ECONNABORTED" ? Fi("请求超时，请稍后重试") : Fi("网络错误，无法连接到服务器") : t.error(`错误: ${e.message}`);
  return Promise.reject(e);
});
const Wd = /* @__PURE__ */ du("account", () => ({ currentAccountId: wr("current_account_id", "") })), Vd = { class: "sc-panel" }, zd = { class: "sc-head" }, Kd = { class: "sc-head-main" }, Jd = {
  key: 0,
  class: "sc-subtitle"
}, Xd = {
  key: 1,
  class: "sc-subtitle"
}, Gd = { class: "sc-head-side" }, Yd = {
  key: 0,
  class: "sc-claimable-badge"
}, Zd = ["disabled"], Qd = {
  key: 0,
  class: "sc-empty"
}, eh = {
  key: 1,
  class: "sc-empty"
}, th = {
  key: 2,
  class: "sc-empty sc-empty-error"
}, nh = {
  key: 3,
  class: "sc-empty"
}, sh = {
  key: 4,
  class: "sc-timeline"
}, rh = { class: "sc-card-top" }, ih = { class: "sc-name" }, oh = {
  key: 0,
  class: "sc-current-badge"
}, lh = { class: "sc-when" }, ch = { class: "sc-dates" }, ah = { class: "sc-chips" }, uh = ["data-state"], fh = ["data-state"], dh = {
  key: 0,
  class: "sc-rewards"
}, hh = { key: 0 }, ph = {
  key: 1,
  class: "sc-subtitle-sep"
}, gh = { key: 2 }, mh = {
  key: 0,
  class: "sc-foot"
}, yh = /* @__PURE__ */ Nc({
  __name: "SolarCalendarPanel",
  setup(e) {
    const { currentAccountId: t } = hu(Wd()), n = Tr(), s = /* @__PURE__ */ Ct(null), r = /* @__PURE__ */ Ct(!1), i = /* @__PURE__ */ Ct(""), o = {
      claimed: "已领取",
      claimable: "可领取",
      upcoming: "未开启",
      missed: "已过期"
    }, l = _t(() => s.value ? s.value.events.reduce((O, C) => O + (C.arrival.state === "claimable" ? 1 : 0) + (C.quiz.state === "claimable" ? 1 : 0), 0) : 0), c = _t(() => s.value?.events.find((O) => O.isCurrent) || null), f = _t(() => s.value?.events.find((O) => O.phase === "future") || null);
    function a(O) {
      return O ? new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric" }).format(new Date(O * 1e3)) : "";
    }
    function d(O) {
      return O ? new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date(O * 1e3)) : "";
    }
    function y(O) {
      return O.filter((C) => C.name).map((C) => `${C.name}×${C.count}`).join(" · ");
    }
    function S(O) {
      if (O.background)
        return {
          backgroundImage: `linear-gradient(rgba(255, 250, 238, 0.88), rgba(255, 250, 238, 0.94)), url("${O.background}")`,
          backgroundSize: "cover",
          backgroundPosition: "center"
        };
    }
    async function N() {
      const O = t.value;
      if (!(!O || r.value)) {
        r.value = !0, i.value = "";
        try {
          const { data: C } = await Cr.get("/api/activity/solar-calendar", { headers: { "x-account-id": O } });
          if (String(t.value) !== String(O))
            return;
          if (C && C.ok === !1)
            throw new Error(C.error || "节令日历读取失败");
          s.value = C?.data || null;
        } catch (C) {
          String(t.value) === String(O) && (i.value = C?.response?.data?.error || C?.message || "节令日历读取失败", s.value && n.error(i.value));
        } finally {
          r.value = !1;
        }
      }
    }
    return gr(() => {
      N();
    }), (O, C) => (ae(), he("div", Vd, [
      ce("header", zd, [
        ce("div", Kd, [
          C[2] || (C[2] = ce("h3", { class: "sc-title" }, " 节令日历 ", -1)),
          s.value && c.value ? (ae(), he("p", Jd, [
            C[0] || (C[0] = Je(" 当前节令 ", -1)),
            ce("strong", null, me(c.value.name), 1),
            C[1] || (C[1] = ce("span", { class: "sc-subtitle-sep" }, "·", -1)),
            Je(me(d(s.value.serverTime)), 1)
          ])) : s.value ? (ae(), he("p", Xd, me(d(s.value.serverTime)), 1)) : ze("", !0)
        ]),
        ce("div", Gd, [
          l.value ? (ae(), he("span", Yd, me(l.value) + " 项可领取", 1)) : ze("", !0),
          ce("button", {
            class: "sc-refresh",
            disabled: r.value || !zt(t),
            onClick: N
          }, me(r.value ? "刷新中…" : "刷新"), 9, Zd)
        ])
      ]),
      zt(t) ? r.value && !s.value ? (ae(), he("div", eh, " 正在读取节令状态… ")) : i.value && !s.value ? (ae(), he("div", th, [
        ce("p", null, me(i.value), 1),
        ce("button", {
          class: "sc-refresh",
          onClick: N
        }, " 重试 ")
      ])) : s.value && !s.value.events.length ? (ae(), he("div", nh, " 暂无节令数据 ")) : s.value ? (ae(), he("div", sh, [
        (ae(!0), he(Pe, null, Vc(s.value.events, (g) => (ae(), he("div", {
          key: g.id,
          class: cs(["sc-node", [`is-${g.phase}`, { "is-current": g.isCurrent }]])
        }, [
          C[5] || (C[5] = ce("div", { class: "sc-rail" }, [
            ce("span", { class: "sc-dot" })
          ], -1)),
          ce("article", {
            class: "sc-card",
            style: ls(S(g))
          }, [
            ce("div", rh, [
              ce("h4", ih, [
                Je(me(g.name) + " ", 1),
                g.isCurrent ? (ae(), he("span", oh, "当前")) : ze("", !0)
              ]),
              ce("span", lh, [
                g.phase === "future" ? (ae(), he(Pe, { key: 0 }, [
                  Je("还有 " + me(g.daysUntil) + " 天", 1)
                ], 64)) : g.phase === "present" ? (ae(), he(Pe, { key: 1 }, [
                  Je("进行中")
                ], 64)) : (ae(), he(Pe, { key: 2 }, [
                  Je("已结束")
                ], 64))
              ])
            ]),
            ce("p", ch, me(a(g.startTime)) + " – " + me(a(g.endTime)), 1),
            ce("div", ah, [
              ce("span", {
                class: "sc-chip",
                "data-state": g.arrival.state
              }, [
                C[3] || (C[3] = ce("i", { class: "sc-chip-dot" }, null, -1)),
                Je("到达奖励 · " + me(o[g.arrival.state]), 1)
              ], 8, uh),
              ce("span", {
                class: "sc-chip",
                "data-state": g.quiz.state
              }, [
                C[4] || (C[4] = ce("i", { class: "sc-chip-dot" }, null, -1)),
                Je("答题奖励 · " + me(o[g.quiz.state]), 1),
                g.quiz.state === "claimable" && g.quiz.wrongToday ? (ae(), he(Pe, { key: 0 }, [
                  Je("（今日已答错）")
                ], 64)) : ze("", !0)
              ], 8, fh)
            ]),
            y(g.arrival.rewards) || y(g.quiz.rewards) ? (ae(), he("p", dh, [
              y(g.arrival.rewards) ? (ae(), he("span", hh, "到达：" + me(y(g.arrival.rewards)), 1)) : ze("", !0),
              y(g.arrival.rewards) && y(g.quiz.rewards) ? (ae(), he("span", ph, "·")) : ze("", !0),
              y(g.quiz.rewards) ? (ae(), he("span", gh, "答题：" + me(y(g.quiz.rewards)), 1)) : ze("", !0)
            ])) : ze("", !0)
          ], 4)
        ], 2))), 128)),
        f.value ? (ae(), he("p", mh, " 下一节令：" + me(f.value.name) + "（" + me(a(f.value.startTime)) + "，还有 " + me(f.value.daysUntil) + " 天） ", 1)) : ze("", !0)
      ])) : ze("", !0) : (ae(), he("div", Qd, " 请选择账号后查看节令日历 "))
    ]));
  }
}), bh = (e, t) => {
  const n = e.__vccOpts || e;
  for (const [s, r] of t)
    n[s] = r;
  return n;
}, _h = /* @__PURE__ */ bh(yh, [["__scopeId", "data-v-6566f3f5"]]);
function wh(e) {
  const t = su({ render: () => Pa(_h) });
  return t.use(ou()), t.mount(e), {
    unmount: () => t.unmount()
  };
}
const Hh = { mount: wh };
export {
  Hh as default,
  wh as mount
};
