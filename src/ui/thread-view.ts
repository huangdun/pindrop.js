import { avatarColor, ICON_AGENT } from '../styles/tokens';
import { escapeHtml, formatTime } from './format';

// Lucide icon paths (24x24) shared by the popover and bottom-sheet thread UIs
const svgBtn = (inner: string) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
export const ICON_RESOLVE = svgBtn(`<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/><path d="m9 12 2 2 4-4"/>`);
export const ICON_RESOLVED = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/><path d="m9 12 2 2 4-4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const ICON_CLOSE = svgBtn(`<path d="M18 6 6 18"/><path d="m6 6 12 12"/>`);
export const ICON_MORE = svgBtn(`<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>`);
export const ICON_SEND = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>`;

export interface RowActions {
  isOwn: boolean;
  canDelete: boolean;
  onEdit: (newText: string) => void;
  onDelete?: () => void;
}

/**
 * Shared comment-thread building blocks used by both the desktop popover and
 * the mobile bottom sheet: thread rows with edit/delete menus, inline editing,
 * the resolved indicator, and the reply input area.
 */
export class ThreadView {
  private activeRowMenu: HTMLDivElement | null = null;
  private readOnly = false;

  constructor(
    private shadowContent: HTMLDivElement,
    /** Called before a row menu opens so the host can close its own menus. */
    private onMenuOpen?: () => void,
  ) { }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
  }

  createRow(
    author: string,
    createdAt: string,
    text: string,
    actions?: RowActions,
    isAgent = false,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'pindrop-popover-row';

    // Avatar
    const avatar = document.createElement('div');
    avatar.className = 'pindrop-popover-avatar';
    avatar.textContent = author.charAt(0).toUpperCase();
    avatar.style.background = avatarColor(author);
    row.appendChild(avatar);

    // Name + timestamp + more menu
    const nameRow = document.createElement('div');
    nameRow.className = 'pindrop-popover-name';
    const agentBadge = isAgent ? `<span class="pindrop-agent-badge">${ICON_AGENT}Agent</span>` : '';
    nameRow.innerHTML = `<strong>${escapeHtml(author)}</strong>${agentBadge}<span class="pindrop-time">${formatTime(createdAt)}</span>`;

    // Text
    const body = document.createElement('div');
    body.className = 'pindrop-popover-body';
    body.textContent = text;

    if (actions?.isOwn && !this.readOnly) {
      const moreBtn = document.createElement('button');
      moreBtn.className = 'pindrop-row-action-btn';
      moreBtn.innerHTML = ICON_MORE;
      moreBtn.title = 'More';

      const actionsWrap = document.createElement('span');
      actionsWrap.className = 'pindrop-row-actions';
      actionsWrap.appendChild(moreBtn);
      nameRow.appendChild(actionsWrap);

      moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.showRowMenu(row, moreBtn, nameRow, body, text, actions);
      });
    }

    const contentWrap = document.createElement('div');
    contentWrap.className = 'pindrop-popover-contentWrap';
    contentWrap.append(nameRow, body);
    row.appendChild(contentWrap);

    return row;
  }

  createResolvedRow(resolvedBy: string): HTMLDivElement {
    const resolvedRow = document.createElement('div');
    resolvedRow.className = 'pindrop-popover-resolved-row';
    resolvedRow.innerHTML = `<span>${ICON_RESOLVED}</span><span>${escapeHtml(resolvedBy)} marked this as resolved</span>`;
    return resolvedRow;
  }

  /** Reply input area — avatar + auto-grow textarea with send button. */
  createReplyArea(
    currentUser: string | null,
    onReply: (text: string) => void,
    onInput?: () => void,
  ): HTMLDivElement {
    const replyArea = document.createElement('div');
    replyArea.className = 'pindrop-popover-reply-area';

    const avatar = document.createElement('div');
    avatar.className = 'pindrop-popover-avatar-small';
    avatar.textContent = currentUser ? currentUser.charAt(0).toUpperCase() : '?';
    if (currentUser) avatar.style.background = avatarColor(currentUser);
    replyArea.appendChild(avatar);

    const wrap = document.createElement('div');
    wrap.className = 'pindrop-input-wrap';

    const textarea = document.createElement('textarea');
    textarea.placeholder = 'Reply...';
    textarea.rows = 1;

    const sendBtn = document.createElement('button');
    sendBtn.className = 'pindrop-send-btn';
    sendBtn.innerHTML = ICON_SEND;
    sendBtn.disabled = true;

    textarea.addEventListener('input', () => {
      const hasContent = !!textarea.value.trim();
      sendBtn.disabled = !hasContent;
      wrap.classList.toggle('has-content', hasContent);
      textarea.style.height = 'auto';
      textarea.style.height = hasContent ? `${textarea.scrollHeight}px` : '';
      onInput?.();
    });

    const send = () => {
      if (!textarea.value.trim()) return;
      onReply(textarea.value.trim());
      textarea.value = '';
      textarea.style.height = 'auto';
      sendBtn.disabled = true;
      wrap.classList.remove('has-content');
    };

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && textarea.value.trim()) {
        e.preventDefault();
        send();
      }
      e.stopPropagation();
    });

    sendBtn.addEventListener('click', send);

    wrap.append(textarea, sendBtn);
    replyArea.appendChild(wrap);
    return replyArea;
  }

  private showRowMenu(
    row: HTMLDivElement,
    anchor: HTMLElement,
    nameRow: HTMLDivElement,
    body: HTMLDivElement,
    text: string,
    actions: { canDelete: boolean; onEdit: (newText: string) => void; onDelete?: () => void }
  ): void {
    // Close any existing menus (including the host's own, e.g. the titlebar menu)
    this.onMenuOpen?.();
    this.activeRowMenu?.remove();
    this.activeRowMenu = null;

    const menu = document.createElement('div');
    menu.className = 'pindrop-popover-menu';

    const editItem = document.createElement('button');
    editItem.className = 'pindrop-popover-menu-item';
    editItem.textContent = 'Edit';
    editItem.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.remove();
      this.startEditing(nameRow, body, text, actions.onEdit);
    });
    menu.appendChild(editItem);

    if (actions.canDelete && actions.onDelete) {
      const deleteItem = document.createElement('button');
      deleteItem.className = 'pindrop-popover-menu-item';
      deleteItem.textContent = 'Delete';
      deleteItem.addEventListener('click', (e) => {
        e.stopPropagation();
        menu.remove();
        actions.onDelete!();
      });
      menu.appendChild(deleteItem);
    }

    // Position below the anchor, right-aligned
    const rect = anchor.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    menu.style.position = 'absolute';
    menu.style.top = `${rect.bottom - rowRect.top + 2}px`;
    menu.style.right = '0';
    row.style.position = 'relative';
    row.appendChild(menu);
    this.activeRowMenu = menu;

    // Close on outside click
    const onOutside = (e: MouseEvent) => {
      if (!menu.contains(e.target as Node)) {
        menu.remove();
        if (this.activeRowMenu === menu) this.activeRowMenu = null;
        this.shadowContent.removeEventListener('click', onOutside);
      }
    };
    setTimeout(() => this.shadowContent.addEventListener('click', onOutside), 0);
  }

  private startEditing(
    nameRow: HTMLDivElement,
    body: HTMLDivElement,
    originalText: string,
    onSave: (newText: string) => void
  ): void {
    nameRow.style.display = 'none';
    body.style.display = 'none';

    const editContainer = document.createElement('div');
    editContainer.className = 'pindrop-edit-container';

    const textarea = document.createElement('textarea');
    textarea.className = 'pindrop-edit-textarea';
    textarea.value = originalText;
    textarea.rows = 1;

    const btnRow = document.createElement('div');
    btnRow.className = 'pindrop-edit-actions';

    const saveBtn = document.createElement('button');
    saveBtn.className = 'pindrop-edit-save';
    saveBtn.textContent = 'Save';
    saveBtn.disabled = !originalText.trim();

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'pindrop-edit-cancel';
    cancelBtn.textContent = 'Cancel';

    textarea.addEventListener('input', () => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
      saveBtn.disabled = !textarea.value.trim();
    });

    const restore = () => {
      nameRow.style.display = '';
      body.style.display = '';
      editContainer.remove();
    };

    const save = () => {
      const newText = textarea.value.trim();
      if (!newText) return;
      onSave(newText);
      body.textContent = newText;
      restore();
    };

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && textarea.value.trim()) {
        e.preventDefault();
        save();
      }
      if (e.key === 'Escape') {
        restore();
      }
      e.stopPropagation();
    });

    saveBtn.addEventListener('click', save);
    cancelBtn.addEventListener('click', restore);

    btnRow.append(cancelBtn, saveBtn);
    editContainer.append(textarea, btnRow);
    body.parentElement!.appendChild(editContainer);

    // Auto-size and focus
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }
}
