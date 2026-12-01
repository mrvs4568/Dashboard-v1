import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { FormsModule } from '@angular/forms';

type MailFolder = 'inbox' | 'sent' | 'draft' |
  'spam' | 'trash' | 'archive';

interface Email {
  folder?: MailFolder;
  previousFolder?: MailFolder;
  recipient?: string;
  senderEmail?: string;
  id: number;
  sender: string;
  avatar: string;
  subject: string;
  snippet: string;
  time: string;
  isRead: boolean;
  isStarred: boolean;
  label?: string;
  labelColor?: string;
}

@Component({
  selector: 'app-inbox',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatButtonModule, MatCheckboxModule, FormsModule],
  template: `
    <div class="inbox-container">
      <!-- Page Header -->
      @if (view() === 'list') {
        <div class="header-section">
          <h1 class="page-title">{{currentFilter() | titlecase}}</h1>
          <div class="header-actions">
            <div class="search-box">
              <mat-icon>search</mat-icon>
              <input type="text" placeholder="Search mail..." [ngModel]="searchTerm" (ngModelChange)="onSearch($event)">
            </div>
          </div>
        </div>
      }

      <div class="inbox-layout">
        <!-- Inbox Sidebar -->
        <div class="inbox-sidebar">
          <button mat-flat-button color="primary" class="compose-btn" (click)="setView('compose')">
            <mat-icon>add</mat-icon>
            Compose
          </button>

          <nav class="inbox-nav">
            <button class="nav-item" [class.active]="currentFilter() === 'inbox'" (click)="setFilter('inbox')">
              <div class="nav-label">
                <mat-icon>inbox</mat-icon>
                <span>Inbox</span>
              </div>
              <span class="count">{{unreadCount()}}</span>
            </button>
            <button class="nav-item" [class.active]="currentFilter() === 'starred'" (click)="setFilter('starred')">
              <div class="nav-label">
                <mat-icon>star_border</mat-icon>
                <span>Starred</span>
              </div>
            </button>
            <button class="nav-item" [class.active]="currentFilter() === 'sent'" (click)="setFilter('sent')">
              <div class="nav-label">
                <mat-icon>send</mat-icon>
                <span>Sent</span>
              </div>
            </button>
            <button class="nav-item" [class.active]="currentFilter() === 'draft'" (click)="setFilter('draft')">
              <div class="nav-label">
                <mat-icon>insert_drive_file</mat-icon>
                <span>Draft</span>
              </div>
            </button>
            <button class="nav-item" [class.active]="currentFilter() === 'spam'" (click)="setFilter('spam')">
              <div class="nav-label">
                <mat-icon>report_gmailerrorred</mat-icon>
                <span>Spam</span>
              </div>
            </button>
            <button class="nav-item" [class.active]="currentFilter() === 'trash'" (click)="setFilter('trash')">
              <div class="nav-label">
                <mat-icon>delete_outline</mat-icon>
                <span>Trash</span>
              </div>
            </button>
          <button class="nav-item"
              [class.active]="currentFilter() === 'archive'"
              (click)="setFilter('archive')">
              <div class="nav-label">
                <mat-icon>archive</mat-icon>
                <span>Archive</span>
              </div>
            </button>
          </nav>

          <div class="labels-section">
            <h3 class="sidebar-title">Labels</h3>
            <div class="label-item">
              <span class="label-dot" style="background-color: #00B69B"></span>
              <span>Work</span>
            </div>
            <div class="label-item">
              <span class="label-dot" style="background-color: #FD5432"></span>
              <span>Design</span>
            </div>
            <div class="label-item">
              <span class="label-dot" style="background-color: #FFAD33"></span>
              <span>Family</span>
            </div>
            <div class="label-item">
              <span class="label-dot" style="background-color: #4880FF"></span>
              <span>Friends</span>
            </div>
          </div>
        </div>

        <!-- Content Area -->
        <div class="inbox-content">
          <!-- List View -->
          @if (view() === 'list') {
            <div class="email-list-container">
              <div class="list-header">
                <div class="header-left">
                  <mat-checkbox [checked]="isAllSelected()" (change)="toggleAll()"></mat-checkbox>
                  <button mat-icon-button class="action-icon" (click)="refreshInbox()"><mat-icon>refresh</mat-icon></button>
                  @if (selectedIds().size > 0) {
                    <button mat-icon-button class="action-icon" (click)="archiveSelected()"><mat-icon>archive</mat-icon></button>
                  }
                  @if (selectedIds().size > 0) {
                    <button mat-icon-button class="action-icon" (click)="reportSpamSelected()"><mat-icon>report_gmailerrorred</mat-icon></button>
                  }
                  @if (selectedIds().size > 0) {
                    <button mat-icon-button class="action-icon" (click)="deleteSelected()"><mat-icon>delete_outline</mat-icon></button>
                  }
                  @if (selectedIds().size > 0) {
                    <button mat-icon-button class="action-icon" (click)="markSelectedAsRead()"><mat-icon>drafts</mat-icon></button>
                  }
                  @if (selectedIds().size > 0) {
      <button mat-icon-button title="Mark unread"
        (click)="markSelectedAsUnread()">
        <mat-icon>mark_email_unread</mat-icon>
      </button>
      @if (currentFilter() === 'trash' ||
           currentFilter() === 'spam' ||
           currentFilter() === 'archive') {
        <button mat-icon-button title="Restore selected"
          (click)="restoreSelected()">
          <mat-icon>restore</mat-icon>
        </button>
      }
    }
                </div>
                <div class="header-right">
                  <span class="pagination-info">{{pageStart()}}-{{pageEnd()}} of {{filteredEmails().length}}</span>
                  <button mat-icon-button class="nav-btn" aria-label="Previous page" [disabled]="page() <= 1" (click)="changePage(-1)"><mat-icon>chevron_left</mat-icon></button>
                  <button mat-icon-button class="nav-btn" aria-label="Next page" [disabled]="page() >= totalPages()" (click)="changePage(1)"><mat-icon>chevron_right</mat-icon></button>
                </div>
              </div>

              <div class="email-list">
                @for (email of paginatedEmails(); track email.id) {
                  <div class="email-item" [class.unread]="!email.isRead" [class.selected]="isSelected(email.id)" (click)="openEmail(email)">
                    <div class="email-left">
                      <mat-checkbox class="email-check" [checked]="isSelected(email.id)" (change)="toggleSelection(email.id)" (click)="$event.stopPropagation()"></mat-checkbox>
                      <button class="star-btn" (click)="toggleStar($event, email)" [class.active]="email.isStarred">
                        <mat-icon>{{email.isStarred ? 'star' : 'star_border'}}</mat-icon>
                      </button>
                      <span class="sender">{{email.sender}}</span>
                    </div>
                    <div class="email-center">
                      @if (email.label) {
                        <span class="email-label" [style.background-color]="email.labelColor + '20'" [style.color]="email.labelColor">
                          {{email.label}}
                        </span>
                      }
                      <span class="subject">{{email.subject}}</span>
                      <span class="snippet">- {{email.snippet}}</span>
                    </div>
                    <div class="email-right">
                      <span class="time">{{email.time}}</span>
                    </div>
                  </div>
                }
                @if (filteredEmails().length === 0) {
                  <div class="empty-list">
                    <mat-icon>inbox</mat-icon>
                    <p>No messages found in {{currentFilter()}}</p>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Detail View -->
          @if (view() === 'detail' && selectedEmail()) {
            <div class="email-detail">
              <div class="detail-header">
                <div class="header-left">
                  <button mat-icon-button (click)="setView('list')"><mat-icon>arrow_back</mat-icon></button>
                  <div class="actions">
                    <button mat-icon-button title="Archive" (click)="archiveEmail(selectedEmail()!)"><mat-icon>archive</mat-icon></button>
                    <button mat-icon-button title="Report spam" (click)="reportSpam(selectedEmail()!)"><mat-icon>report_gmailerrorred</mat-icon></button>
                    <button mat-icon-button title="Delete" (click)="deleteEmail(selectedEmail()!)"><mat-icon>delete_outline</mat-icon></button>
                    @if (currentFilter() === 'trash' ||
           currentFilter() === 'spam' ||
           currentFilter() === 'archive') {
      <button mat-icon-button title="Restore message"
        (click)="restoreEmail(selectedEmail()!)">
        <mat-icon>restore</mat-icon>
      </button>
    }
                  </div>
                </div>
              </div>

              <div class="detail-body">
                <div class="subject-row">
                  <h2 class="email-subject">{{selectedEmail()?.subject}}</h2>
                  <div class="subject-actions">
                    @if (selectedEmail()?.label) {
                      <span class="label" [style.background-color]="selectedEmail()?.labelColor">
                        {{selectedEmail()?.label}}
                      </span>
                    }
                    <button mat-icon-button (click)="printEmail()"><mat-icon>print</mat-icon></button>
                  </div>
                </div>

                <div class="sender-info">
                  <div class="sender-avatar">
                    @if (selectedEmail()?.avatar) {
                      <img [src]="$safeNavigationMigration(selectedEmail()?.avatar)" [alt]="$safeNavigationMigration(selectedEmail()?.sender)">
                    }
                    @if (!selectedEmail()?.avatar) {
                      <div class="avatar-placeholder">
                        {{selectedEmail()?.sender?.[0]}}
                      </div>
                    }
                  </div>
                  <div class="sender-details">
                    <div class="sender-name-row">
                      <span class="sender-name">{{selectedEmail()?.sender}}</span>
                      <span class="email-id">&lt;{{emailAddress(selectedEmail()!)}}&gt;</span>
                    </div>
                    <div class="to-me">to me</div>
                  </div>
                  <div class="time-info">
                    <span>{{selectedEmail()?.time}}</span>
                    <button mat-icon-button title="Toggle star"
      (click)="toggleStar($event, selectedEmail()!)">
      <mat-icon>{{selectedEmail()?.isStarred ? 'star' : 'star_border'}}</mat-icon>
    </button>
                    <button mat-icon-button (click)="replyEmail(selectedEmail()!)"><mat-icon>reply</mat-icon></button>

                  </div>
                </div>

                <div class="email-content">
                  <p>{{selectedEmail()?.snippet}}</p>

                    </div>

                    <div class="detail-actions">
                      <button mat-stroked-button class="reply-btn" (click)="replyEmail(selectedEmail()!)">
                        <mat-icon>reply</mat-icon>
                        Reply
                      </button>
                      <button mat-stroked-button class="forward-btn" (click)="forwardEmail(selectedEmail()!)">
                        <mat-icon>forward</mat-icon>
                        Forward
                      </button>
                    </div>
                  </div>
                </div>
              }

              <!-- Compose View -->
              @if (view() === 'compose') {
                <div class="compose-view">
                  <div class="compose-header">
                    <h3>{{draftId !== null ? "Edit Draft" : "New Message"}}</h3>
                    <div class="header-actions">


                      <button mat-icon-button title="Save draft and close" (click)="closeCompose()"><mat-icon>close</mat-icon></button>
                    </div>
                  </div>
                  <div class="compose-body">
      <p class="demo-notice">
        Demo mailbox — messages are stored locally, not delivered.
      </p>
      @if (composeTo && !validRecipients()) {
        <p class="demo-notice">Enter a valid email address.</p>
      }
                    <div class="input-group">
                      <input type="text" placeholder="Recipients" [(ngModel)]="composeTo">

                    </div>
                    <div class="input-group">
                      <input type="text" placeholder="Subject" [(ngModel)]="composeSubject">
                    </div>
                    <!-- Simple textarea for message body instead of contenteditable for easier binding -->
                    <textarea class="message-textarea" placeholder="Write your message here..." [(ngModel)]="composeBody"></textarea>
                  </div>
                  <div class="compose-footer">
                    <div class="footer-left">
                      <button mat-flat-button color="primary" class="send-btn" [disabled]="!validRecipients()" (click)="sendEmail()">Send demo</button>
                      <button mat-stroked-button
      (click)="saveDraft()">Save draft</button>
      <div class="formatting-tools">
                        <button mat-icon-button disabled title="Rich text formatting unavailable in demo"><mat-icon>text_format</mat-icon></button>
                        <button mat-icon-button disabled title="File attachments unavailable in demo"><mat-icon>attach_file</mat-icon></button>
                        <button mat-icon-button (click)="insertLink()"><mat-icon>link</mat-icon></button>
                        <button mat-icon-button (click)="insertEmoticon()"><mat-icon>insert_emoticon</mat-icon></button>
                        <button mat-icon-button disabled title="Google Drive integration unavailable in demo"><mat-icon>add_to_drive</mat-icon></button>
                      </div>
                    </div>
                    <div class="footer-right">

                      <button mat-icon-button title="Discard message" (click)="discardCompose()"><mat-icon>delete_outline</mat-icon></button>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .inbox-container {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .header-section {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .page-title {
      font-size: 28px;
      font-weight: 800;
      margin: 0;
      color: var(--text-main);
    }

    .search-box {
      display: flex;
      align-items: center;
      background: var(--bg-color);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 0 16px;
      height: 44px;
      width: 100%;
      max-width: 400px;
      gap: 12px;
      transition: all 0.3s;

      mat-icon {
        color: var(--text-main);
        opacity: 0.6;
        font-size: 20px;
        width: 20px;
        height: 20px;
      }

      input {
        background: transparent;
        border: none;
        outline: none;
        color: var(--text-main);
        width: 100%;
        &::placeholder { opacity: 0.5; }
      }

      &:focus-within {
        border-color: var(--primary);
        box-shadow: 0 0 0 2px rgba(72, 128, 255, 0.1);
      }
    }

    .inbox-layout {
      display: grid;
      grid-template-columns: 240px minmax(0, 1fr);
      gap: 24px;
      align-items: start;

      @media (max-width: 1024px) {
        grid-template-columns: 1fr;
      }
    }

    .inbox-sidebar {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 32px;

      @media (max-width: 1024px) {
        flex-direction: row;
        overflow-x: auto;
        padding: 12px;
        gap: 12px;
        align-items: center;
      }
    }

    .compose-btn {
      width: 100%;
      height: 48px;
      border-radius: 8px;
      font-weight: 700;
      letter-spacing: 0.5px;
      mat-icon { margin-right: 8px; }

      @media (max-width: 1024px) {
        width: auto;
        padding: 0 16px !important;
      }
    }

    .inbox-nav {
      display: flex;
      flex-direction: column;
      gap: 8px;

      @media (max-width: 1024px) {
        flex-direction: row;
        gap: 4px;
      }
    }

    .nav-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      border-radius: 8px;
      background: transparent;
      border: none;
      color: var(--text-main);
      cursor: pointer;
      transition: all 0.2s;

      @media (max-width: 1024px) {
        padding: 8px 12px;
        .count { display: none; }
      }

      .nav-label {
        display: flex;
        align-items: center;
        gap: 12px;
        font-weight: 600;
        mat-icon { font-size: 20px; width: 20px; height: 20px; opacity: 0.5; }
      }

      .count {
        font-size: 11px;
        font-weight: 700;
        opacity: 0.5;
      }

      &:hover {
        background: var(--bg-color);
      }

      &.active {
        background: var(--primary);
        color: white;
        .nav-label mat-icon, .count { opacity: 1; }
      }
    }

    .sidebar-title {
      font-size: 14px;
      font-weight: 800;
      color: var(--text-main);
      opacity: 0.5;
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 16px;
    }

    .labels-section {
      display: flex;
      flex-direction: column;
      gap: 12px;

      @media (max-width: 1024px) {
        display: none;
      }
    }

    .label-item {
      display: flex;
      align-items: center;
      gap: 12px;
      font-weight: 600;
      color: var(--text-main);
      font-size: 14px;

      .label-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
      }
    }

    .inbox-content {
      background: var(--surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      overflow: hidden;
    }

    .email-list-container {
      display: flex;
      flex-direction: column;
    }

    .list-header {
      padding: 12px 20px;
      border-bottom: 1px solid var(--border-color);
      display: flex;
      justify-content: space-between;
      align-items: center;

      @media (max-width: 640px) {
        padding: 8px 12px;
      }
    }

    .header-left, .header-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .action-icon, .nav-btn {
      color: var(--text-main);
      opacity: 0.5;
      &:hover { opacity: 1; }

      @media (max-width: 640px) {
        width: 32px;
        height: 32px;
        mat-icon { font-size: 18px; width: 18px; height: 18px; }
      }
    }

    .pagination-info {
      font-size: 13px;
      font-weight: 600;
      opacity: 0.5;
      margin-right: 8px;

      @media (max-width: 640px) {
        display: none;
      }
    }

    .email-list {
      display: flex;
      flex-direction: column;
    }

    .email-item {
      display: grid;
      grid-template-columns: 240px 1fr 100px;
      align-items: center;
      padding: 12px 20px;
      border-bottom: 1px solid var(--border-color);
      cursor: pointer;
      transition: all 0.2s;
      background: var(--surface);

      @media (max-width: 850px) {
        grid-template-columns: 160px 1fr 80px;
      }

      @media (max-width: 640px) {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        padding: 12px;
      }

      &:hover {
        background: var(--bg-color);
        box-shadow: inset 4px 0 0 var(--primary);
      }

      &.selected {
        background: rgba(72, 128, 255, 0.1);
      }

      &.unread {
        background: rgba(72, 128, 255, 0.05);
        .sender, .subject { font-weight: 700; color: var(--text-main); }
      }

      &:last-child { border-bottom: none; }
    }

    .email-left {
      display: flex;
      align-items: center;
      gap: 12px;
      @media (max-width: 640px) {
        width: 100%;
        justify-content: space-between;
      }
    }

    .star-btn {
      background: transparent;
      border: none;
      color: var(--text-main);
      opacity: 0.3;
      cursor: pointer;
      display: flex;
      align-items: center;
      transition: all 0.2s;
      mat-icon { font-size: 20px; width: 20px; height: 20px; }
      &:hover, &.active { opacity: 1; color: #FFAD33; }
    }

    .sender {
      font-size: 14px;
      color: var(--text-main);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      @media (max-width: 640px) {
        flex: 1;
        margin-left: 8px;
      }
    }

    .email-center {
      display: flex;
      align-items: center;
      gap: 8px;
      overflow: hidden;
      @media (max-width: 640px) {
        width: 100%;
      }
    }

    .email-label {
      font-size: 10px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 4px;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .subject {
      font-size: 14px;
      color: var(--text-main);
      white-space: nowrap;
      @media (max-width: 640px) {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .snippet {
      font-size: 14px;
      color: var(--text-main);
      opacity: 0.5;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      @media (max-width: 640px) {
        display: none;
      }
    }

    .email-right {
      text-align: right;
      @media (max-width: 640px) {
        width: 100%;
        text-align: left;
        padding-left: 32px;
      }
    }

    .time {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-main);
      opacity: 0.5;
    }

    .empty-list {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 64px 0;
      color: var(--text-main);
      opacity: 0.3;
      mat-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 8px; }
    }

    /* Detail View Styles */
    .email-detail {
      display: flex;
      flex-direction: column;
    }

    .detail-header {
      padding: 12px 20px;
      border-bottom: 1px solid var(--border-color);
      display: flex;
      align-items: center;
    }

    .detail-header .actions {
      display: flex;
      gap: 8px;
      margin-left: 16px;
      opacity: 0.8;
      button {
        color: var(--text-main);
        &:hover { opacity: 1; }
      }
    }

    .detail-body {
      padding: 24px 32px;
    }

    .subject-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 32px;
    }

    .email-subject {
      font-size: 24px;
      font-weight: 700;
      margin: 0;
      color: var(--text-main);
    }

    .subject-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      .label {
        font-size: 11px;
        font-weight: 700;
        color: white;
        padding: 4px 12px;
        border-radius: 4px;
      }
      mat-icon { opacity: 0.4; }
    }

    .sender-info {
      display: flex;
      align-items: center;
      margin-bottom: 32px;
    }

    .sender-avatar {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      overflow: hidden;
      margin-right: 16px;
      .avatar-placeholder {
        width: 100%;
        height: 100%;
        background: var(--primary);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        font-size: 18px;
      }
      img { width: 100%; height: 100%; object-fit: cover; }
    }

    .sender-details {
      flex: 1;
    }

    .sender-name-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 2px;
    }

    .sender-name {
      font-size: 15px;
      font-weight: 700;
      color: var(--text-main);
    }

    .email-id {
      font-size: 13px;
      color: var(--text-main);
      opacity: 0.5;
    }

    .to-me {
      font-size: 13px;
      color: var(--text-main);
      opacity: 0.4;
    }

    .time-info {
      display: flex;
      align-items: center;
      gap: 4px;
      span {
        font-size: 13px;
        opacity: 0.6;
        margin-right: 8px;
        color: var(--text-main);
      }
      mat-icon {
        opacity: 0.6;
        font-size: 20px;
        width: 20px;
        height: 20px;
        color: var(--text-main);
      }
      button:hover mat-icon {
        opacity: 1;
      }
    }

    .email-content {
      font-size: 15px;
      line-height: 1.6;
      color: var(--text-main);
      margin-bottom: 48px;
    }

    .detail-actions {
      display: flex;
      gap: 16px;
      button {
        border-radius: 8px;
        font-weight: 600;
        border-color: var(--border-color) !important;
        color: var(--text-main) !important;
        mat-icon { margin-right: 8px; opacity: 0.5; }

        &:hover {
          background: var(--bg-color) !important;
        }
      }
    }

    /* Compose View Styles */
    .compose-view {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .compose-header {
      background: var(--primary);
      color: white;
      padding: 12px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      h3 { font-size: 14px; font-weight: 700; margin: 0; }
      .header-actions {
        display: flex;
        gap: 4px;
        button { color: white; opacity: 0.8; &:hover { opacity: 1; } }
      }
    }

    .compose-body {
      padding: 8px 0;
      flex: 1;
    }

    .input-group {
      padding: 10px 24px;
      border-bottom: 1px solid var(--border-color);
      display: flex;
      align-items: center;
      input {
        width: 100%;
        background: transparent;
        border: none;
        outline: none;
        color: var(--text-main);
        font-size: 14px;
        &::placeholder { opacity: 0.4; }
      }
      .cc-bcc {
        font-size: 13px;
        font-weight: 600;
        opacity: 0.5;
        cursor: pointer;
        &:hover { opacity: 1; }
      }
    }

    .message-textarea {
      width: 100%;
      height: 400px;
      padding: 24px;
      background: transparent;
      border: none;
      outline: none;
      color: var(--text-main);
      font-size: 14px;
      line-height: 1.6;
      resize: none;
      &::placeholder { opacity: 0.4; }
    }

    .compose-footer {
      padding: 16px 24px;
      border-top: 1px solid var(--border-color);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .footer-left {
      display: flex;
      align-items: center;
      gap: 24px;
    }

    .send-btn {
      padding: 0 32px;
      font-weight: 700;
      border-radius: 8px;
    }

    .formatting-tools {
      display: flex;
      gap: 8px;
      button { color: var(--text-main); opacity: 0.4; &:hover { opacity: 1; } }
    }

    .footer-right {
      display: flex;
      gap: 8px;
      button { color: var(--text-main); opacity: 0.4; &:hover { opacity: 1; } }
    }

    @media (max-width: 1024px) {
      .inbox-layout {
        grid-template-columns: 1fr;
      }
      .inbox-sidebar {
        display: flex;
        min-width: 0;
        max-width: 100%;
        overflow-x: auto;
      }
    }

    .inbox-content, .inbox-layout, .inbox-container {
      min-width: 0;
    }

    .demo-notice {
      padding: 8px 24px;
      font-size: 12px;
      color: var(--text-main);
      opacity: .75;
    }

    .email-content {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .compose-footer, .footer-left, .formatting-tools,
    .sender-info, .sender-name-row, .detail-actions {
      flex-wrap: wrap;
    }

    .nav-item {
      white-space: nowrap;
      flex-shrink: 0;
    }

    .message-textarea {
      box-sizing: border-box;
    }

    @media (max-width: 640px) {
      .compose-footer {
        padding: 12px;
        gap: 12px;
      }

      .footer-left {
        gap: 8px;
      }

      .message-textarea {
        height: 240px;
        padding: 16px;
      }

      .email-id {
        overflow-wrap: anywhere;
      }

      .inbox-sidebar {
        gap: 8px;
      }

      .list-header, .header-left, .header-right {
        flex-wrap: wrap;
      }
    }


    @media (max-width: 640px) {
      .header-section {
        flex-direction: column;
        align-items: stretch;
        gap: 12px;
      }

      .header-actions, .search-box {
        width: 100%;
        min-width: 0;
        max-width: 100%;
        box-sizing: border-box;
      }

      .search-box input {
        min-width: 0;
        width: 100%;
      }

      .inbox-sidebar {
        flex-direction: column;
        align-items: stretch;
        overflow: hidden;
        padding: 12px;
        gap: 12px;
      }

      .compose-btn {
        width: 100%;
        min-height: 44px;
        flex-shrink: 0;
      }

      .inbox-nav {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
        width: 100%;
      }

      .nav-item {
        min-width: 0;
        padding: 10px 8px;
      }

      .nav-item .nav-label {
        gap: 8px;
      }

      .nav-item .count {
        display: inline;
      }

      .pagination-info {
        display: inline !important;
        font-size: 11px;
      }

      .list-header {
        padding: 8px;
        gap: 4px;
      }

      .compose-header .header-actions {
        width: auto;
      }
    }

  `]
})
export class InboxComponent {
  searchTerm = '';
  view = signal<'list' | 'detail' | 'compose'>('list');
  currentFilter = signal<string>('inbox');
  selectedEmail = signal<Email | null>(null);
  selectedIds = signal<Set<number>>(new Set());

  // Compose form
  composeTo = '';
  composeSubject = '';
  composeBody = '';

  private readonly defaultEmails: Email[] = [
    {
      id: 1,
      sender: 'Jullu Jalal',
      avatar: '',
      subject: 'Our Bachelor of Science program is..',
      snippet: "Hello, I'm writing to inform you about the amazing opportunities we have for you in our program...",
      time: '8:38 AM',
      isRead: false,
      isStarred: true,
      label: 'Work',
      labelColor: '#00B69B'
    },
    {
      id: 2,
      sender: 'Minerva Barnett',
      avatar: '',
      subject: 'Get 20% Discount for any Course',
      snippet: "Summer sale is here! Don't miss out on our special offers for all design courses starting this month.",
      time: '9:12 AM',
      isRead: true,
      isStarred: false,
      label: 'Design',
      labelColor: '#FD5432'
    },
    {
      id: 3,
      sender: 'Peter Pan',
      avatar: '',
      subject: 'Invitations: Meet up @ Friday',
      snippet: "Hey team, let's catch up this Friday at the usual spot to discuss the upcoming product launch.",
      time: '10:45 AM',
      isRead: false,
      isStarred: false,
    },
    {
      id: 4,
      sender: 'Savannah Nguyen',
      avatar: '',
      subject: 'Project Update: New Dashboard UI',
      snippet: "I've uploaded the latest mockups for the dashboard redesign. Please take a look and give me your feedback.",
      time: '1:20 PM',
      isRead: true,
      isStarred: true,
      label: 'Friends',
      labelColor: '#4880FF'
    },
    {
      id: 5,
      sender: 'Eleanor Pena',
      avatar: '',
      subject: 'Weekly Newsletter: Tech Trends',
      snippet: 'Stay updated with the latest in technology. This week we focus on AI and its impact on modern design.',
      time: 'Yesterday',
      isRead: true,
      isStarred: false,
    },
    {
      id: 6,
      sender: 'Guy Hawkins',
      avatar: '',
      subject: 'Your Order Has Been Shipped',
      snippet: 'Good news! Your order #42356 has been dispatched and is on its way to your delivery address.',
      time: 'May 1, 2024',
      isRead: true,
      isStarred: false,
      label: 'Family',
      labelColor: '#FFAD33'
    },
    {
      id: 7,
      sender: 'Jerome Bell',
      avatar: '',
      subject: 'Subscription Confirmation',
      snippet: 'Thank you for subscribing to our premium service. You now have full access to all our features.',
      time: 'Apr 28, 2024',
      isRead: true,
      isStarred: false,
    }
  ];

  private readonly storageKey = 'dashstack-inbox-v1';

  private readonly folders: MailFolder[] = [
    'inbox', 'sent', 'draft', 'spam', 'trash', 'archive'
  ];

  private nextId = 8;

  draftId: number | null = null;

  page = signal(1);

  readonly pageSize = 10;

  emails = signal<Email[]>(this.restoreMessages());

  private restoreMessages(): Email[] {
    try {
      const raw = localStorage.getItem(this.storageKey);

      if (raw) {
        const data = JSON.parse(raw);

        if (
          Array.isArray(data.emails) &&
          data.emails.every((e: Email) =>
            e &&
            Number.isSafeInteger(e.id) &&
            e.id > 0 &&
            typeof e.sender === 'string' &&
            typeof e.subject === 'string' &&
            typeof e.snippet === 'string' &&
            typeof e.time === 'string' &&
            typeof e.avatar === 'string' &&
            typeof e.isRead === 'boolean' &&
            typeof e.isStarred === 'boolean' &&
            (!e.folder || this.folders.includes(e.folder)) &&
            (!e.previousFolder ||
              this.folders.includes(e.previousFolder))
          ) &&
          new Set(data.emails.map(
            (e: Email) => e.id
          )).size === data.emails.length
        ) {
          this.nextId = Math.max(
            8,
            Number.isSafeInteger(data.nextId)
              ? data.nextId : 8,
            ...data.emails.map((e: Email) => e.id + 1)
          );

          return data.emails;
        }
      }
    } catch {
      // Invalid or unavailable storage: use demo data.
    }

    return this.defaultEmails.map(email => ({
      ...email,
      folder: 'inbox'
    }));
  }

  private persist(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify({
        emails: this.emails(),
        nextId: this.nextId
      }));
    } catch {
      // The mailbox remains usable in memory.
    }
  }

  private folderOf(email: Email): MailFolder {
    return email.folder || 'inbox';
  }

  unreadCount(): number {
    return this.emails().filter(email =>
      this.folderOf(email) === 'inbox' && !email.isRead
    ).length;
  }

  filteredEmails(): Email[] {
    const folder = this.currentFilter();
    const term = this.searchTerm.trim().toLowerCase();

    return this.emails().filter(email => {
      const current = this.folderOf(email);

      const matchesFolder = folder === 'starred'
        ? email.isStarred &&
          !['trash', 'spam', 'draft'].includes(current)
        : current === folder;

      const matchesSearch = !term || [
        email.sender,
        email.subject,
        email.snippet,
        email.recipient || '',
        email.label || ''
      ].some(value => value.toLowerCase().includes(term));

      return matchesFolder && matchesSearch;
    });
  }

  onSearch(value: string): void {
    this.searchTerm = value;
    this.page.set(1);
    this.selectedIds.set(new Set());
  }

  totalPages(): number {
    return Math.max(
      1,
      Math.ceil(this.filteredEmails().length / this.pageSize)
    );
  }

  pageStart(): number {
    return this.filteredEmails().length
      ? (this.page() - 1) * this.pageSize + 1 : 0;
  }

  pageEnd(): number {
    return Math.min(
      this.page() * this.pageSize,
      this.filteredEmails().length
    );
  }

  paginatedEmails(): Email[] {
    const start = (this.page() - 1) * this.pageSize;

    return this.filteredEmails().slice(
      start,
      start + this.pageSize
    );
  }

  changePage(delta: number): void {
    this.page.set(Math.max(
      1,
      Math.min(this.totalPages(), this.page() + delta)
    ));

    this.selectedIds.set(new Set());
  }

  setView(view: 'list' | 'detail' | 'compose'): void {
    if (view === 'compose') {
      if (this.view() === 'compose') return;
      this.resetCompose();
    }

    if (view === 'list') {
      this.selectedEmail.set(null);
    }

    this.view.set(view);
  }

  setFilter(filter: string): void {
    if (
      filter !== 'starred' &&
      !this.folders.includes(filter as MailFolder)
    ) return;

    if (this.view() === 'compose') {
      this.saveDraft();
    }

    this.currentFilter.set(filter);
    this.searchTerm = '';
    this.page.set(1);
    this.selectedIds.set(new Set());
    this.setView('list');
  }

  openEmail(email: Email): void {
    if (this.folderOf(email) === 'draft') {
      this.editDraft(email);
      return;
    }

    this.updateMessages(
      new Set([email.id]),
      item => ({ ...item, isRead: true })
    );

    this.selectedEmail.set(
      this.emails().find(item => item.id === email.id) || null
    );

    this.setView('detail');
  }

  toggleStar(event: Event, email: Email): void {
    event.stopPropagation();

    this.updateMessages(
      new Set([email.id]),
      item => ({ ...item, isStarred: !item.isStarred })
    );
  }

  private updateMessages(
    ids: Set<number>,
    update: (email: Email) => Email
  ): void {
    this.emails.update(list => list.map(
      email => ids.has(email.id) ? update(email) : email
    ));

    const selected = this.selectedEmail();

    if (selected) {
      this.selectedEmail.set(
        this.emails().find(e => e.id === selected.id) || null
      );
    }

    this.page.set(Math.min(this.page(), this.totalPages()));
    this.persist();
  }

  toggleSelection(id: number): void {
    if (!this.filteredEmails().some(e => e.id === id)) return;

    const ids = new Set(this.selectedIds());

    if (ids.has(id)) ids.delete(id);
    else ids.add(id);

    this.selectedIds.set(ids);
  }

  isSelected(id: number): boolean {
    return this.selectedIds().has(id);
  }

  isAllSelected(): boolean {
    const visible = this.filteredEmails();

    return visible.length > 0 &&
      visible.every(e => this.selectedIds().has(e.id));
  }

  toggleAll(): void {
    this.selectedIds.set(
      this.isAllSelected()
        ? new Set()
        : new Set(this.filteredEmails().map(e => e.id))
    );
  }

  private moveMessages(
    ids: Set<number>,
    folder: MailFolder
  ): void {
    this.updateMessages(ids, email => {
      const previous = this.folderOf(email);

      if (previous === folder) return email;

      return {
        ...email,
        previousFolder:
          previous === 'trash' ||
          previous === 'spam' ||
          previous === 'archive'
            ? email.previousFolder || 'inbox'
            : previous,
        folder
      };
    });

    this.selectedIds.set(new Set());
  }

  private restoreMessagesById(ids: Set<number>): void {
    this.updateMessages(ids, email => ({
      ...email,
      folder: email.previousFolder || 'inbox',
      previousFolder: undefined
    }));

    this.selectedIds.set(new Set());
  }

  deleteSelected(): void {
    this.moveMessages(this.selectedIds(), 'trash');
  }

  archiveSelected(): void {
    this.moveMessages(this.selectedIds(), 'archive');
  }

  reportSpamSelected(): void {
    this.moveMessages(this.selectedIds(), 'spam');
  }

  restoreSelected(): void {
    this.restoreMessagesById(this.selectedIds());
  }

  markSelectedAsRead(): void {
    this.updateMessages(
      this.selectedIds(),
      email => ({ ...email, isRead: true })
    );

    this.selectedIds.set(new Set());
  }

  markSelectedAsUnread(): void {
    this.updateMessages(
      this.selectedIds(),
      email => ({ ...email, isRead: false })
    );

    this.selectedIds.set(new Set());
  }

  deleteEmail(email: Email): void {
    this.moveMessages(new Set([email.id]), 'trash');
    this.setView('list');
  }

  archiveEmail(email: Email): void {
    this.moveMessages(new Set([email.id]), 'archive');
    this.setView('list');
  }

  reportSpam(email: Email): void {
    this.moveMessages(new Set([email.id]), 'spam');
    this.setView('list');
  }

  restoreEmail(email: Email): void {
    this.restoreMessagesById(new Set([email.id]));
    this.setView('list');
  }

  emailAddress(email: Email): string {
    return email.senderEmail ||
      email.sender.toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') +
      '@example.com';
  }

  replyEmail(email: Email): void {
    this.setView('compose');
    this.composeTo = this.folderOf(email) === 'sent'
      ? email.recipient || ''
      : this.emailAddress(email);

    this.composeSubject = /^re:/i.test(email.subject)
      ? email.subject : `Re: ${email.subject}`;

    this.composeBody =
      `\n\nOn ${email.time}, ${email.sender} wrote:\n> ${email.snippet}`;
  }

  forwardEmail(email: Email): void {
    this.setView('compose');

    this.composeSubject = /^fwd:/i.test(email.subject)
      ? email.subject : `Fwd: ${email.subject}`;

    this.composeBody =
      `\n\n---------- Forwarded message ----------\nFrom: ${email.sender}\nDate: ${email.time}\nSubject: ${email.subject}\n\n${email.snippet}`;
  }

  validRecipients(): boolean {
    const recipients = this.composeTo
      .split(/[,;]/)
      .map(value => value.trim());

    return recipients.length > 0 &&
      recipients.every(value =>
        /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(value)
      );
  }

  private buildMessage(folder: 'sent' | 'draft'): Email {
    return {
      id: this.draftId ?? this.nextId++,
      sender: 'Me',
      senderEmail: 'me@example.com',
      recipient: this.composeTo.trim(),
      avatar: '',
      subject: this.composeSubject.trim() || '(No Subject)',
      snippet: this.composeBody,
      time: 'Just now',
      isRead: true,
      isStarred: false,
      folder
    };
  }

  private storeMessage(message: Email): void {
    this.emails.update(list => [
      message,
      ...list.filter(email => email.id !== message.id)
    ]);

    this.persist();
  }

  saveDraft(): void {
    if (
      this.draftId === null &&
      !this.composeTo.trim() &&
      !this.composeSubject.trim() &&
      !this.composeBody.trim()
    ) {
      this.setView('list');
      return;
    }

    this.storeMessage(this.buildMessage('draft'));
    this.resetCompose();
    this.currentFilter.set('draft');
    this.searchTerm = '';
    this.page.set(1);
    this.selectedIds.set(new Set());
    this.setView('list');
  }

  editDraft(email: Email): void {
    this.setView('compose');

    this.draftId = email.id;
    this.composeTo = email.recipient || '';
    this.composeSubject = email.subject === '(No Subject)'
      ? '' : email.subject;
    this.composeBody = email.snippet;
  }

  closeCompose(): void {
    this.saveDraft();
  }

  discardCompose(): void {
    if (this.draftId !== null) {
      this.moveMessages(new Set([this.draftId]), 'trash');
    }

    this.resetCompose();
    this.setView('list');
  }

  sendEmail(): void {
    if (!this.validRecipients()) return;

    this.storeMessage(this.buildMessage('sent'));
    this.resetCompose();
    this.currentFilter.set('sent');
    this.searchTerm = '';
    this.page.set(1);
    this.selectedIds.set(new Set());
    this.setView('list');
  }

  printEmail(): void {
    window.print();
  }

  insertLink(): void {
    const url = window.prompt('Enter an HTTPS URL:', 'https://');

    if (!url) return;

    try {
      const parsed = new URL(url);

      if (parsed.protocol === 'https:' ||
          parsed.protocol === 'http:') {
        this.composeBody += ` ${parsed.href} `;
      }
    } catch {
      // Ignore invalid links.
    }
  }

  insertEmoticon(): void {
    this.composeBody += ' 😊 ';
  }

  refreshInbox(): void {
    this.emails.set([...this.emails()]);
    this.selectedIds.set(new Set());
    this.page.set(Math.min(this.page(), this.totalPages()));
  }

  private resetCompose(): void {
    this.draftId = null;
    this.composeTo = '';
    this.composeSubject = '';
    this.composeBody = '';
  }
}
