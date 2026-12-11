// Run with JSDOM_MODULE=/absolute/path/to/jsdom node tests/designbookmark-8-interaction.mjs.
// The DOM test dependency can live in an isolated temporary npm prefix.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);
const { JSDOM } = require(process.env.JSDOM_MODULE || 'jsdom');
const dom = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true, url: 'http://localhost' });
for (const key of ['window', 'document', 'HTMLElement', 'SVGElement', 'Element', 'Node', 'Event', 'MouseEvent', 'FocusEvent', 'KeyboardEvent', 'InputEvent']) {
  if (dom.window[key]) globalThis[key] = dom.window[key];
}
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
if (!globalThis.PointerEvent) {
  globalThis.PointerEvent = class PointerEvent extends dom.window.MouseEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.isPrimary = init.isPrimary ?? true;
    }
  };
}
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
dom.window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);

const React = require('react');
const { createRoot } = require('react-dom/client');

function loadModule(entryPoint) {
  const result = buildSync({
    entryPoints: [entryPoint],
    bundle: true,
    packages: 'external',
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    write: false,
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports);
  return mod.exports;
}

const { OtpCode } = loadModule('source-registry/ui/reference/otp-code.tsx');
const { PullToRefresh } = loadModule('source-registry/ui/reference/pull-to-refresh.tsx');

const container = document.getElementById('root');
const root = createRoot(container);

// 1. OtpCode controlled sparse slot preservation (Backspace in slot 2 keeps slot 3/4 in place)
{
  let setVal;
  function ControlledHarness() {
    const [val, _setVal] = React.useState('12345');
    setVal = _setVal;
    return React.createElement(OtpCode, { value: val, onValueChange: _setVal });
  }
  await React.act(() => root.render(React.createElement(ControlledHarness)));
  let inputs = [...container.querySelectorAll('input')];
  assert.deepEqual(inputs.map((i) => i.value), ['1', '2', '3', '4', '5', '']);
  await React.act(() => {
    inputs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
  });
  inputs = [...container.querySelectorAll('input')];
  assert.deepEqual(inputs.map((i) => i.value), ['1', '2', '', '4', '5', ''], 'Backspace preserves sparse slot positions');
  // External programmatic update still overrides slots cleanly
  await React.act(() => setVal('482916'));
  assert.match(container.textContent, /Verified/);
  await React.act(() => setVal(''));
  assert.equal(container.querySelector('input').disabled, false, 'inputs re-enable immediately when controlled value clears');
  await React.act(async () => { await new Promise((r) => setTimeout(r, 80)); });
  assert.doesNotMatch(container.textContent, /Verified/);
}

// 2. OtpCode clears stale verifying status when controlled value switches to void onComplete code
{
  await React.act(() => root.render(null));
  let resolveA;
  const onCompleteA = () => new Promise((r) => { resolveA = r; });
  const onCompleteB = () => {};
  await React.act(() => root.render(React.createElement(OtpCode, { value: '12345', onComplete: onCompleteA })));
  await React.act(() => root.render(React.createElement(OtpCode, { value: '123456', onComplete: onCompleteA })));
  assert.match(container.textContent, /Verifying code/);
  assert.equal(container.querySelector('input').disabled, true);
  await React.act(() => root.render(React.createElement(OtpCode, { value: '654321', onComplete: onCompleteB })));
  assert.doesNotMatch(container.textContent, /Verifying code/);
  assert.equal(container.querySelector('input').disabled, false);
  await React.act(async () => { resolveA(true); await Promise.resolve(); });
  assert.doesNotMatch(container.textContent, /Verified/);
}

// 3. OtpCode evaluates only once when length and value change in the same render
{
  await React.act(() => root.render(null));
  const calls = [];
  const onComplete = (code) => { calls.push(code); };
  await React.act(() => root.render(React.createElement(OtpCode, { length: 6, value: '12345', onComplete })));
  await React.act(() => root.render(React.createElement(OtpCode, { length: 4, value: '1234', onComplete })));
  assert.deepEqual(calls, ['1234']);
}

// 4. OtpCode delayed error reset notifies latest onValueChange owner
{
  await React.act(() => root.render(null));
  const ownerA = [];
  const ownerB = [];
  await React.act(() => root.render(React.createElement(OtpCode, { value: '11111', expectedCode: '999999', onValueChange: (v) => ownerA.push(v) })));
  await React.act(() => root.render(React.createElement(OtpCode, { value: '111111', expectedCode: '999999', onValueChange: (v) => ownerA.push(v) })));
  await React.act(() => root.render(React.createElement(OtpCode, { value: '111111', expectedCode: '999999', onValueChange: (v) => ownerB.push(v) })));
  await React.act(async () => { await new Promise((r) => setTimeout(r, 700)); });
  assert.deepEqual(ownerA, []);
  assert.deepEqual(ownerB, ['']);
}

// 5. Uncontrolled OtpCode emits empty value on challenge change
{
  await React.act(() => root.render(null));
  const changes = [];
  await React.act(() => root.render(React.createElement(OtpCode, { length: 6, defaultValue: '123', onValueChange: (v) => changes.push(v) })));
  await React.act(() => root.render(React.createElement(OtpCode, { length: 4, defaultValue: '123', onValueChange: (v) => changes.push(v) })));
  assert.deepEqual(changes, ['']);
}

// 6. PullToRefresh imperative refresh: deduplicates in-flight, blocks post-unmount, respects pending gesture, works under StrictMode layout effect
{
  await React.act(() => root.render(null));
  let refreshCount = 0;
  let resolveReq;
  const onRefresh = () => {
    refreshCount += 1;
    return new Promise((r) => { resolveReq = r; });
  };
  const ref = React.createRef();
  await React.act(() => root.render(React.createElement(PullToRefresh, { ref, onRefresh, refreshDuration: 10 })));
  const savedHandle = ref.current;
  assert.equal(typeof savedHandle.refresh, 'function');

  // Pending pointer-down gesture blocks imperative refresh
  const region = container.querySelector('[role="region"]');
  await React.act(() => {
    region.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 50, clientY: 50, pointerId: 7, isPrimary: true }));
  });
  await React.act(() => savedHandle.refresh());
  assert.equal(refreshCount, 0, 'imperative refresh ignored during active pointer gesture');
  await React.act(() => {
    region.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 50, clientY: 50, pointerId: 7, isPrimary: true }));
  });

  // In-flight deduplication
  await React.act(() => savedHandle.refresh());
  await React.act(() => savedHandle.refresh());
  assert.equal(refreshCount, 1);
  assert.match(container.textContent, /Refreshing/);
  await React.act(async () => {
    resolveReq({ id: 'fresh-1', title: 'Fresh ping', preview: 'Arrived', time: 'now', unread: true });
    await new Promise((r) => setTimeout(r, 200));
  });
  assert.match(container.textContent, /Fresh ping/);
  assert.match(container.textContent, /Updated just now/);

  // cancel() aborts an in-flight refresh synchronously, prevents stale item insertion, and allows immediate drag takeover
  let resolveCancelled;
  const onCancellableRefresh = () => new Promise((r) => { resolveCancelled = r; });
  const cancelRef = React.createRef();
  await React.act(() => root.render(null));
  await React.act(() => root.render(React.createElement(PullToRefresh, { ref: cancelRef, onRefresh: onCancellableRefresh, refreshDuration: 60 })));
  assert.equal(typeof cancelRef.current.cancel, 'function');
  await React.act(() => cancelRef.current.refresh());
  assert.match(container.textContent, /Refreshing/);
  const cancelRegion = container.querySelector('[role="region"]');
  await React.act(() => {
    cancelRef.current.cancel();
    // Immediately start a pull gesture in the same turn (before React re-renders state)
    cancelRegion.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 50, clientY: 50, pointerId: 9, isPrimary: true }));
    cancelRegion.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 50, clientY: 160, pointerId: 9, isPrimary: true }));
  });
  assert.match(container.textContent, /Release to refresh|Pull to refresh/);
  await React.act(async () => {
    cancelRegion.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, clientX: 50, clientY: 160, pointerId: 9, isPrimary: true }));
    resolveCancelled({ id: 'stale-cancelled', title: 'Stale item', preview: 'Must not appear', time: 'now', unread: true });
    await new Promise((r) => setTimeout(r, 120));
  });
  assert.doesNotMatch(container.textContent, /Stale item/, 'cancelled refresh must never insert stale item');

  // Detached handle after unmount must not invoke onRefresh
  await React.act(() => root.render(null));
  await React.act(() => savedHandle.refresh());
  assert.equal(refreshCount, 1, 'detached handle cannot trigger onRefresh after unmount');

  // StrictMode mount-time layout effect refresh completes cleanly
  function StrictHarness() {
    const ptrRef = React.useRef(null);
    React.useLayoutEffect(() => {
      ptrRef.current?.refresh();
    }, []);
    return React.createElement(PullToRefresh, { ref: ptrRef, refreshDuration: 20 });
  }
  await React.act(() => root.render(React.createElement(React.StrictMode, null, React.createElement(StrictHarness))));
  await React.act(async () => { await new Promise((r) => setTimeout(r, 240)); });
  assert.match(container.textContent, /Updated just now/, 'StrictMode mount-time refresh completes instead of hanging');
}

await React.act(() => root.unmount());
dom.window.close();
console.log('PASS: OtpCode controlled/uncontrolled lifecycle + PullToRefresh forwardRef handle runtime regressions verified.');
