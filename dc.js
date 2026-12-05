/* ONIRIS · micro-runtime per le pagine (nessuna dipendenza, nessun tracciamento) */
(function () {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var BOOL = { disabled: 1, hidden: 1, checked: 1, selected: 1, readonly: 1, required: 1, open: 1, multiple: 1 };
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;

  function lookup(path, scope) {
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.'), s = scope, head = parts[0];
    while (s && !(head in s.v)) s = s.p;
    if (!s) return undefined;
    var v = s.v[head];
    for (var i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function evalAttr(raw, scope) {
    var m = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/.exec(raw);
    if (m) return lookup(m[1], scope);
    return raw.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
  }

  /* template -> nodi virtuali */
  function build(nodes, scope, out) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (typeof n === 'string') {
        var txt = n.indexOf('{{') < 0 ? n : n.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
        out.push(txt);
        continue;
      }
      var a = {}, k;
      for (k = 0; k < n.a.length; k++) a[n.a[k][0]] = n.a[k][1];
      if (n.t === 'sc-for') {
        var list = evalAttr(a.list || '', scope) || [], as = a.as || 'item';
        for (var j = 0; j < list.length; j++) { var v = {}; v[as] = list[j]; v.index = j; build(n.c, { v: v, p: scope }, out); }
        continue;
      }
      if (n.t === 'sc-if') { if (evalAttr(a.value || '', scope)) build(n.c, scope, out); continue; }
      var vn = { t: n.t, svg: n.svg, a: {}, on: {}, ref: null, c: [] };
      for (k = 0; k < n.a.length; k++) {
        var name = n.a[k][0], val = evalAttr(n.a[k][1], scope);
        if (name.indexOf('hint-') === 0) continue;
        if (name === 'ref') { vn.ref = val; continue; }
        if (name.length > 2 && name.slice(0, 2) === 'on' && typeof val === 'function') { vn.on[name.slice(2).toLowerCase()] = val; continue; }
        vn.a[name] = val;
      }
      build(n.c, scope, vn.c);
      out.push(vn);
    }
    return out;
  }

  /* applica i nodi virtuali al DOM reale */
  function setAttrs(el, vn) {
    var old = el.__a || {}, a = vn.a, k;
    for (k in old) if (!(k in a)) el.removeAttribute(k);
    for (k in a) {
      var v = a[k];
      if (k === 'value' && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) {
        var s = v == null ? '' : String(v);
        if (el.value !== s) el.value = s;
        continue;
      }
      if (old[k] === v && el.hasAttribute(k) === !(v == null || v === false)) continue;
      if (v == null || (v === false && (BOOL[k] || k.indexOf('aria-') !== 0))) { el.removeAttribute(k); continue; }
      if (v === true) { el.setAttribute(k, BOOL[k] ? '' : 'true'); continue; }
      el.setAttribute(k, String(v));
    }
    el.__a = a;
    var h = el.__h || (el.__h = {});
    for (k in vn.on) {
      if (!h[k]) el.addEventListener(k, (function (ev) { return function (e) { var f = el.__h[ev]; if (f) f(e); }; })(k));
      h[k] = vn.on[k];
    }
    for (k in h) if (!(k in vn.on)) h[k] = null;
  }
  function create(vn) {
    if (typeof vn === 'string') return document.createTextNode(vn);
    var el = vn.svg ? document.createElementNS(SVGNS, vn.t) : document.createElement(vn.t);
    el.__t = vn.t;
    setAttrs(el, vn);
    for (var i = 0; i < vn.c.length; i++) el.appendChild(create(vn.c[i]));
    if (typeof vn.ref === 'function') vn.ref(el);
    return el;
  }
  function patch(parent, vlist) {
    var kids = parent.childNodes, i;
    for (i = 0; i < vlist.length; i++) {
      var vn = vlist[i], cur = kids[i];
      if (!cur) { parent.appendChild(create(vn)); continue; }
      if (typeof vn === 'string') {
        if (cur.nodeType === 3) { if (cur.nodeValue !== vn) cur.nodeValue = vn; }
        else parent.replaceChild(create(vn), cur);
        continue;
      }
      if (cur.nodeType !== 1 || cur.__t !== vn.t) { parent.replaceChild(create(vn), cur); continue; }
      setAttrs(cur, vn);
      patch(cur, vn.c);
    }
    while (kids.length > vlist.length) parent.removeChild(parent.lastChild);
  }

  var inst = null, root = null, tpl = null, queued = false;
  function render() {
    queued = false;
    var vals = inst.renderVals ? inst.renderVals() : {};
    patch(root, build(tpl, { v: vals, p: null }, []));
  }
  function schedule() { if (!queued) { queued = true; Promise.resolve().then(render); } }

  window.DCLogic = function DCLogic(props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (u) {
    if (typeof u === 'function') u = u(this.state);
    this.state = Object.assign({}, this.state, u);
    schedule();
  };
  window.DCLogic.prototype.forceUpdate = function () { schedule(); };

  window.DC = {
    mount: function (Comp, template, el) {
      tpl = template; root = el; inst = new Comp({});
      render();
      if (inst.componentDidMount) inst.componentDidMount();
    }
  };
})();
