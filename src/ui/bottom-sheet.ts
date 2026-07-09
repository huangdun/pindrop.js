import type { Comment } from '../core/types';
import type { PopoverCallbacks } from './popover';
import { ThreadView, ICON_RESOLVE, ICON_RESOLVED, ICON_MORE, ICON_SEND } from './thread-view';
import { addSwipeToDismiss } from './swipe';

export class BottomSheet {
  private el: HTMLDivElement | null = null;
  private scrim: HTMLDivElement | null = null;
  private menu: HTMLDivElement | null = null;
  private currentCommentId: string | null = null;
  private readOnly = false;
  private currentUser: string | null = null;
  private threadView: ThreadView;

  constructor(
    private shadowContent: HTMLDivElement,
    private callbacks: PopoverCallbacks
  ) {
    this.threadView = new ThreadView(shadowContent, () => this.hideMenu());
  }

  setUser(name: string | null): void {
    this.currentUser = name;
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
    this.threadView.setReadOnly(readOnly);
  }

  show(comment: Comment, _position: { x: number; y: number }): void {
    this.hide();
    this.currentCommentId = comment.id;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    // Scrim
    this.scrim = document.createElement('div');
    this.scrim.className = 'pindrop-sheet-scrim';
    this.scrim.style.touchAction = 'none';
    this.scrim.addEventListener('click', () => this.hide());

    // Sheet
    this.el = document.createElement('div');
    this.el.className = 'pindrop-sheet';
    this.el.style.pointerEvents = 'auto';

    // Handle
    const handle = document.createElement('div');
    handle.className = 'pindrop-sheet-handle';
    const pill = document.createElement('div');
    pill.className = 'pindrop-sheet-handle-pill';
    handle.appendChild(pill);
    this.el.appendChild(handle);
    addSwipeToDismiss(handle, this.el, (isSwipe) => this.hide(isSwipe));

    // Titlebar (reuse popover titlebar classes)
    const titlebar = document.createElement('div');
    titlebar.className = 'pindrop-popover-titlebar';

    const titleLabel = document.createElement('span');
    titleLabel.textContent = 'Comment';
    titlebar.appendChild(titleLabel);

    const actions = document.createElement('div');
    actions.className = 'pindrop-popover-titlebar-actions';

    if (!this.readOnly) {
      const resolveBtn = document.createElement('button');
      resolveBtn.className = 'pindrop-popover-titlebar-btn';
      resolveBtn.innerHTML = comment.resolved ? ICON_RESOLVED : ICON_RESOLVE;
      resolveBtn.title = comment.resolved ? 'Reopen' : 'Resolve';
      resolveBtn.setAttribute('aria-label', comment.resolved ? 'Reopen' : 'Resolve');
      resolveBtn.addEventListener('click', () => {
        if (comment.resolved) {
          this.callbacks.onReopen(comment.id);
        } else {
          this.callbacks.onResolve(comment.id);
          this.hide();
        }
      });

      const moreBtn = document.createElement('button');
      moreBtn.className = 'pindrop-popover-titlebar-btn';
      moreBtn.innerHTML = ICON_MORE;
      moreBtn.title = 'More';
      moreBtn.setAttribute('aria-label', 'More options');
      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMenu(comment.id, moreBtn);
      });
      actions.appendChild(moreBtn);
      actions.appendChild(resolveBtn);
    }

    // No close button — the sheet is dismissed by swipe or scrim tap
    titlebar.appendChild(actions);
    this.el.appendChild(titlebar);

    // Scrollable threads area
    const scroll = document.createElement('div');
    scroll.className = 'pindrop-sheet-scroll';

    const threads = document.createElement('div');
    threads.className = 'pindrop-popover-threads';

    threads.appendChild(this.threadView.createRow(comment.author, comment.createdAt, comment.text, {
      isOwn: comment.author === this.currentUser,
      canDelete: false,
      onEdit: (newText) => { this.callbacks.onEditComment(comment.id, newText); },
    }, comment.meta?.source === 'agent'));

    for (const reply of comment.replies) {
      threads.appendChild(this.threadView.createRow(reply.author, reply.createdAt, reply.text, {
        isOwn: reply.author === this.currentUser,
        canDelete: true,
        onEdit: (newText) => { this.callbacks.onEditReply(comment.id, reply.id, newText); },
        onDelete: () => { this.callbacks.onDeleteReply(comment.id, reply.id); },
      }));
    }

    scroll.appendChild(threads);

    if (comment.resolved && comment.resolvedBy) {
      scroll.appendChild(this.threadView.createResolvedRow(comment.resolvedBy));
    }

    this.el.appendChild(scroll);

    // Reply area
    if (!this.readOnly) {
      this.el.appendChild(this.threadView.createReplyArea(
        this.currentUser,
        (text) => this.callbacks.onReply(comment.id, text),
      ));
    }

    this.shadowContent.appendChild(this.scrim);
    this.shadowContent.appendChild(this.el);
  }

  showNewComment(position: { x: number; y: number }): void {
    this.hide();
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    // Scrim
    this.scrim = document.createElement('div');
    this.scrim.className = 'pindrop-sheet-scrim';
    this.scrim.style.touchAction = 'none';
    this.scrim.addEventListener('click', () => this.hide());

    // Sheet
    this.el = document.createElement('div');
    this.el.className = 'pindrop-sheet';
    this.el.style.pointerEvents = 'auto';

    // Handle
    const handle = document.createElement('div');
    handle.className = 'pindrop-sheet-handle';
    const pill = document.createElement('div');
    pill.className = 'pindrop-sheet-handle-pill';
    handle.appendChild(pill);
    this.el.appendChild(handle);
    addSwipeToDismiss(handle, this.el, (isSwipe) => this.hide(isSwipe));

    // Titlebar
    const titlebar = document.createElement('div');
    titlebar.className = 'pindrop-popover-titlebar';

    const titleLabel = document.createElement('span');
    titleLabel.textContent = 'New Comment';
    titlebar.appendChild(titleLabel);

    // No close button — the sheet is dismissed by swipe or scrim tap
    this.el.appendChild(titlebar);

    // Input Area
    const inputArea = document.createElement('div');
    inputArea.style.cssText = 'padding:12px 16px 16px;';

    const wrap = document.createElement('div');
    wrap.className = 'pindrop-input-wrap';

    const textarea = document.createElement('textarea');
    textarea.placeholder = 'Add a comment...';
    textarea.rows = 1;

    const btn = document.createElement('button');
    btn.className = 'pindrop-send-btn';
    btn.innerHTML = ICON_SEND;
    btn.disabled = true;

    textarea.addEventListener('input', () => {
      const hasContent = !!textarea.value.trim();
      btn.disabled = !hasContent;
      wrap.classList.toggle('has-content', hasContent);
      textarea.style.height = 'auto';
      textarea.style.height = hasContent ? `${textarea.scrollHeight}px` : '';
    });

    const save = () => {
      const text = textarea.value.trim();
      if (!text) return;
      this.callbacks.onSaveNewComment?.(text);
      this.hide();
    };

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && textarea.value.trim()) {
        e.preventDefault();
        save();
      }
      if (e.key === 'Escape') {
        this.hide();
      }
      e.stopPropagation();
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      save();
    });

    wrap.append(textarea, btn);
    inputArea.appendChild(wrap);
    this.el.appendChild(inputArea);

    this.shadowContent.appendChild(this.scrim);
    this.shadowContent.appendChild(this.el);

    // Focus input after layout
    setTimeout(() => textarea.focus(), 50);
  }

  hide(isSwipe = false): void {
    if (!this.el) return;

    const el = this.el;
    const scrim = this.scrim;

    this.el = null;
    this.scrim = null;
    this.currentCommentId = null;

    this.callbacks.onClose?.();

    if (!isSwipe) {
      el.classList.add('pindrop-sheet-closing');
    }
    scrim?.classList.add('pindrop-sheet-closing');

    setTimeout(() => {
      el.remove();
      scrim?.remove();
      if (!this.shadowContent.querySelector('.pindrop-sheet, .pindrop-sidebar-sheet')) {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
    }, 220);
  }

  isVisible(): boolean {
    return this.el !== null;
  }

  getCurrentCommentId(): string | null {
    return this.currentCommentId;
  }

  // No-op on mobile sheet — position is always bottom of screen
  updatePosition(_position: { x: number; y: number }): void { }

  private toggleMenu(commentId: string, anchor: HTMLElement): void {
    if (this.menu) {
      this.hideMenu();
      return;
    }

    this.menu = document.createElement('div');
    this.menu.className = 'pindrop-popover-menu';

    const items = [
      { label: 'Mark as unread', action: () => { this.callbacks.onMarkUnread(commentId); this.hide(); } },
      { label: 'Delete', action: () => { this.callbacks.onDelete(commentId); this.hide(); } },
    ];

    for (const item of items) {
      const btn = document.createElement('button');
      btn.className = 'pindrop-popover-menu-item';
      btn.textContent = item.label;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        item.action();
      });
      this.menu.appendChild(btn);
    }

    const rect = anchor.getBoundingClientRect();
    const sheetRect = this.el!.getBoundingClientRect();
    this.menu.style.top = `${rect.bottom - sheetRect.top + 4}px`;
    this.menu.style.right = `${sheetRect.right - rect.right}px`;

    this.el!.appendChild(this.menu);

    const onOutside = (e: MouseEvent) => {
      if (!this.menu?.contains(e.target as Node)) {
        this.hideMenu();
        this.shadowContent.removeEventListener('click', onOutside);
      }
    };
    setTimeout(() => this.shadowContent.addEventListener('click', onOutside), 0);
  }

  private hideMenu(): void {
    this.menu?.remove();
    this.menu = null;
  }
}
