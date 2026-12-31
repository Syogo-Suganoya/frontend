import type Sortable from "sortablejs";
import SortableCore, {
  AutoScroll,
  OnSpill,
} from "sortablejs/modular/sortable.core.esm";
import { parentInFlatTree } from "../common/dom/parent-in-flat-tree";

interface AutoScrollInstance {
  sortable: Sortable & { nativeDraggable: boolean };
  options: Sortable.Options & { supportPointer?: boolean };
  dragStarted(ev: { originalEvent: Event }): void;
  drop(): void;
  // eslint-disable-next-line @typescript-eslint/naming-convention
  _handleFallbackAutoScroll(ev: Event): void;
}

const findScroller = (element: Element): HTMLElement | undefined => {
  for (
    let parent = parentInFlatTree(element);
    parent;
    parent = parentInFlatTree(parent)
  ) {
    if (
      parent.scrollHeight > parent.clientHeight &&
      ["auto", "scroll"].includes(getComputedStyle(parent).overflowY)
    ) {
      return parent as HTMLElement;
    }
  }
  return undefined;
};

// Browsers scroll by themselves while a mouse drags with native drag and drop.
// Touch drags are emulated by SortableJS, which has to scroll for them, but its
// plugin only looks for something to scroll outside shadow roots, and doesn't
// follow the finger where the browser also supports native drag and drop.
class TouchAutoScroll extends (new AutoScroll() as unknown as new () => AutoScrollInstance) {
  private _foundScroller = false;

  private _moveEvent?: "pointermove" | "touchmove";

  public dragStarted(ev: { originalEvent: Event }) {
    super.dragStarted(ev);
    if (ev.originalEvent.type === "dragstart") {
      return;
    }
    if (this.options.scroll === true) {
      const scroller = findScroller(this.sortable.el);
      if (scroller) {
        this.options.scroll = scroller;
        this._foundScroller = true;
      }
    }
    if (this.sortable.nativeDraggable) {
      this._moveEvent = this.options.supportPointer
        ? "pointermove"
        : "touchmove";
      document.addEventListener(
        this._moveEvent,
        this._handleFallbackAutoScroll
      );
      // SortableJS doesn't end the drag then, so the scrolling would never stop
      document.addEventListener("pointercancel", this._handleCancel);
    }
  }

  public drop() {
    super.drop();
    if (this._foundScroller) {
      this.options.scroll = true;
      this._foundScroller = false;
    }
    if (this._moveEvent) {
      document.removeEventListener(
        this._moveEvent,
        this._handleFallbackAutoScroll
      );
      document.removeEventListener("pointercancel", this._handleCancel);
      this._moveEvent = undefined;
    }
  }

  private _handleCancel = () => this.drop();
}

SortableCore.mount(OnSpill);
SortableCore.mount(TouchAutoScroll);

export default SortableCore as typeof Sortable;

export type { Sortable as SortableInstance };
