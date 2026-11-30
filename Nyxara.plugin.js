/**
 * @name Nyx resizeable list & smooth scroll
 * @author skyalfz
 * @description Resize Discord's member list and optionally smooth its mouse-wheel scrolling.
 * @version 1.1.2
 * @source https://github.com/Skyalfz/Nyxara-slider-plugin
 * @website https://skyalfz.github.io/Nyxara-Discord-Theme/
 */

const DEFAULT_WIDTH = 240;
const MIN_WIDTH = 120;
const MAX_WIDTH = 600;

module.exports = class SkyalfzMemberlistSlider {
  constructor(meta) {
    this.meta = meta;
    this.api = new BdApi(meta.name);
    this.memberListClass = null;
    this.dragTarget = null;
    this.dragWidth = DEFAULT_WIDTH;
    this.scrollAnimations = new Map();
    this.abortController = null;
    this.resolveTimer = null;
    this.warnedAboutModule = false;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  }

  get width() {
    const savedWidth = this.api.Data.load('width');
    return Number.isFinite(savedWidth)
      ? Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, savedWidth))
      : DEFAULT_WIDTH;
  }

  set width(value) {
    this.api.Data.save('width', Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, value)));
  }

  get smoothScrolling() {
    if (this._smoothScrolling === undefined)
      this._smoothScrolling = this.api.Data.load('smooth-scrolling') ?? true;
    return this._smoothScrolling;
  }

  set smoothScrolling(value) {
    this.api.Data.save('smooth-scrolling', this._smoothScrolling = value);
  }

  start() {
    this.abortController = new AbortController();
    const options = { signal: this.abortController.signal };

    document.addEventListener('pointerdown', this.onPointerDown, options);
    document.addEventListener('pointermove', this.onPointerMove, options);
    document.addEventListener('pointerup', this.onPointerUp, options);
    document.addEventListener('pointercancel', this.onPointerUp, options);
    document.addEventListener('contextmenu', this.onContextMenu, options);
    document.addEventListener('wheel', this.onWheel, { ...options, capture: true, passive: false });

    this.applyStyle();
    if (!this.memberListClass)
      this.resolveTimer = setInterval(this.applyStyle, 1000);
  }

  stop() {
    this.abortController?.abort();
    this.abortController = null;
    clearInterval(this.resolveTimer);
    this.resolveTimer = null;
    this.cancelScrollAnimations();
    if (this.dragTarget) {
      this.dragTarget.style.removeProperty('width');
      this.dragTarget.style.removeProperty('min-width');
      this.dragTarget.style.removeProperty('max-width');
      this.dragTarget.style.removeProperty('transition');
    }
    this.dragTarget = null;
    this.api.DOM.removeStyle(`${this.meta.name}-style`);
  }

  cancelScrollAnimations() {
    for (const animation of this.scrollAnimations.values())
      cancelAnimationFrame(animation.frame);
    this.scrollAnimations.clear();
  }

  get memberListSelector() {
    if (!this.memberListClass) return null;
    return `.${this.memberListClass.trim().split(/\s+/).join('.')}`;
  }

  applyStyle = () => {
    const members = this.api.Webpack.getModule(
      this.api.Webpack.Filters.byKeys('membersWrap', 'hiddenMembers', 'roleIcon'),
    );

    if (!members?.membersWrap) {
      if (!this.warnedAboutModule) {
        this.api.Logger.warn('Waiting for Discord member-list styles to load.');
        this.warnedAboutModule = true;
      }
      return;
    }

    this.memberListClass = members.membersWrap;
    const selector = this.memberListSelector;
    this.api.DOM.addStyle(`${this.meta.name}-style`, `
      ${selector} {
        box-sizing: border-box;
        position: relative;
        width: ${this.width}px !important;
        min-width: ${this.width}px !important;
        max-width: ${this.width}px !important;
        transition: width 150ms ease, min-width 150ms ease, max-width 150ms ease;
      }

      ${selector} > * {
        box-sizing: border-box;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
      }

      ${selector} > * > * {
        box-sizing: border-box;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
      }

      ${selector} * {
        max-width: 100% !important;
      }

      ${selector}::before {
        content: "";
        position: absolute;
        z-index: 20;
        top: 0;
        left: -8px;
        width: 16px;
        height: 100%;
        cursor: ew-resize;
        touch-action: none;
      }
    `);

    clearInterval(this.resolveTimer);
    this.resolveTimer = null;
  };

  isResizeEdge(event, element) {
    const rect = element.getBoundingClientRect();
    return event.clientX >= rect.left - 8
      && event.clientX <= rect.left + 8
      && event.clientY >= rect.top
      && event.clientY <= rect.bottom;
  }

  onPointerDown = (event) => {
    if (event.button !== 0 || !this.memberListSelector) return;

    const element = event.target instanceof Element
      ? event.target.closest(this.memberListSelector)
      : null;
    if (!element || !this.isResizeEdge(event, element)) return;

    event.preventDefault();
    this.dragTarget = element;
    this.dragWidth = element.getBoundingClientRect().width;
    element.setPointerCapture(event.pointerId);
    element.style.setProperty('transition', 'none', 'important');
  };

  onPointerMove = (event) => {
    if (!this.dragTarget) return;

    const rect = this.dragTarget.getBoundingClientRect();
    const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, rect.right - event.clientX));
    this.dragWidth = width;
    this.dragTarget.style.setProperty('width', `${width}px`, 'important');
    this.dragTarget.style.setProperty('min-width', `${width}px`, 'important');
    this.dragTarget.style.setProperty('max-width', `${width}px`, 'important');
  };

  onPointerUp = () => {
    if (!this.dragTarget) return;

    const element = this.dragTarget;
    this.dragTarget = null;
    this.width = Math.round(this.dragWidth);
    element.style.removeProperty('width');
    element.style.removeProperty('min-width');
    element.style.removeProperty('max-width');
    element.style.removeProperty('transition');
    this.applyStyle();
  };

  onContextMenu = (event) => {
    if (!this.memberListSelector) return;

    const element = event.target instanceof Element
      ? event.target.closest(this.memberListSelector)
      : null;
    if (!element || !this.isResizeEdge(event, element)) return;

    event.preventDefault();
    this.width = DEFAULT_WIDTH;
    this.applyStyle();
  };

  onWheel = (event) => {
    if (!this.smoothScrolling || this.reducedMotion.matches || event.ctrlKey || event.deltaY === 0
      || !event.cancelable)
      return;

    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    let scroller = target;
    let scrollContainer = null;
    let nextTarget = null;
    while (scroller) {
      if (scroller instanceof HTMLElement) {
        const container = scroller === document.documentElement || scroller === document.body
          ? document.scrollingElement
          : scroller;
        if (container instanceof HTMLElement) {
          const overflowY = getComputedStyle(container).overflowY;
          const isDocumentScroller = container === document.scrollingElement;
          const canScroll = /(auto|scroll|overlay)/.test(overflowY) || isDocumentScroller;
          if (canScroll && container.scrollHeight > container.clientHeight) {
            const maxScroll = container.scrollHeight - container.clientHeight;
            const animation = this.scrollAnimations.get(container);
            const currentTarget = animation?.target ?? container.scrollTop;
            const delta = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE
              ? 16
              : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? container.clientHeight : 1);
            const destination = Math.min(maxScroll, Math.max(0, currentTarget + delta));

            if (destination !== currentTarget) {
              scrollContainer = container;
              nextTarget = destination;
              break;
            }
          }
        }
      }
      scroller = scroller.parentElement;
    }

    if (!scrollContainer || nextTarget === null) return;

    event.preventDefault();
    const animation = this.scrollAnimations.get(scrollContainer)
      ?? { target: scrollContainer.scrollTop, frame: null };
    animation.target = nextTarget;
    this.scrollAnimations.set(scrollContainer, animation);

    if (animation.frame !== null) return;

    const animate = () => {
      if (!scrollContainer.isConnected) {
        this.scrollAnimations.delete(scrollContainer);
        return;
      }

      const difference = animation.target - scrollContainer.scrollTop;
      if (Math.abs(difference) < 0.5) {
        scrollContainer.scrollTop = animation.target;
        this.scrollAnimations.delete(scrollContainer);
        return;
      }

      scrollContainer.scrollTop += difference * 0.28;
      animation.frame = requestAnimationFrame(animate);
    };

    animation.frame = requestAnimationFrame(animate);
  };

  getSettingsPanel() {
    const plugin = this;
    return this.api.UI.buildSettingsPanel({
      settings: [
        {
          type: 'slider',
          id: 'width',
          name: 'Member List Width',
          note: 'Set the member list width in pixels. You can also drag its left edge.',
          get value() { return plugin.width; },
          min: MIN_WIDTH,
          max: MAX_WIDTH,
          step: 10,
          markers: [120, 240, 360, 480, 600],
        },
        {
          type: 'switch',
          id: 'smoothScrolling',
          name: 'Smooth Scrolling',
          note: 'Smooth mouse-wheel scrolling throughout Discord.',
          get value() { return plugin.smoothScrolling; },
        },
      ],
      onChange: (_, id, value) => {
        if (id === 'width') {
          this.width = value;
          this.applyStyle();
        }
        else if (id === 'smoothScrolling') {
          this.smoothScrolling = value;
          if (!value) this.cancelScrollAnimations();
        }
      },
    });
  }
};
