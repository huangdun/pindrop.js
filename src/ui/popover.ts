import type { Comment } from '../core/types';
import { ThreadView, ICON_RESOLVE, ICON_RESOLVED, ICON_CLOSE, ICON_MORE } from './thread-view';

export interface PopoverCallbacks {
  onReply: (commentId: string, text: string) => void;
  onResolve: (commentId: string) => void;
  onReopen: (commentId: string) => void;
  onDelete: (commentId: string) => void;
  onMarkUnread: (commentId: string) => void;
  onEditComment: (commentId: string, text: string) => void;
  onEditReply: (commentId: string, replyId: string, text: string) => void;
  onDeleteReply: (commentId: string, replyId: string) => void;
  onSaveNewComment?: (text: string) => void;
  onClose?: () => void;
}

export class Popover {
  private el: HTMLDivElement | null = null;
  private menu: HTMLDivElement | null = null;
  private currentCommentId: string | null = null;
  private currentPosition: { x: number; y: number } | null = null;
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

  show(comment: Comment, position: { x: number; y: number }): void {
    this.hide();
    this.currentCommentId = comment.id;

    this.el = document.createElement('div');
    this.el.className = 'pindrop-popover';
    this.el.style.pointerEvents = 'auto';
    this.el.tabIndex = -1; // Allow focus routing

    this.updatePosition(position);

    // Titlebar
    const titlebar = document.createElement('div');
    titlebar.className = 'pindrop-popover-titlebar';

    const titleLabel = document.createElement('span');
    titleLabel.textContent = 'Comment';
    titlebar.appendChild(titleLabel);

    const actions = document.createElement('div');
    actions.className = 'pindrop-popover-titlebar-actions';

    if (!this.readOnly) {
      // Resolve / Reopen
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
      // More menu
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

    const closeBtn = document.createElement('button');
    closeBtn.className = 'pindrop-popover-titlebar-btn';
    closeBtn.innerHTML = ICON_CLOSE;
    closeBtn.title = 'Close';
    closeBtn.setAttribute('aria-label', 'Close comment');
    closeBtn.addEventListener('click', () => this.hide());
    actions.appendChild(closeBtn);

    titlebar.appendChild(actions);
    this.el.appendChild(titlebar);

    // Threads container
    const threads = document.createElement('div');
    threads.className = 'pindrop-popover-threads';

    // Main comment row (no delete for initial comment)
    threads.appendChild(this.threadView.createRow(comment.author, comment.createdAt, comment.text, {
      isOwn: comment.author === this.currentUser,
      canDelete: false,
      onEdit: (newText) => { this.callbacks.onEditComment(comment.id, newText); },
    }, comment.meta?.source === 'agent'));

    // Replies
    for (const reply of comment.replies) {
      threads.appendChild(this.threadView.createRow(reply.author, reply.createdAt, reply.text, {
        isOwn: reply.author === this.currentUser,
        canDelete: true,
        onEdit: (newText) => { this.callbacks.onEditReply(comment.id, reply.id, newText); },
        onDelete: () => { this.callbacks.onDeleteReply(comment.id, reply.id); },
      }));
    }

    this.el.appendChild(threads);

    // Resolved indicator
    if (comment.resolved && comment.resolvedBy) {
      this.el.appendChild(this.threadView.createResolvedRow(comment.resolvedBy));
    }

    // Reply input area — auto-grow textarea with send button
    if (!this.readOnly) {
      this.el.appendChild(this.threadView.createReplyArea(
        this.currentUser,
        (text) => this.callbacks.onReply(comment.id, text),
        () => { if (this.currentPosition) this.updatePosition(this.currentPosition); },
      ));
    }

    this.shadowContent.appendChild(this.el);
    // Re-run position now that the element has a measured height (handles bottom overflow)
    this.updatePosition(position);
    this.el.focus();
  }

  hide(): void {
    this.hideMenu();
    const wasVisible = this.el !== null;
    this.el?.remove();
    this.el = null;
    this.currentCommentId = null;
    if (wasVisible) this.callbacks.onClose?.();
  }

  isVisible(): boolean {
    return this.el !== null;
  }

  getCurrentCommentId(): string | null {
    return this.currentCommentId;
  }

  updatePosition(position: { x: number; y: number }): void {
    if (!this.el) return;
    this.currentPosition = position;
    const pinRight = position.x + 33;
    const popoverWidth = 360;
    const spaceRight = window.innerWidth - pinRight;
    let left = spaceRight > popoverWidth + 8
      ? pinRight + 8
      : position.x - 3 - popoverWidth - 8;

    let documentLeft = left + window.scrollX;
    if (documentLeft < 8) documentLeft = 8;
    left = documentLeft - window.scrollX;

    let documentTop = position.y - 32 + window.scrollY;
    if (documentTop < 8) documentTop = 8;
    let top = documentTop - window.scrollY;

    // If popover overflows the bottom of the viewport, align its bottom to the pin bottom instead
    // Only when offsetHeight is available (element is in the DOM)
    const popoverHeight = this.el.offsetHeight;
    if (popoverHeight > 0) {
      const pinBottom = position.y + 8;
      if (top + popoverHeight + 8 > window.innerHeight) {
        top = pinBottom - popoverHeight;
        if (top < 8) top = 8;
      }
    }

    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
    this.threadView.setReadOnly(readOnly);
  }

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

    // Position below the anchor button, right-aligned with icon
    const rect = anchor.getBoundingClientRect();
    const popoverRect = this.el!.getBoundingClientRect();
    this.menu.style.top = `${rect.bottom - popoverRect.top + 4}px`;
    this.menu.style.right = `${popoverRect.right - rect.right}px`;

    this.el!.appendChild(this.menu);

    // Close on outside click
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
